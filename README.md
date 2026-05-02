# Playport

Playport provides a small CLI for discovering demo folders and building a lightweight playground output.

## Folder conventions

Use one folder per demo under your examples root:

```text
examples/
  <demo-name>/
    metadata.json
    # if metadata.type === "browser":
    index.html and/or main.js
    # if metadata.type === "terminal":
    command.txt + transcript.txt
```

- `metadata.json` must include `name`, `description`, and `type` (`browser` or `terminal`).
- Browser demos require at least one entry file: `index.html` or `main.js`.
- Terminal demos require both `command.txt` and `transcript.txt`.

## Commands

```bash
playport discover <examplesDir>
playport build <examplesDir> --out-dir <dir>
```

- `discover` validates and lists demos from `metadata.json`.
- `build` generates:
  - `index.html`
  - `manifest.json`
  in the output directory (`dist` by default).

## Quickstart

```bash
npm install
npm run discover -- ./examples
npm run build -- ./examples --out-dir dist
```

You can also run the CLI directly:

```bash
npx tsx src/index.ts --help
```
