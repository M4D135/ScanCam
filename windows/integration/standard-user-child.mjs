/** Test-only child: opens its own logs after the native parent verified its token. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { closeSync, openSync, writeSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = dirname(fileURLToPath(import.meta.url));
const root = resolve(directory, '../..');
const output = join(root, 'windows/output/integration');
const [stdout, stderr, ...editions] = process.argv.slice(2);
assert.equal(process.platform, 'win32', 'This child is only for the native Windows test.');
assert.equal(dirname(resolve(stdout)), output);
assert.equal(dirname(resolve(stderr)), output);
assert.match(basename(stdout), /^[a-f0-9]{32}-standard-user\.stdout\.log$/u);
assert.equal(basename(stderr), basename(stdout).replace('.stdout.', '.stderr.'));
assert.ok(editions.every((edition) => ['free', 'store'].includes(edition)));

const handles = [];
try {
  handles.push(openSync(stdout, 'wx'));
  handles.push(openSync(stderr, 'wx'));
  // Node's supported stdio redirection passes only these child-opened descriptors.
  // No handle from the elevated launcher is imported into this process.
  const child = spawn(process.execPath, [join(directory, 'smoke.mjs'), ...editions], {
    cwd: root, env: process.env, windowsHide: true,
    stdio: ['ignore', handles[0], handles[1]],
  });
  const result = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
  process.exitCode = result;
} catch (error) {
  const diagnostic = handles[1] ?? handles[0];
  if (diagnostic !== undefined) writeSync(diagnostic, `${error.stack || String(error)}\n`);
  process.exitCode = 1;
} finally {
  for (const handle of handles) closeSync(handle);
}
