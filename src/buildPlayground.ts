import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  escapeHtml,
  renderBrowserDemoSection,
  renderTerminalDemoSection,
  type BrowserDemoCard,
  type CodePanel,
  type TerminalDemoCard,
} from './demoRuntimes.ts';

type JsonRecord = Record<string, unknown>;

export type BuildResult = {
  indexPath: string;
  manifestPath: string;
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function toPosix(value: string): string {
  return value.split(path.sep).join('/');
}

function slugify(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized || 'demo';
}

function resolvePath(baseDir: string, candidate: string): string {
  return path.isAbsolute(candidate) ? candidate : path.resolve(baseDir, candidate);
}

function relativePathIfInside(parentDir: string, targetPath: string): string | undefined {
  const relativePath = path.relative(parentDir, targetPath);

  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    return undefined;
  }

  return relativePath;
}

async function pathIsDirectory(targetPath: string): Promise<boolean> {
  try {
    const entry = await stat(targetPath);
    return entry.isDirectory();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}

async function readTextFileIfPresent(targetPath: string): Promise<string | undefined> {
  try {
    return await readFile(targetPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
}

async function readFirstPresentText(baseDir: string, candidates: Array<string | undefined>): Promise<string | undefined> {
  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }

    const absolutePath = resolvePath(baseDir, candidate);
    const content = await readTextFileIfPresent(absolutePath);

    if (content !== undefined) {
      return content;
    }
  }

  return undefined;
}

async function copyDirectoryRecursive(sourceDir: string, destinationDir: string): Promise<void> {
  await mkdir(destinationDir, { recursive: true });

  const entries = await readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const destinationPath = path.join(destinationDir, entry.name);

    if (entry.isDirectory()) {
      await copyDirectoryRecursive(sourcePath, destinationPath);
      continue;
    }

    if (entry.isFile()) {
      await mkdir(path.dirname(destinationPath), { recursive: true });
      await copyFile(sourcePath, destinationPath);
    }
  }
}

function manifestBaseDir(manifest: JsonRecord): string {
  const directory = asString(manifest.examplesDir) ?? asString(manifest.baseDir) ?? asString(manifest.rootDir) ?? process.cwd();
  return path.resolve(directory);
}

function readInlineText(demo: JsonRecord, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = asString(demo[key]);
    if (value !== undefined) {
      return value;
    }
  }

  return undefined;
}

function readManifestDemos(manifest: JsonRecord): JsonRecord[] {
  const demos = manifest.demos;
  if (!Array.isArray(demos)) {
    throw new Error('Playground manifest must include a demos array.');
  }

  return demos.map((demo) => asRecord(demo));
}

async function resolveDemoDirectory(demo: JsonRecord, baseDir: string): Promise<string | undefined> {
  const browser = asRecord(demo.browser);
  const terminal = asRecord(demo.terminal);

  const candidates = [
    asString(demo.directoryPath),
    asString(demo.sourceDir),
    asString(demo.dir),
    asString(demo.path),
    asString(demo.exampleDir),
    asString(demo.demoDir),
    asString(browser.indexHtmlPath) ? path.dirname(asString(browser.indexHtmlPath) as string) : undefined,
    asString(browser.mainJsPath) ? path.dirname(asString(browser.mainJsPath) as string) : undefined,
    asString(terminal.commandPath) ? path.dirname(asString(terminal.commandPath) as string) : undefined,
    asString(terminal.transcriptPath) ? path.dirname(asString(terminal.transcriptPath) as string) : undefined,
  ].filter((value): value is string => Boolean(value));

  const slugCandidate = asString(demo.slug) ?? asString(demo.id) ?? asString(demo.name);
  if (slugCandidate) {
    candidates.push(path.join('examples', slugCandidate));
  }

  for (const candidate of candidates) {
    const absolutePath = resolvePath(baseDir, candidate);
    if (await pathIsDirectory(absolutePath)) {
      return absolutePath;
    }
  }

  return undefined;
}

