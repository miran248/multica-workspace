/** The post-merge release readback: the Planner's acceptance run proves the merged surface is the
 *  verified candidate. This is the one fixed field set — the merge sha and tree, the verified tree
 *  and its equality with the merge tree, a host surface's candidate and installed digests with the
 *  rollback target, and the catalogue sync — and the agreement rule: an equal merge tree, a
 *  converged catalogue and an installed host digest equal to the candidate digest accept; any
 *  mismatch keeps both values in the block and applies no `accepted` row. The readback reads and
 *  writes nothing; the acceptance run records its block on the epic. */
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
