# Plut for VS Code

Security analysis for Luau and Roblox in the editor. The extension starts the
[Plut](https://github.com/XopoIII/Plut) language server and shows client-to-server
findings as you type: a value the client controls that reaches currency, inventory,
progression, a `DataStore` or another trusted server operation.

Plut is not a linter, a formatter or a type checker. `stylua` formats, `selene` lints
style, `luau-lsp` checks types, and Plut owns the trust boundary. They run together.

## Install

From a release, until the Marketplace listing is live:

```sh
code --install-extension plut.vsix
```

Download `plut.vsix` from the [latest release](https://github.com/XopoIII/vscode-plut/releases/latest)
first. The workflow attaches it to every tag.

Then:

1. Open a Roblox or Luau project.
2. The extension finds `plut` on `PATH` or downloads the latest release into its storage.

A GUI-launched editor does not always inherit the shell `PATH`, so the download is the
default for most machines. Set `plut.server.path` to use a binary you installed yourself,
for example with `rokit add XopoIII/Plut plut`.

## Settings

| Setting                    | Default  | Meaning                                                                                            |
| -------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| `plut.server.path`         | empty    | Path to the `plut` binary. Empty means PATH, then the downloaded copy.                             |
| `plut.server.version`      | `latest` | Release tag to download. Pin it to keep every machine on the same analyzer.                        |
| `plut.server.autoDownload` | `true`   | Download a release when `plut` is not on PATH. The archive is checked against the release SHA-256. |

The downloaded copy under `latest` is refreshed after 24 hours. A pinned tag is never
replaced.

## Commands

- **Plut: Restart the language server**
- **Plut: Scan the project** opens a terminal at the project root.
- **Plut: Install the CLI** offers Rokit, Cargo or the release download.

## What the server reports

File-level findings for the open buffer, and a project scan when the server starts and
when a file is saved. Cross-module rules read files from disk, so an unsaved buffer is
covered by the file-level rules only until it is saved. This is the same boundary the
[limitations page](https://xopoiii.github.io/Plut/guides/limitations/) describes.

A file that fails to parse is reported as `GB000`, never skipped silently.

## Security

The extension downloads a release asset and verifies it against the `.sha256` published
next to it. The checksum catches a corrupted download; it is not a signature. Set
`plut.server.autoDownload` to `false` and point `plut.server.path` at a binary you built or
installed yourself if you need that guarantee.

## Development

```sh
npm ci
npm run verify        # Biome, typecheck and the esbuild bundle
npm run smoke         # download the current release through the installer
npm run package       # a .vsix with the bundled extension
```

Biome owns formatting and linting; `npx biome check --write .` fixes both. The editor
settings in `.vscode/` point at the same formatter.

## License

MIT. Plut itself is MIT OR Apache-2.0.
