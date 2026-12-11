import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { access, chmod, copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import * as tar from 'tar';
import { assetNames, type Target, targetFor } from './platform.js';
import { fetchRelease, findAsset } from './release.js';

export interface InstalledBinary {
	readonly path: string;
	readonly version: string;
}

/**
 * Download a release, verify it against the published SHA-256 and place the binary at
 * `destination`.
 *
 * The checksum ships next to the archive in the same release, so it catches a corrupted
 * or truncated download and a proxy that rewrote the archive. It is not a signature: a
 * compromised release would carry a matching checksum.
 */
export async function installBinary(
	version: string,
	destination: string,
	log: (line: string) => void,
): Promise<InstalledBinary> {
	const target = targetFor(process.platform, process.arch);
	if (!target) {
		throw new Error(
			`Plut has no prebuilt binary for ${process.platform}/${process.arch}. ` +
				'Install it with Rokit or Cargo and set plut.server.path.',
		);
	}

	log(`Fetching the ${version} release`);
	const release = await fetchRelease(version);
	const names = assetNames(target);
	const archive = findAsset(release, names.archive);
	const checksum = findAsset(release, names.checksum);

	log(`Downloading ${names.archive} from ${release.tag}`);
	const bytes = await download(archive.url);
	await verify(bytes, checksum.url);

	const extractDir = await mkdtemp(join(tmpdir(), 'plut-'));
	try {
		const archivePath = join(extractDir, names.archive);
		await writeFile(archivePath, bytes);
		log(`Extracting ${names.archive}`);
		await extractArchive(archivePath, extractDir, target);

		const binary = join(extractDir, target.executable);
		await access(binary, constants.F_OK);
		await mkdir(dirname(destination), { recursive: true });
		await copyFile(binary, destination);
		if (process.platform !== 'win32') await chmod(destination, 0o755);
		log(`Installed ${release.tag} at ${destination}`);
		return { path: destination, version: release.tag };
	} finally {
		await rm(extractDir, { recursive: true, force: true });
	}
}

async function download(url: string): Promise<Buffer> {
	const response = await fetch(url, {
		headers: { 'user-agent': 'vscode-plut' },
		redirect: 'follow',
	});
	if (!response.ok) throw new Error(`Download failed: ${response.status} ${response.statusText}`);
	return Buffer.from(await response.arrayBuffer());
}

async function verify(bytes: Buffer, checksumUrl: string): Promise<void> {
	const response = await fetch(checksumUrl, {
		headers: { 'user-agent': 'vscode-plut' },
		redirect: 'follow',
	});
	if (!response.ok) throw new Error(`Checksum download failed: ${response.status}`);
	const expected = (await response.text()).trim().split(/\s+/)[0]?.toLowerCase();
	if (!expected) throw new Error('the release checksum is empty');
	const actual = createHash('sha256').update(bytes).digest('hex');
	if (actual !== expected) {
		throw new Error(`Checksum mismatch: expected ${expected}, got ${actual}`);
	}
}

async function extractArchive(path: string, dir: string, target: Target): Promise<void> {
	if (target.archive === 'zip') {
		// Windows ships bsdtar as `tar.exe`, and it reads zip archives. Using it keeps a
		// zip library with a path-traversal advisory out of the extension.
		await run('tar', ['-xf', path, '-C', dir]);
		return;
	}
	await tar.x({ file: path, cwd: dir });
}

function run(command: string, args: readonly string[]): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { stdio: 'ignore' });
		child.on('error', reject);
		child.on('exit', (code) => {
			if (code === 0) resolve();
			else reject(new Error(`${command} exited with code ${code}`));
		});
	});
}
