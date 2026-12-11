// Downloads a real release through the same code the extension uses, then checks that the
// binary exists and is not empty. Run with `npm run smoke`.
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assetNames, fetchRelease, findAsset, installBinary, targetFor } from '../dist/lib.mjs';

const target = targetFor(process.platform, process.arch);
assert.ok(target, `no release target for ${process.platform}/${process.arch}`);

const release = await fetchRelease('latest');
const names = assetNames(target);
assert.ok(findAsset(release, names.archive).url.endsWith(names.archive));
assert.ok(findAsset(release, names.checksum).url.endsWith(names.checksum));

const directory = await mkdtemp(join(tmpdir(), 'plut-smoke-'));
const destination = join(directory, target.executable);

try {
	const installed = await installBinary('latest', destination, (line) => console.log(line));
	const details = await stat(destination);
	assert.ok(details.size > 1_000_000, `the binary is ${details.size} bytes`);
	assert.equal(installed.version, release.tag);
	console.log(`ok: ${installed.version} at ${installed.path} (${details.size} bytes)`);
} finally {
	await rm(directory, { recursive: true, force: true });
}
