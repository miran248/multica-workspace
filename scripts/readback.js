/** The post-merge release readback: the Planner's acceptance run proves the merged surface is the
 *  verified candidate. This is the one fixed field set — the merge sha and tree, the verified tree
 *  and its equality with the merge tree, a host surface's candidate and installed digests with the
 *  rollback target, and the catalogue sync — and the agreement rule: an equal merge tree, a
 *  converged catalogue and an installed host digest equal to the candidate digest accept; any
 *  mismatch keeps both values in the block and applies no `accepted` row. The readback reads and
 *  writes nothing; the acceptance run records its block on the epic. */
import { parseArgs } from 'node:util';
import { ROOT, loadSurfaces } from './config.js';
import { entrypoint } from './cli.js';
import { run, unpack } from './platform.js';
import { assertSurfaceSlots, ancestryOf, baseOf, childKind, loadTable, renderSurface } from './route.js';
import { candidateOf, gitText, refSha, refTree } from './verify.js';
import { verdictOf } from './promote.js';
import { stagedPair } from './release.js';
import { syncPlan } from './sync.js';

export const READBACK_FIELDS = [
  'merge sha',
  'merge tree',
  'verified tree',
  'verified tree equality',
  'host candidate digest',
  'installed digest',
  'rollback target',
  'catalogue sync',
];

const line = (label, value) => `${label}: ${value ?? 'none'}`;

/** One readback's decision and block. `host` is present only for a host surface: its candidate is
 *  built/tagged apart from the default pin and exercised in isolation before the merge, and the
 *  default pin changes only after the merge, when the installed digest is read back against the
 *  candidate digest and the rollback target is named. */
export function readbackDecision({ mergeSha, mergeTree, verifiedTree, catalogue, host = null }) {
  if (!mergeSha) throw new Error('readback: merge sha is missing');
  if (!mergeTree) throw new Error('readback: merge tree is missing');
  if (!verifiedTree) throw new Error('readback: verified tree is missing');
  const findings = [];
  const equal = mergeTree === verifiedTree;
  if (!equal) findings.push(`tree mismatch: merge tree ${mergeTree} ≠ verified tree ${verifiedTree}`);
  if (catalogue !== 'converged') findings.push(`catalogue sync: ${catalogue ?? 'not read'}`);

  const lines = [
    line('merge sha', mergeSha),
    line('merge tree', mergeTree),
    line('verified tree', verifiedTree),
    line('verified tree equality', equal ? 'equal' : 'differ'),
  ];
  if (host) {
    if (host.isolated !== true)
      findings.push('host candidate pin separation: the candidate was not exercised in an isolated sandbox with the default pin untouched');
    if (!host.defaultPin)
      findings.push('host candidate pin separation: default pin is missing; pin separation is unproven');
    if (!host.candidateTag || host.candidateTag === host.defaultPin)
      findings.push(`host candidate pin separation: candidate tag ${host.candidateTag ?? 'none'} is not separate from the default pin ${host.defaultPin ?? 'none'}`);
    if (!host.rollbackTarget) findings.push('rollback target: none');
    if (!host.candidateDigest) findings.push('host candidate digest: none');
    if (!host.installedDigest) findings.push('installed digest: none');
    if (host.installedDigest !== host.candidateDigest)
      findings.push(`host pin mismatch: installed digest ${host.installedDigest ?? 'none'} ≠ candidate digest ${host.candidateDigest ?? 'none'}; rollback target ${host.rollbackTarget ?? 'none'}`);
    lines.push(
      line('host candidate digest', host.candidateDigest),
      line('installed digest', host.installedDigest),
      line('rollback target', host.rollbackTarget),
    );
  }
  lines.push(line('catalogue sync', catalogue));
  const accepted = findings.length === 0;
  return { accepted, row: accepted ? 'accepted' : null, equal, findings, fields: READBACK_FIELDS, block: lines.join('\n') };
}

/** The catalogue sync the readback states: converged when the dry-run plan holds no operation, or
 *  the delta with every pending operation named. A number in the catalogue is a reading's second
 *  carrier, so this label is read from the plan and never typed by a seat. */
export function catalogueText(plan) {
  const operations = plan?.operations ?? [];
  if (!operations.length) return 'converged';
  const named = operations.map(op => `${op.entity} ${op.key} (${op.action ?? 'update'})`).join(', ');
  return `${operations.length} operation${operations.length === 1 ? '' : 's'} pending: ${named}`;
}

/** One readback's values: the merged release's base-branch head sha and tree, the verification
 *  child's PASS and verified tree through `just verify`'s own candidate parser, the host evidence
 *  for a host surface, and `just sync --dry-run`'s plan at the merged head. The render goes through
 *  the one surface renderer at `readback_lines`; nothing is written. */
