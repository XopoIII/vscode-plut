/** The GitHub release the extension installs from. */
const RELEASES = 'https://api.github.com/repos/XopoIII/Plut/releases';

export interface ReleaseAsset {
	readonly name: string;
	readonly url: string;
}

export interface Release {
	readonly tag: string;
	readonly assets: readonly ReleaseAsset[];
}

export class ReleaseError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'ReleaseError';
	}
}

export async function fetchRelease(version: string): Promise<Release> {
	const url =
		version === 'latest'
			? `${RELEASES}/latest`
			: `${RELEASES}/tags/${encodeURIComponent(version)}`;
	const response = await fetch(url, {
		headers: { accept: 'application/vnd.github+json', 'user-agent': 'vscode-plut' },
	});
	if (!response.ok) {
		throw new ReleaseError(
			`GitHub returned ${response.status} ${response.statusText} for ${version}`,
		);
	}

	const body = (await response.json()) as {
		tag_name?: string;
		assets?: { name?: string; browser_download_url?: string }[];
	};
	const tag = body.tag_name;
	if (!tag) throw new ReleaseError('the release has no tag');

	const assets = (body.assets ?? []).flatMap((asset) =>
		asset.name && asset.browser_download_url
			? [{ name: asset.name, url: asset.browser_download_url }]
			: [],
	);
	return { tag, assets };
}

export function findAsset(release: Release, name: string): ReleaseAsset {
	const asset = release.assets.find((item) => item.name === name);
	if (!asset) throw new ReleaseError(`the ${release.tag} release has no ${name}`);
	return asset;
}
