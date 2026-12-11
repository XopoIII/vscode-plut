/**
 * The release triple for a platform and architecture.
 *
 * The mapping is deliberately explicit: a new release target is a code change, not a
 * guess from the `process` values.
 */
export type ArchiveFormat = 'tar.gz' | 'zip';

export interface Target {
	readonly triple: string;
	readonly archive: ArchiveFormat;
	readonly executable: string;
}

const TARGETS: Readonly<Record<string, Target>> = {
	'darwin-arm64': { triple: 'aarch64-apple-darwin', archive: 'tar.gz', executable: 'plut' },
	'darwin-x64': { triple: 'x86_64-apple-darwin', archive: 'tar.gz', executable: 'plut' },
	'linux-x64': { triple: 'x86_64-unknown-linux-gnu', archive: 'tar.gz', executable: 'plut' },
	'win32-x64': { triple: 'x86_64-pc-windows-msvc', archive: 'zip', executable: 'plut.exe' },
};

export function targetFor(platform: string, arch: string): Target | undefined {
	return TARGETS[`${platform}-${arch}`];
}

export function assetNames(target: Target): { archive: string; checksum: string } {
	return {
		archive: `plut-${target.triple}.${target.archive}`,
		checksum: `plut-${target.triple}.sha256`,
	};
}
