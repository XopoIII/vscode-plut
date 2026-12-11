// Bundles the extension into one CommonJS file. `vscode` is provided by the editor and
// stays external; everything else, including the archive tools, is bundled.
import { build, context } from 'esbuild';

const watch = process.argv.includes('--watch');
const lib = process.argv.includes('--lib');

const options = {
	entryPoints: lib ? ['src/lib.ts'] : ['src/extension.ts'],
	bundle: true,
	platform: 'node',
	target: 'node20',
	format: lib ? 'esm' : 'cjs',
	outfile: lib ? 'dist/lib.mjs' : 'dist/extension.js',
	external: ['vscode'],
	sourcemap: true,
	minify: false,
	logLevel: 'info',
};

if (watch) {
	const ctx = await context(options);
	await ctx.watch();
} else {
	await build(options);
}
