import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { discoverExamples } from '../src/discoverExamples.ts';

const tempRoot = path.join(process.cwd(), '.tmp-discoverExamples-tests');
const workspaces: string[] = [];

async function createWorkspace(): Promise<string> {
  await mkdir(tempRoot, { recursive: true });
  const workspace = await mkdtemp(path.join(tempRoot, 'case-'));
  workspaces.push(workspace);
  return workspace;
}

async function writeText(filePath: string, content: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content, 'utf8');
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((workspace) => rm(workspace, { recursive: true, force: true })));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe('discoverExamples', () => {
  it('discovers one browser and one terminal demo with parsed fields and source paths', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');

    const browserDir = path.join(examplesDir, 'browser-demo');
    await writeJson(path.join(browserDir, 'metadata.json'), {
      name: 'Browser Demo',
      description: 'Runs in a browser',
      type: 'browser',
    });
    await writeText(path.join(browserDir, 'index.html'), '<!doctype html><h1>browser</h1>');
    await writeText(path.join(browserDir, 'main.js'), 'console.log("browser");');

    const terminalDir = path.join(examplesDir, 'terminal-demo');
    await writeJson(path.join(terminalDir, 'metadata.json'), {
      name: 'Terminal Demo',
      description: 'Runs in a terminal',
      type: 'terminal',
    });
    await writeText(path.join(terminalDir, 'command.txt'), 'npm run hello');
    await writeText(path.join(terminalDir, 'transcript.txt'), '$ npm run hello\nHello');

    const manifest = await discoverExamples(examplesDir);

    expect(manifest.examplesDir).toBe(path.resolve(examplesDir));
    expect(Number.isNaN(Date.parse(manifest.generatedAt))).toBe(false);
    expect(manifest.demos).toHaveLength(2);

    const browserDemo = manifest.demos.find((demo) => demo.name === 'Browser Demo');
    expect(browserDemo).toBeDefined();
    expect(browserDemo).toMatchObject({
      name: 'Browser Demo',
      type: 'browser',
      description: 'Runs in a browser',
      directoryPath: browserDir,
      metadataPath: path.join(browserDir, 'metadata.json'),
      browser: {
        indexHtmlPath: path.join(browserDir, 'index.html'),
        mainJsPath: path.join(browserDir, 'main.js'),
      },
    });
    expect(browserDemo?.sourcePaths).toEqual([
      path.join(browserDir, 'metadata.json'),
      path.join(browserDir, 'index.html'),
      path.join(browserDir, 'main.js'),
    ]);

    const terminalDemo = manifest.demos.find((demo) => demo.name === 'Terminal Demo');
    expect(terminalDemo).toBeDefined();
    expect(terminalDemo).toMatchObject({
      name: 'Terminal Demo',
      type: 'terminal',
      description: 'Runs in a terminal',
      directoryPath: terminalDir,
      metadataPath: path.join(terminalDir, 'metadata.json'),
      terminal: {
        transcriptPath: path.join(terminalDir, 'transcript.txt'),
        commandPath: path.join(terminalDir, 'command.txt'),
      },
    });
    expect(terminalDemo?.sourcePaths).toEqual([
      path.join(terminalDir, 'metadata.json'),
      path.join(terminalDir, 'transcript.txt'),
      path.join(terminalDir, 'command.txt'),
    ]);
  });

  it('fails when metadata.json is missing', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');

    await writeText(path.join(examplesDir, 'missing-metadata', 'index.html'), '<h1>demo</h1>');

    await expect(discoverExamples(examplesDir)).rejects.toThrow(
      "Demo directory 'missing-metadata' is missing required file metadata.json.",
    );
  });

  it('fails when a browser demo is missing both index.html and main.js', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');
    const demoDir = path.join(examplesDir, 'browser-no-entry');

    await writeJson(path.join(demoDir, 'metadata.json'), {
      name: 'Broken Browser',
      description: 'No browser entry files',
      type: 'browser',
    });

    await expect(discoverExamples(examplesDir)).rejects.toThrow(
      "Browser demo 'Broken Browser' in 'browser-no-entry' must include at least one entry file: index.html or main.js.",
    );
  });

  it('fails when a terminal demo is missing required files', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');
    const demoDir = path.join(examplesDir, 'terminal-missing-files');

    await writeJson(path.join(demoDir, 'metadata.json'), {
      name: 'Broken Terminal',
      description: 'No terminal files',
      type: 'terminal',
    });

    await expect(discoverExamples(examplesDir)).rejects.toThrow(
      "Terminal demo 'Broken Terminal' in 'terminal-missing-files' is missing required file(s): transcript.txt, command.txt.",
    );
  });

  it.each([
    {
      label: 'missing required field',
      metadata: {
        description: 'Missing name',
        type: 'browser',
      },
      expected: "metadata.json in 'invalid-metadata' field 'name' must be a string.",
    },
    {
      label: 'empty required field',
      metadata: {
        name: 'Invalid Demo',
        description: '   ',
        type: 'browser',
      },
      expected: "metadata.json in 'invalid-metadata' field 'description' must be a non-empty string.",
    },
    {
      label: 'invalid type',
      metadata: {
        name: 'Invalid Demo',
        description: 'Bad type',
        type: 'desktop',
      },
      expected: `metadata.json in 'invalid-metadata' field 'type' must be either "browser" or "terminal".`,
    },
  ])('fails for invalid metadata: $label', async ({ metadata, expected }) => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');
    const demoDir = path.join(examplesDir, 'invalid-metadata');

    await writeJson(path.join(demoDir, 'metadata.json'), metadata);

    await expect(discoverExamples(examplesDir)).rejects.toThrow(expected);
  });

  it('fails when duplicate demo names exist across directories', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');

    const firstDir = path.join(examplesDir, 'alpha');
    await writeJson(path.join(firstDir, 'metadata.json'), {
      name: 'Duplicate Name',
      description: 'first',
      type: 'terminal',
    });
    await writeText(path.join(firstDir, 'command.txt'), 'echo first');
    await writeText(path.join(firstDir, 'transcript.txt'), 'first');

    const secondDir = path.join(examplesDir, 'beta');
    await writeJson(path.join(secondDir, 'metadata.json'), {
      name: 'Duplicate Name',
      description: 'second',
      type: 'terminal',
    });
    await writeText(path.join(secondDir, 'command.txt'), 'echo second');
    await writeText(path.join(secondDir, 'transcript.txt'), 'second');

    await expect(discoverExamples(examplesDir)).rejects.toThrow(
      "Duplicate demo name 'Duplicate Name' found in 'alpha' and 'beta'. Demo names must be unique.",
    );
  });
});
