/** The shared evidence block: one renderer, `routes/evidence.md`, for the verification lane and the
 *  host act. The recipe reads what the machine owns — the ticket's key and kind, the candidate
 *  line through `verify.js`'s candidate read for a verification ticket (a host act carries no
 *  candidate line), and the UTC timestamp — and takes the four observation fields from the run:
 *  the commands run and what each returned, the host identity the act applied to, and the state
 *  read before and after. A missing observation field is refused before any read or byte; the
 *  render goes through the one renderer at its declared budget; it prints the complete bytes and
 *  writes nothing. */
import { parseArgs } from 'node:util';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';
import { run } from './platform.js';
import { kindOf, renderSurface } from './route.js';
import { candidateLine, gitText, readCandidate } from './verify.js';

export const OBSERVATION_FIELDS = ['commands', 'host_identity', 'state_before', 'state_after'];

/** Every observation field is required and non-empty; a missing one refuses before the platform or
 *  git is read, so an empty evidence comment can never print. */
export function assertObservations(observations) {
  const values = {};
  const missing = [];
  for (const name of OBSERVATION_FIELDS) {
    const value = String(observations?.[name] ?? '').trim();
    if (!value) missing.push(name.replaceAll('_', '-'));
    values[name] = value;
  }
  if (missing.length)
    throw new Error(`evidence: missing observation field${missing.length === 1 ? '' : 's'} ${missing.join(', ')}; the shared block refuses before any bytes print`);
  return values;
}

/** The UTC timestamp the block states, to the second, as the timestamp slot renders it. */
export function utcTimestamp(date = new Date()) {
  return (date instanceof Date ? date : new Date(date)).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** One evidence block rendered through the one surface renderer: the ticket key and kind, the
 *  candidate line when the ticket is a verification, the timestamp, and the four run observations. */
export function renderEvidence({ ticket, kind, candidate = null, timestamp, commands, host_identity, state_before, state_after }, { root = ROOT } = {}) {
  const observations = assertObservations({ commands, host_identity, state_before, state_after });
  const values = {
    ticket: `${ticket?.identifier ?? ticket?.id} (${kind})`,
    candidate_line: candidate ? candidateLine(candidate) : '',
    timestamp,
    ...observations,
  };
  return renderSurface('evidence-block', values, { root });
}

export function executeEvidence({ runner = run, workspace, reference, root = ROOT, git = gitText,
  now = () => new Date(), observations = {} } = {}) {
  const observed = assertObservations(observations);
  const ticket = runner(workspace, 'issue', 'get', reference);
  const kind = kindOf(ticket);
  const candidate = kind === 'verification'
    ? readCandidate({ runner, workspace, ticket, git, label: 'evidence' }).candidate
    : null;
  const timestamp = utcTimestamp(now());
  const text = renderEvidence({ ticket, kind, candidate, timestamp, ...observed }, { root });
  return { ticket, kind, candidate, timestamp, text };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `evidence <ticket> --commands <text> --host-identity <text> --state-before <text> --state-after <text>

Renders the shared five-field evidence block from routes/evidence.md for a verification or host
act. Reads the ticket's key and kind, the candidate line from the container's integration head and
tree for a verification ticket (a host act carries no candidate line), and the UTC timestamp; takes
the observation fields from the run. A missing observation field is refused before anything is
read or printed. Prints the complete comment bytes to stdout and writes nothing.`;

const OBSERVATION_FLAG = {
  commands: 'commands', host_identity: 'host-identity', state_before: 'state-before', state_after: 'state-after',
};

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    commands: { type: 'string' }, 'host-identity': { type: 'string' },
    'state-before': { type: 'string' }, 'state-after': { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [reference] = parsed.positionals;
  if (!reference || parsed.positionals.length > 1) throw new Error(USAGE);
  const observations = Object.fromEntries(Object.entries(OBSERVATION_FLAG)
    .map(([name, flag]) => [name, parsed.values[flag]]));
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeEvidence({ workspace, reference, observations });
  console.log(text.trimEnd());
}

entrypoint(import.meta.url, main);