function renderPlaygroundPage(options: {
  title: string;
  description?: string;
  browserSection: string;
  terminalSection: string;
}): string {
  const description = options.description
    ? `<p class="page__description">${escapeHtml(options.description)}</p>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(options.title)}</title>
    <style>
      :root { color-scheme: light dark; }
      body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; margin: 0; background: #0b1020; color: #e5ecff; }
      .page { max-width: 1100px; margin: 0 auto; padding: 32px 20px 80px; }
      .page h1 { margin: 0 0 8px; font-size: 2rem; }
      .page__description { margin: 0 0 32px; color: #c6d2ff; }
      .demo-section { margin-bottom: 36px; }
      .demo-section h2 { margin-bottom: 14px; }
      .demo-section__cards { display: grid; gap: 16px; }
      .demo-card { border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 12px; padding: 16px; background: #111936; }
      .demo-card__header h3 { margin: 0 0 8px; }
      .demo-card__description { margin: 0; color: #c6d2ff; }
      .demo-card__preview { margin-top: 12px; }
      iframe { width: 100%; height: 280px; border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 8px; background: #fff; }
      .terminal-preview { display: grid; gap: 10px; }
      .terminal-preview__command, .terminal-preview__output, .code-panel pre {
        margin: 0;
        overflow-x: auto;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        padding: 10px 12px;
        background: #050913;
      }
      .terminal-preview__command { color: #6ee7b7; }
      .demo-card__code-grid { margin-top: 12px; display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
      .code-panel__title { margin-bottom: 6px; color: #b5c7ff; font-size: 0.9rem; font-weight: 600; }
    </style>
  </head>
  <body>
    <main class="page">
      <h1>${escapeHtml(options.title)}</h1>
      ${description}
      ${options.browserSection}
      ${options.terminalSection}
    </main>
  </body>
</html>`;
}

async function buildBrowserCard(options: {
  demo: JsonRecord;
  index: number;
  outDir: string;
  baseDir: string;
}): Promise<BrowserDemoCard> {
  const { demo, index, outDir, baseDir } = options;
  const browser = asRecord(demo.browser);

  const id = asString(demo.id) ?? asString(demo.slug) ?? asString(demo.name) ?? `browser-demo-${index + 1}`;
  const title = asString(demo.title) ?? asString(demo.name) ?? id;
  const description = asString(demo.description);

  const indexHtmlInline = readInlineText(demo, 'indexHtml', 'html');
  const mainJsInline = readInlineText(demo, 'mainJs', 'javascript', 'js');

  const indexHtmlPath = asString(browser.indexHtmlPath) ?? asString(demo.indexHtmlPath);
  const mainJsPath = asString(browser.mainJsPath) ?? asString(demo.mainJsPath);

  const sourceDir = await resolveDemoDirectory(demo, baseDir);
  const codePanels: CodePanel[] = [];

  if (sourceDir) {
    const slug = slugify(asString(demo.slug) ?? id);
    const targetDir = path.join(outDir, 'demos', slug);
    await copyDirectoryRecursive(sourceDir, targetDir);

    const manifestEntryPath = indexHtmlPath ? relativePathIfInside(sourceDir, resolvePath(baseDir, indexHtmlPath)) : undefined;
    const entryFile = asString(demo.entryFile) ?? manifestEntryPath ?? 'index.html';
    const iframeSrc = toPosix(path.relative(outDir, path.join(targetDir, entryFile)));

    const indexHtml =
      indexHtmlInline ??
      (await readFirstPresentText(baseDir, [indexHtmlPath, path.join(sourceDir, 'index.html')]));
    const mainJs =
      mainJsInline ??
      (await readFirstPresentText(baseDir, [mainJsPath, path.join(sourceDir, 'main.js')]));

    if (indexHtml !== undefined) {
      codePanels.push({ title: 'index.html', language: 'html', code: indexHtml });
    }

    if (mainJs !== undefined) {
      codePanels.push({ title: 'main.js', language: 'js', code: mainJs });
    }

    return {
      id,
      title,
      description,
      iframeSrc,
      codePanels,
    };
  }

  if (!indexHtmlInline) {
    throw new Error(`Browser demo \"${id}\" requires a source directory or inline indexHtml.`);
  }

  codePanels.push({ title: 'index.html', language: 'html', code: indexHtmlInline });
  if (mainJsInline !== undefined) {
    codePanels.push({ title: 'main.js', language: 'js', code: mainJsInline });
  }

  return {
    id,
    title,
    description,
    iframeSrcdoc: indexHtmlInline,
    codePanels,
  };
}

