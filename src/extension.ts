import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import * as vscode from 'vscode';
import {
	LanguageClient,
	type LanguageClientOptions,
	type ServerOptions,
	TransportKind,
} from 'vscode-languageclient/node';
import { installBinary } from './download.js';
import { findOnPath } from './resolve.js';

const STALE_MS = 24 * 60 * 60 * 1000;

interface InstallChoice extends vscode.QuickPickItem {
	readonly command?: string;
}

let client: LanguageClient | undefined;
let binary: string | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
	const output = vscode.window.createOutputChannel('Plut', { log: true });
	context.subscriptions.push(output);

	context.subscriptions.push(
		vscode.commands.registerCommand('plut.restart', async () => {
			await stop();
			await start(context, output);
		}),
		vscode.commands.registerCommand('plut.scan', () => {
			const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
			const terminal = root
				? vscode.window.createTerminal({ name: 'Plut', cwd: root })
				: vscode.window.createTerminal({ name: 'Plut' });
			terminal.show();
			terminal.sendText(binary ? `"${binary}"` : 'plut');
		}),
		vscode.commands.registerCommand('plut.install', () => install(context, output)),
		vscode.workspace.onDidChangeConfiguration(async (event) => {
			if (!event.affectsConfiguration('plut.server')) return;
			const choice = await vscode.window.showInformationMessage(
				'Plut settings changed. Restart the language server?',
				'Restart',
			);
			if (choice === 'Restart') {
				await stop();
				await start(context, output);
			}
		}),
	);

	await start(context, output);
}

async function start(
	context: vscode.ExtensionContext,
	output: vscode.LogOutputChannel,
): Promise<void> {
	try {
		binary = await resolveBinary(context, output);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		output.appendLine(message);
		const choice = await vscode.window.showErrorMessage(
			`Plut could not start: ${message}`,
			'Install the CLI',
			'Open settings',
		);
		if (choice === 'Install the CLI') await install(context, output);
		if (choice === 'Open settings') {
			await vscode.commands.executeCommand('workbench.action.openSettings', 'plut.server');
		}
		return;
	}

	output.appendLine(`Using ${binary}`);
	const serverOptions: ServerOptions = {
		command: binary,
		args: ['lsp'],
		transport: TransportKind.stdio,
	};
	const clientOptions: LanguageClientOptions = {
		documentSelector: [{ scheme: 'file', language: 'luau' }],
		outputChannel: output,
	};

	client = new LanguageClient('plut', 'Plut', serverOptions, clientOptions);
	try {
		await client.start();
	} catch (error) {
		output.appendLine(error instanceof Error ? error.message : String(error));
		await vscode.window.showErrorMessage(
			'Plut could not start its language server. See the Plut output channel.',
		);
	}
}

async function resolveBinary(
	context: vscode.ExtensionContext,
	output: vscode.LogOutputChannel,
): Promise<string> {
	const configuration = vscode.workspace.getConfiguration('plut.server');
	const configured = configuration.get<string>('path', '').trim();
	if (configured) {
		if (!existsSync(configured)) {
			throw new Error(`plut.server.path points at ${configured}, which does not exist.`);
		}
		return configured;
	}

	const onPath = await findOnPath('plut');
	if (onPath) return onPath;

	if (!configuration.get<boolean>('autoDownload', true)) {
		throw new Error('plut is not on PATH and plut.server.autoDownload is off.');
	}

	const version = configuration.get<string>('version', 'latest');
	const destination = join(context.globalStorageUri.fsPath, 'bin', version, executable());
	if (existsSync(destination) && !(await isStale(destination, version))) {
		output.appendLine(`Reusing the downloaded binary at ${destination}`);
		return destination;
	}

	const installed = await installBinary(version, destination, (line) => output.appendLine(line));
	return installed.path;
}

function executable(): string {
	return process.platform === 'win32' ? 'plut.exe' : 'plut';
}

async function isStale(path: string, version: string): Promise<boolean> {
	if (version !== 'latest') return false;
	const details = await stat(path);
	return Date.now() - details.mtimeMs > STALE_MS;
}

async function install(
	context: vscode.ExtensionContext,
	output: vscode.LogOutputChannel,
): Promise<void> {
	const choice = await vscode.window.showQuickPick<InstallChoice>(
		[
			{
				label: 'Rokit',
				description: 'rokit add XopoIII/Plut plut',
				command: 'rokit add XopoIII/Plut plut',
			},
			{
				label: 'Cargo',
				description: 'cargo install plut-cli',
				command: 'cargo install plut-cli',
			},
			{ label: 'Download the release', description: 'Into the extension storage' },
		],
		{ placeHolder: 'How should Plut be installed?' },
	);
	if (!choice) return;

	if (!choice.command) {
		const version = vscode.workspace
			.getConfiguration('plut.server')
			.get<string>('version', 'latest');
		const destination = join(context.globalStorageUri.fsPath, 'bin', version, executable());
		await vscode.window.withProgress(
			{ location: vscode.ProgressLocation.Notification, title: 'Installing Plut' },
			async () => {
				const installed = await installBinary(version, destination, (line) =>
					output.appendLine(line),
				);
				const action = await vscode.window.showInformationMessage(
					`Plut ${installed.version} installed.`,
					'Restart the language server',
				);
				if (action === 'Restart the language server') {
					await stop();
					await start(context, output);
				}
			},
		);
		return;
	}

	const terminal = vscode.window.createTerminal({ name: 'Plut install' });
	terminal.show();
	terminal.sendText(choice.command);
}

async function stop(): Promise<void> {
	const running = client;
	client = undefined;
	binary = undefined;
	await running?.stop();
}

export async function deactivate(): Promise<void> {
	await stop();
}
