import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../scripts/config.js';
import { assertToolchain } from '../scripts/toolchain.js';

test('the toolchain preflight passes on the checkout and refuses a temporary pin with its message', t => {
  // The repository's own .tool-versions passes against the running node.
  assert.doesNotThrow(() => assertToolchain({ root: ROOT }));
  // A temporary .tool-versions naming another version refuses, naming the file, the pin and the run.
  const root = mkdtempSync(join(tmpdir(), 'multica-toolchain-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const current = process.version.replace(/^v/, '');
  const other = `${Number(current.split('.')[0]) + 1}.0.0`;
  writeFileSync(join(root, '.tool-versions'), `nodejs ${other}\n`);
  assert.throws(() => assertToolchain({ root, running: `v${current}` }),
    new RegExp(`Toolchain: \\.tool-versions pins nodejs ${other.replaceAll('.', '\\.')}, running v${current.replaceAll('.', '\\.')}$`));
  // The preflight reads the checkout the script belongs to, not the task shell's cwd.
  const run = spawnSync(process.execPath, [join(ROOT, 'scripts/toolchain.js')], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});
