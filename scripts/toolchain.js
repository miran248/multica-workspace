/** The suite's toolchain preflight: `.tool-versions` is the one carrier of the pinned Node.js
 *  version and `just test` refuses a run whose `node` is another build before any test starts.
 *  asdf gives `ASDF_NODEJS_VERSION` precedence over the file, and the task shell's cwd may be
 *  outside the checkout, so the pin is read from the checkout the script belongs to. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './config.js';
import { entrypoint } from './cli.js';

const FILE = '.tool-versions';

/** The pinned nodejs entry, as `.tool-versions` states it. */
export function pinnedNode(root = ROOT) {
  let text;
  try {
    text = readFileSync(join(root, FILE), 'utf8');
  } catch {
    throw new Error(`Toolchain: cannot read ${FILE} from the checkout`);
  }
  const pin = /^nodejs[ \t]+(\S+)/m.exec(text)?.[1];
  if (!pin) throw new Error(`Toolchain: ${FILE} names no nodejs entry`);
  return pin;
}

/** Refuse when the running node is not the pinned one; name the file, the pin and the run. */
export function assertToolchain({ root = ROOT, running = process.version } = {}) {
  const pinned = pinnedNode(root);
  const normalize = version => version.replace(/^v/, '');
  if (normalize(pinned) !== normalize(running))
    throw new Error(`Toolchain: ${FILE} pins nodejs ${pinned}, running ${running}`);
  return { pinned, running };
}

function main() {
  assertToolchain();
}

entrypoint(import.meta.url, main);