async function buildTerminalCard(options: {
  demo: JsonRecord;
  index: number;
  baseDir: string;
}): Promise<TerminalDemoCard> {
  const { demo, index, baseDir } = options;
  const terminal = asRecord(demo.terminal);

  const id = asString(demo.id) ?? asString(demo.slug) ?? asString(demo.name) ?? `terminal-demo-${index + 1}`;
  const title = asString(demo.title) ?? asString(demo.name) ?? id;
  const description = asString(demo.description);

  const sourceDir = await resolveDemoDirectory(demo, baseDir);
  const commandPath = asString(terminal.commandPath) ?? asString(demo.commandPath);
  const transcriptPath = asString(terminal.transcriptPath) ?? asString(demo.transcriptPath);

  const commandFile = asString(demo.commandFile) ?? (commandPath ? path.basename(commandPath) : 'command.txt');
  const transcriptFile = asString(demo.transcriptFile) ?? (transcriptPath ? path.basename(transcriptPath) : 'transcript.txt');

  const command =
    readInlineText(demo, 'command') ??
    (await readFirstPresentText(baseDir, [commandPath, sourceDir ? path.join(sourceDir, commandFile) : undefined])) ??
    '';
  const transcript =
    readInlineText(demo, 'transcript') ??
    (await readFirstPresentText(baseDir, [transcriptPath, sourceDir ? path.join(sourceDir, transcriptFile) : undefined])) ??
    '';

  const codePanels: CodePanel[] = [
    { title: commandFile, language: 'bash', code: command },
    { title: transcriptFile, language: 'text', code: transcript },
  ];

  return {
    id,
    title,
    description,
    command,
    transcript,
    codePanels,
  };
}

function inferDemoType(demo: JsonRecord): string {
  const explicit = (asString(demo.type) ?? asString(demo.runtime) ?? '').toLowerCase();
  if (explicit) {
    return explicit;
  }

  const hasBrowserObject = Object.keys(asRecord(demo.browser)).length > 0;
  if (hasBrowserObject) {
    return 'browser';
  }

  const hasTerminalObject = Object.keys(asRecord(demo.terminal)).length > 0;
  if (hasTerminalObject) {
    return 'terminal';
  }

  return '';
}

export async function buildPlayground(manifest: unknown, outDir: string): Promise<BuildResult> {
  const safeManifest = asRecord(manifest);
  const demos = readManifestDemos(safeManifest);
  const distDir = path.resolve(outDir);
  const baseDir = manifestBaseDir(safeManifest);

  await mkdir(distDir, { recursive: true });

  const browserCards: BrowserDemoCard[] = [];
  const terminalCards: TerminalDemoCard[] = [];

  for (let index = 0; index < demos.length; index += 1) {
    const demo = demos[index];
    const id = asString(demo.id) ?? asString(demo.slug) ?? asString(demo.name) ?? `demo-${index + 1}`;
    const demoType = inferDemoType(demo);

    if (demoType === 'browser') {
      browserCards.push(await buildBrowserCard({ demo, index, outDir: distDir, baseDir }));
      continue;
    }

    if (demoType === 'terminal') {
      terminalCards.push(await buildTerminalCard({ demo, index, baseDir }));
      continue;
    }

    throw new Error(
      `Unsupported demo type \"${demoType || 'unknown'}\" for demo \"${id}\". Supported types: browser, terminal.`,
    );
  }

  const title = asString(safeManifest.title) ?? 'Playground';
  const description = asString(safeManifest.description);

  const html = renderPlaygroundPage({
    title,
    description,
    browserSection: renderBrowserDemoSection(browserCards),
    terminalSection: renderTerminalDemoSection(terminalCards),
  });

  const indexPath = path.join(distDir, 'index.html');
  const manifestPath = path.join(distDir, 'manifest.json');

  await Promise.all([
    writeFile(indexPath, html, 'utf8'),
    writeFile(manifestPath, `${JSON.stringify(safeManifest, null, 2)}\n`, 'utf8'),
  ]);

  return { indexPath, manifestPath };
}