export function executeReadback({ runner = run, workspace, epic, root = ROOT, git = gitText,
  table = loadTable(root), sync = options => syncPlan(options).plan, host = null } = {}) {
  // The declared surface table is the closed inventory; reading it proves the table is valid before
  // a render, as every recipe does through the one renderer.
  loadSurfaces(root);
  const ticket = runner(workspace, 'issue', 'get', epic);
  if (/^Kind:/mi.test(String(ticket?.description ?? '')))
    throw new Error(`readback: ${ticket.identifier ?? epic} publishes a \`Kind:\`; a child is not a container, and the readback is the container's acceptance`);
  const container = ticket.identifier ?? ticket.id;
  const children = runner(workspace, 'issue', 'children', ticket.id);
  const held = [
    ...(children?.stages ?? []).flatMap(stage => (stage.issues ?? []).map(issue => ({ issue, stage: Number(stage.stage) }))),
    ...(children?.unstaged ?? []).map(issue => ({ issue, stage: null })),
  ];
  const releases = held
    .map(entry => ({ ...entry, kind: childKind(entry.issue) }))
    .filter(entry => entry.kind === 'release')
    .sort((a, b) => (b.stage ?? -1) - (a.stage ?? -1));
  if (!releases.length)
    throw new Error(`readback: ${container} has no release child; the readback reads the merged release`);
  const release = releases[0].issue;
  const releaseKey = release.identifier ?? release.id;
  const links = unpack(runner(workspace, 'issue', 'pull-requests', release.id), 'pull_requests') ?? [];
  const merged = links.filter(link => link.state === 'merged' || link.merged_at);
  if (!merged.length)
    throw new Error(`readback: release ${releaseKey} has no merged pull request; the readback reads the release merge on its base branch`);

  const readAncestor = reference => runner(workspace, 'issue', 'get', reference);
  const base = baseOf('release', ancestryOf('release', ticket, readAncestor));
  const mergeSha = refSha(git, base);
  if (!mergeSha)
    throw new Error(`readback: origin/${base} is not on origin; the release merge sha cannot be read`);
  const mergeTree = refTree(git, base);
  if (!mergeTree)
    throw new Error(`readback: origin/${base} has no readable tree; the release merge tree cannot be read`);

  const verification = stagedPair(release, children).verification;
  if (!verification)
    throw new Error(`readback: container ${container} has no verification child below release ${releaseKey}; the verified tree cannot be read`);
  const verificationKey = verification.identifier ?? verification.id;
  const comments = unpack(runner(workspace, 'issue', 'comment', 'list', verification.id), 'comments') ?? [];
  const cls = verdictOf(comments, table);
  if (cls !== 'pass')
    throw new Error(`readback: verification ${verificationKey} verdict class ${cls ?? 'unrecorded'} is not a PASS; the verified tree is read from a PASS`);
  const verified = candidateOf(comments);
  if (!verified)
    throw new Error(`readback: verification ${verificationKey} PASS names no \`candidate: <head> tree <tree>\` line; the verified tree cannot be read`);

  const plan = sync({ root, runner, workspace });
  const catalogue = catalogueText(plan);
  const decision = readbackDecision({ mergeSha, mergeTree, verifiedTree: verified.tree, catalogue, host });
  const values = {
    merge_sha: mergeSha,
    merge_tree: mergeTree,
    verified_tree: verified.tree,
    verified_tree_equality: decision.equal ? 'equal' : 'differ',
    host_candidate_digest: host?.candidateDigest ?? 'none',
    installed_digest: host?.installedDigest ?? 'none',
    rollback_target: host?.rollbackTarget ?? 'none',
    catalogue_sync: catalogue,
    decision: decision.accepted ? 'accepted' : 'not accepted',
    findings: decision.findings.join('\n'),
  };
  assertSurfaceSlots('release-readback', values, root);
  const text = renderSurface('release-readback', values, { root });
  return { ticket, release, verification, mergeSha, mergeTree, verifiedTree: verified.tree, catalogue, host, decision, text };
}

/** The host evidence a host surface records, grouped from the recipe's own inputs; absent when no
 *  host field is supplied (a catalogue surface declares `deployed-surface: none`). */
export function hostEvidenceOf(values = {}) {
  const supplied = ['host-candidate-digest', 'installed-digest', 'rollback-target', 'host-candidate-tag', 'host-default-pin']
    .some(flag => values[flag] !== undefined) || values['host-isolated'] === true;
  if (!supplied) return null;
  return {
    isolated: values['host-isolated'] === true,
    candidateTag: values['host-candidate-tag'],
    defaultPin: values['host-default-pin'],
    candidateDigest: values['host-candidate-digest'],
    installedDigest: values['installed-digest'],
    rollbackTarget: values['rollback-target'],
  };
}

/* ---------------------------------------------------------------- the recipe */

const USAGE = `readback <epic> [--host-candidate-digest <digest> --installed-digest <digest> --rollback-target <pin> --host-candidate-tag <tag> --host-default-pin <pin> --host-isolated]

Reads the epic's release child's merged pull request on its base branch — the merge sha on the base
branch and that commit's tree — the verification child's recorded PASS and its verified candidate
tree through the same candidate read just verify uses, the host evidence recorded for a host
surface (candidate digest, installed digest, rollback target, plus the candidate tag, default pin
and isolation result when supplied), and just sync --dry-run's plan for the catalogue sync. Passes
them through readbackDecision() and renders routes/readback.md: the field block, the decision
(accepted or not accepted) and, on disagreement, every finding with both values kept. Prints the
complete acceptance-comment bytes to stdout and writes nothing — no ticket is moved, no comment is
posted and no row is applied. The Planner fills no field for a catalogue surface and posts those
bytes unchanged; only on the recipe's decision accepted does the accepted row apply.`;

function main(args = process.argv.slice(2)) {
  const parsed = parseArgs({ args, allowPositionals: true, options: {
    'host-candidate-digest': { type: 'string' }, 'installed-digest': { type: 'string' },
    'rollback-target': { type: 'string' }, 'host-candidate-tag': { type: 'string' },
    'host-default-pin': { type: 'string' }, 'host-isolated': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h' },
  } });
  if (parsed.values.help) { console.log(USAGE); return; }
  const [epic] = parsed.positionals;
  if (!epic || parsed.positionals.length > 1) throw new Error(USAGE);
  const workspace = run('', 'workspace', 'get').id;
  const { text } = executeReadback({ workspace, epic, host: hostEvidenceOf(parsed.values) });
  console.log(text.trimEnd());
}

entrypoint(import.meta.url, main);
