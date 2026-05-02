import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { buildPlayground } from '../src/buildPlayground.ts';

const tempRoot = path.join(process.cwd(), '.tmp-buildPlayground-tests');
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

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((workspace) => rm(workspace, { recursive: true, force: true })));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe('buildPlayground', () => {
  it.each([
    { label: 'demos field is missing', manifest: {} },
    { label: 'demos field is the wrong type', manifest: { demos: {} } },
  ])('fails manifest validation when $label', async ({ manifest }) => {
    const workspace = await createWorkspace();
    const outDir = path.join(workspace, 'out');

    await expect(buildPlayground(manifest, outDir)).rejects.toThrow('Playground manifest must include a demos array.');
  });

  it('builds browser + terminal demos, copies browser assets, and renders output content', async () => {
    const workspace = await createWorkspace();
    const examplesDir = path.join(workspace, 'examples');
    const outDir = path.join(workspace, 'out');

    const browserDir = path.join(examplesDir, 'browser-demo');
    await writeText(
      path.join(browserDir, 'index.html'),
      '<!doctype html><html><body><h1>Browser Fixture</h1><script src="main.js"></script></body></html>',
    );
    await writeText(path.join(browserDir, 'main.js'), 'console.log("browser fixture");');
    await writeText(path.join(browserDir, 'assets', 'info.txt'), 'copied asset');

    const terminalDir = path.join(examplesDir, 'terminal-demo');
    await writeText(path.join(terminalDir, 'command.txt'), 'npm run hello');
    await writeText(path.join(terminalDir, 'transcript.txt'), '$ npm run hello\nHello from terminal');

    const manifest = {
      title: 'Playport Playground',
      description: 'A local test playground',
      examplesDir,
      demos: [
        {
          id: 'browser-demo-1',
          name: 'Browser Demo',
          slug: 'Fancy Browser Demo',
          type: 'browser',
          description: 'Browser description',
          directoryPath: browserDir,
          browser: {
            indexHtmlPath: path.join(browserDir, 'index.html'),
            mainJsPath: path.join(browserDir, 'main.js'),
          },
        },
        {
          id: 'terminal-demo-1',
          name: 'Terminal Demo',
          type: 'terminal',
          description: 'Terminal description',
          directoryPath: terminalDir,
          terminal: {
            commandPath: path.join(terminalDir, 'command.txt'),
            transcriptPath: path.join(terminalDir, 'transcript.txt'),
          },
        },
      ],
    };

    const result = await buildPlayground(manifest, outDir);

    expect(result.indexPath).toBe(path.join(outDir, 'index.html'));
    expect(result.manifestPath).toBe(path.join(outDir, 'manifest.json'));

    expect(await readFile(path.join(outDir, 'demos', 'fancy-browser-demo', 'index.html'), 'utf8')).toContain(
      'Browser Fixture',
    );
    expect(await readFile(path.join(outDir, 'demos', 'fancy-browser-demo', 'main.js'), 'utf8')).toContain(
      'browser fixture',
    );
    expect(await readFile(path.join(outDir, 'demos', 'fancy-browser-demo', 'assets', 'info.txt'), 'utf8')).toBe(
      'copied asset',
    );

    const renderedIndex = await readFile(result.indexPath, 'utf8');
    expect(renderedIndex).toContain('src="demos/fancy-browser-demo/index.html"');
    expect(renderedIndex).toContain('npm run hello');
    expect(renderedIndex).toContain('Hello from terminal');

    const writtenManifest = JSON.parse(await readFile(result.manifestPath, 'utf8'));
    expect(writtenManifest).toEqual(manifest);
  });

  it('fails with a clear error for unsupported demo types', async () => {
    const workspace = await createWorkspace();
    const outDir = path.join(workspace, 'out');

    await expect(
      buildPlayground(
        {
          demos: [
            {
              id: 'unsupported-demo',
              type: 'native',
            },
          ],
        },
        outDir,
      ),
    ).rejects.toThrow(
      'Unsupported demo type "native" for demo "unsupported-demo". Supported types: browser, terminal.',
    );
  });
});
