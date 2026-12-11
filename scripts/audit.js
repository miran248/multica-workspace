/** Read-only drift report. The table is the expected value; the live workflow, the label set, the
 *  property definitions and the open tickets are the observed one. Nothing is written, and any
 *  line is a non-zero exit: a divergence is evidence, never a gate that passed by assumption. */
import { parseArgs } from 'node:util';
import { ROOT, canonical, loadTemplate } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { optionNames } from './deployment.js';
import { loadTable, lintIssue } from './route.js';

const HOLD = 'hold-reason';
const line = (carrier, expected, observed) => `${carrier}: ${expected} ≠ ${observed}`;

/** The property names an issue carries. Its `properties` field is the raw id-keyed map unless
 *  `--resolve-properties` is passed, and this read never passes it, so the definitions are what
 *  turn each id into a name. */
function heldProperties(issue, names) {
  const raw = issue.properties ?? {};
  if (Array.isArray(raw)) return raw.map(row => row.name ?? names.get(row.id) ?? row.id);
  return Object.entries(raw)
    .filter(([, value]) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && !value.length))
    .map(([key]) => names.get(key) ?? key);
}

/** One line per drift, `<carrier or ticket>: <expected> ≠ <observed>`, in a stable order. */
export function drift({ table, catalog, live }) {
  const lines = [];
  const statuses = new Set(table.statuses);
  const workflow = live.workflow ?? 'Factory';
  const steps = live.steps ?? [];
  const declared = new Map(steps.map(step => [step.status_key, step]));
  for (const status of table.statuses) if (!declared.has(status)) lines.push(line(workflow, `position ${status}`, 'absent'));
  for (const key of [...declared.keys()].filter(key => !statuses.has(key))) lines.push(line(workflow, 'one of the seven positions', key));
  for (const step of steps) {
    const handler = step.handler?.type ?? 'none';
    if (handler !== 'none') lines.push(line(`${workflow} ${step.status_key}`, 'handler none', handler));
    if (step.next_status_key) lines.push(line(`${workflow} ${step.status_key}`, 'no next', step.next_status_key));
    if (step.back_status_key) lines.push(line(`${workflow} ${step.status_key}`, 'no back', step.back_status_key));
  }

  const labels = new Set(live.labels ?? []);
  const expectedLabels = new Set(Object.values(catalog.labels).map(label => label.name));
  for (const name of expectedLabels) if (!labels.has(name)) lines.push(line('labels', name, 'absent'));
  for (const name of labels) if (!expectedLabels.has(name)) lines.push(line('labels', 'not declared', name));

  const properties = live.properties ?? [];
  const names = new Map(properties.map(property => [property.id ?? property.name, property.name]));
  const written = new Set(table.routes.map(route => route.property?.name).filter(Boolean));
  for (const name of written) if (!properties.some(property => property.name === name)) lines.push(line(`property ${name}`, 'declared', 'absent'));
  // The catalogue is the options' carrier, so the comparison holds from the stage that declares
  // them; until then the declaration line above is the finding.
  const declaration = catalog.properties?.[HOLD];
  const property = properties.find(entry => entry.name === HOLD);
  if (declaration?.options && property) {
    const expected = declaration.options.map(String);
    const observed = optionNames(property);
    if (canonical(expected) !== canonical(observed)) lines.push(line(`property ${HOLD}`, expected.join(', '), observed.join(', ')));
  }
  // A blocked ticket carries its reason, and no ticket outside `blocked` carries one.
  for (const issue of live.issues ?? []) {
    const carrier = issue.identifier ?? issue.id;
    const lint = lintIssue(issue);
    if (lint) lines.push(line(carrier, 'body lint', lint));
    const carries = heldProperties(issue, names).includes(HOLD);
    if (issue.status === 'blocked' && !carries) lines.push(line(carrier, `${HOLD} set`, 'unset'));
    if (issue.status !== 'blocked' && carries) lines.push(line(carrier, `${HOLD} unset`, 'set'));
    if (!statuses.has(issue.status)) lines.push(line(carrier, 'one of the seven positions', issue.status));
  }
  return lines;
}

/** The live reads the audit compares. Each is one call, and no write is in it. */
export function collect(workspace, runner = run) {
  const workflow = runner(workspace, 'workflow', 'get', 'factory');
  const labels = unpack(runner(workspace, 'label', 'list', '--resource-type', 'issue'), 'labels').map(label => label.name);
  const properties = unpack(runner(workspace, 'property', 'list'), 'properties') ?? [];
  const issues = [];
  for (let offset = 0; ;) {
    const page = runner(workspace, 'issue', 'list', '--limit', '100', '--offset', String(offset), '--fields', 'identifier,status,properties,description');
    const items = unpack(page, 'issues');
    issues.push(...items);
    if (!page.has_more) break;
    offset += items.length;
  }
  return { workflow: workflow.name ?? 'Factory', steps: workflow.steps ?? [], labels, properties, issues };
}

const USAGE = `audit [--dry-run]

Reads the live workflow, the label set, the property definitions and the open tickets, and prints
one \`<carrier or ticket>: <expected> ≠ <observed>\` line per drift. It writes nothing and exits
non-zero on any line; --dry-run is the same report.`;

export function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  if (parsed.positionals.length) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const lines = drift({ table: loadTable(ROOT), catalog: loadTemplate(), live: collect(workspace) });
  for (const entry of lines) console.log(entry);
  if (!lines.length) console.log('no drift');
  else process.exitCode = 1;
}

entrypoint(import.meta.url, main);
