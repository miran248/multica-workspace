/** The shared migration ledger: ordered, repo-authored events the catalog cannot express. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LEDGER_PATH = 'migrations/changelog.jsonl';

export function loadLedger(root) {
  const path = join(root, LEDGER_PATH);
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').flatMap((line, index) => {
    if (!line.trim()) return [];
    try { return [{ ...JSON.parse(line), line: index + 1 }]; }
    catch { throw new Error(`Migration ledger line ${index + 1}: invalid JSON`); }
  });
}

/** `*` scopes an event whose title renders identically in every workspace; a named slug scopes
 *  one that can differ. The catalog itself carries neither a slug nor a rendered title. */
const applies = (event, scope) => !event.workspaces || event.workspaces.includes('*') || event.workspaces.includes(scope);

/** Validate the ledger against one workspace's resolved catalog.
 *  Events scoped elsewhere are ignored here; an event must name a declared end state,
 *  must not collide with a still-declared name, and may chain to a later event. A `map`
 *  event describes a workflow step a later write drops, so it is validated against that
 *  workflow's declared step keys the same way a rename is validated against its entity. */
export function validateLedger(events, { validate, declared, statuses = {}, scope }) {
  for (const event of events) {
    const { line, ...body } = event;
    try { validate(body); } catch (error) { throw new Error(`Migration ledger line ${line}: ${error.message}`); }
    if (event.entity === 'autopilot' && !event.workspaces) throw new Error(`Migration ledger line ${event.line}: autopilot titles are rendered per workspace; add workspaces`);
  }
  const applicable = events.filter(event => applies(event, scope));
  const seen = new Set();
  for (const [index, event] of applicable.entries()) {
    if (event.kind === 'rename') {
      if (typeof event.from !== 'string' || typeof event.to !== 'string' || event.from === event.to)
        throw new Error(`Migration ledger line ${event.line}: rename needs distinct from/to`);
      if (event.name !== undefined) throw new Error(`Migration ledger line ${event.line}: rename takes from/to, not name`);
      const identity = `${event.entity}:${event.from}`;
      if (seen.has(identity)) throw new Error(`Migration ledger line ${event.line}: duplicate rename source ${event.from}`);
      seen.add(identity);
      const declaredNames = declared[event.entity];
      if (declaredNames.has(event.from)) throw new Error(`Migration ledger line ${event.line}: ${event.from} is still declared; remove the old name first`);
      const chained = applicable.slice(index + 1).some(later => later.kind === 'rename' && later.entity === event.entity && later.from === event.to);
      if (!declaredNames.has(event.to) && !chained) throw new Error(`Migration ledger line ${event.line}: ${event.to} is neither declared nor renamed later`);
    } else if (event.kind === 'retire') {
      if (typeof event.name !== 'string') throw new Error(`Migration ledger line ${event.line}: retire needs name`);
      if (event.from !== undefined || event.to !== undefined) throw new Error(`Migration ledger line ${event.line}: retire takes name, not from/to`);
      if (declared[event.entity].has(event.name)) throw new Error(`Migration ledger line ${event.line}: ${event.name} is still declared; remove it from the catalog first`);
    } else if (event.kind === 'map') {
      const steps = statuses[event.name];
      if (!steps) throw new Error(`Migration ledger line ${event.line}: ${event.name} is not a declared workflow`);
      for (const [from, to] of Object.entries(event.map)) {
        const identity = `map:${event.name}:${from}`;
        if (seen.has(identity)) throw new Error(`Migration ledger line ${event.line}: duplicate map source ${from}`);
        seen.add(identity);
        // A name may return: the platform's built-ins are positions again, so an early event that
        // moved issues off one is history rather than a live drop. It is legal only when a later
        // event moves tickets back onto it, which is what makes the source's declaration true.
        const returned = applicable.slice(index + 1).some(later => later.kind === 'map'
          && later.name === event.name && Object.values(later.map).includes(from));
        if (steps.has(from) && !returned) throw new Error(`Migration ledger line ${event.line}: ${from} is still declared in ${event.name}; remove the old step first`);
        const chained = applicable.slice(index + 1).some(later => later.kind === 'map' && later.name === event.name && Object.hasOwn(later.map, to));
        if (!steps.has(to) && !chained) throw new Error(`Migration ledger line ${event.line}: ${to} is neither declared nor mapped later`);
      }
    }
  }
  return applicable;
}
