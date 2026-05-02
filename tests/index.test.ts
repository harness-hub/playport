import { spawn } from 'node:child_process';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

type CliResult = {
  code: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
};

const tempRoots: string[] = [];

function runCli(args: string[]): Promise<CliResult> {
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';

  return new Promise((resolve, reject) => {
    const child = spawn(command, ['tsx', 'src/index.ts', ...args], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    child.on('error', reject);
    child.on('close', (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

async function createExamplesFixture(): Promise<{ examplesDir: string; outDir: string }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'playport-cli-smoke-'));
  tempRoots.push(root);

  const examplesDir = path.join(root, 'examples');
  const outDir = path.join(root, 'out');
  const browserDir = path.join(examplesDir, 'browser-fixture');
  const terminalDir = path.join(examplesDir, 'terminal-fixture');

  await Promise.all([
    mkdir(browserDir, { recursive: true }),
    mkdir(terminalDir, { recursive: true }),
  ]);

  await Promise.all([
    writeFile(
      path.join(browserDir, 'metadata.json'),
      `${JSON.stringify({
        name: 'Browser Fixture',
        description: 'Browser fixture demo.',
        type: 'browser',
      }, null, 2)}\n`,
      'utf8',
    ),
    writeFile(path.join(browserDir, 'index.html'), '<!doctype html><html><body>browser</body></html>\n', 'utf8'),
    writeFile(path.join(browserDir, 'main.js'), 'console.log("browser fixture");\n', 'utf8'),
    writeFile(
      path.join(terminalDir, 'metadata.json'),
      `${JSON.stringify({
        name: 'Terminal Fixture',
        description: 'Terminal fixture demo.',
        type: 'terminal',
      }, null, 2)}\n`,
      'utf8',
    ),
    writeFile(path.join(terminalDir, 'command.txt'), 'echo "terminal fixture"\n', 'utf8'),
    writeFile(path.join(terminalDir, 'transcript.txt'), 'terminal fixture\n', 'utf8'),
  ]);

  return { examplesDir, outDir };
}

afterEach(async () => {
  const rootsToDelete = tempRoots.splice(0, tempRoots.length);
  await Promise.all(rootsToDelete.map((root) => rm(root, { recursive: true, force: true })));
});

describe('src/index.ts CLI smoke tests', () => {
  it('hello command exits 0 and prints greeting', async () => {
    const result = await runCli(['hello']);

    expect(result.signal).toBeNull();
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('=== Playport ===');
    expect(result.stdout).toContain('Use "playport --help" to see discover/build commands.');
  });

  it('discover command exits 0 and prints discovered demos', async () => {
    const { examplesDir } = await createExamplesFixture();
    const result = await runCli(['discover', examplesDir]);

    expect(result.signal).toBeNull();
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Discovered 2 demo(s)');
    expect(result.stdout).toContain('- [browser] Browser Fixture: Browser fixture demo.');
    expect(result.stdout).toContain('- [terminal] Terminal Fixture: Terminal fixture demo.');
  });

  it('build command exits 0 and generates index.html and manifest.json', async () => {
    const { examplesDir, outDir } = await createExamplesFixture();
    const result = await runCli(['build', examplesDir, '--out-dir', outDir]);

    expect(result.signal).toBeNull();
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Built playground for 2 demo(s).');
    await expect(access(path.join(outDir, 'index.html'))).resolves.toBeUndefined();
    await expect(access(path.join(outDir, 'manifest.json'))).resolves.toBeUndefined();
  });

  it('unknown command exits non-zero and prints usage on stderr', async () => {
    const result = await runCli(['unknown-command']);

    expect(result.signal).toBeNull();
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain('Error: Unknown command: unknown-command');
    expect(result.stderr).toContain('Usage:');
  });
});
