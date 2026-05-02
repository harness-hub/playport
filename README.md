# Playport

**Turn raw demo folders into a polished, shareable playground in minutes.**

> 📸 **GIF/screenshot placeholder:** add a short product capture here (for example `assets/playport-demo.gif`).

## Why

Demos often end up scattered across folders with inconsistent setup and no clean way to share them. Playport scans a single examples directory, enforces a simple convention, and builds a static showcase page you can open or publish anywhere.

## Install

Playport is currently used as a **repo-local CLI** (not a published npm package):

```bash
npm install
```

## Quickstart

```bash
npm install
npm test
npm run playport -- --help
npm run discover -- ./examples
npm run build -- ./examples --out-dir dist
```

This generates `dist/index.html` and `dist/manifest.json`.

## Features

- **Folder-based discovery:** scans each subdirectory in your examples root.
- **Convention validation:** checks required `metadata.json` fields (`name`, `description`, `type`) and runtime-specific files.
- **Two runtime types:** supports `browser` and `terminal` demos.
- **Static build output:** writes `index.html` + `manifest.json` to `dist/` (or a custom `--out-dir`).
- **Rich demo cards:** browser previews via iframe, terminal command/transcript panes, and embedded source panels (for example `index.html`, `main.js`, `command.txt`, `transcript.txt`).

## Examples

- `examples/browser-counter` — browser demo with `index.html` + `main.js` (interactive counter preview).
- `examples/terminal-hello` — terminal walkthrough from `command.txt` and `transcript.txt`.

## Roadmap

- Richer demo metadata (tags, grouping, ordering).
- Better gallery UX (search/filter, improved layout controls).
- Optional packaging/publishing workflows once distribution requirements are finalized.

## Contributing

1. Fork and create a feature branch.
2. Make your change and keep it focused.
3. Run `npm test` and the CLI quickstart commands.
4. Open a PR with a clear description.

## License

MIT — see [LICENSE](./LICENSE).
