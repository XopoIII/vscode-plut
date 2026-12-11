import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { delimiter, join } from 'node:path';

/**
 * Find an executable on PATH.
 *
 * A GUI-launched editor does not always inherit the shell PATH, so the caller treats a
 * miss here as "try the downloaded copy" rather than as an error.
 */
export async function findOnPath(name: string): Promise<string | undefined> {
	const extensions =
		process.platform === 'win32' ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';') : [''];

	for (const directory of (process.env.PATH ?? '').split(delimiter)) {
		if (!directory) continue;
		for (const extension of extensions) {
			const candidate = join(directory, name + extension.toLowerCase());
			try {
				await access(
					candidate,
					process.platform === 'win32' ? constants.F_OK : constants.X_OK,
				);
				return candidate;
			} catch {
				// The candidate is not there; try the next one.
			}
		}
	}
	return undefined;
}
