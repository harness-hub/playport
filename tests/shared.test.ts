import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  asDemoType,
  asNonEmptyString,
  asString,
  assertObject,
  ensureInside,
  escapeHtml,
  isDirectory,
  isFile,
  readJsonFile,
  resolvePath,
  writeJsonFile,
} from '../src/shared.ts';

describe('shared helpers', () => {
  let tempDir = '';

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'playport-shared-test-'));
  });

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('validates object and string helpers', () => {
    expect(() => assertObject({ ok: true }, 'payload')).not.toThrow();
    expect(() => assertObject(null, 'payload')).toThrow('payload must be a JSON object.');
    expect(() => assertObject([], 'payload')).toThrow('payload must be a JSON object.');

    expect(asString('value', 'name')).toBe('value');
    expect(() => asString(42, 'name')).toThrow('name must be a string.');

    expect(asNonEmptyString('  hello  ', 'label')).toBe('hello');
    expect(() => asNonEmptyString('   ', 'label')).toThrow('label must be a non-empty string.');

    expect(asDemoType('browser', 'type')).toBe('browser');
    expect(asDemoType('terminal', 'type')).toBe('terminal');
    expect(() => asDemoType('desktop', 'type')).toThrow('type must be either "browser" or "terminal".');
  });

  it('resolves paths and blocks directory escape paths', () => {
    const baseDir = path.join(tempDir, 'base');
    const relativePath = './nested/file.txt';
    const resolvedPath = resolvePath(baseDir, relativePath);
    expect(resolvedPath).toBe(path.resolve(baseDir, relativePath));
    expect(ensureInside(baseDir, baseDir)).toBe(path.resolve(baseDir));

    const insidePath = path.join(baseDir, 'nested', 'file.txt');
    expect(ensureInside(baseDir, insidePath)).toBe(path.resolve(insidePath));

    const escapedPath = path.join(tempDir, 'outside.txt');
    expect(() => ensureInside(baseDir, escapedPath)).toThrow(
      `Path escapes base directory: ${path.resolve(escapedPath)} is outside ${path.resolve(baseDir)}.`
    );
  });

  it('reads and writes JSON files and surfaces invalid JSON errors', async () => {
    const validPath = path.join(tempDir, 'nested', 'manifest.json');
    const payload = { name: 'demo', count: 2, tags: ['a', 'b'] };

    await writeJsonFile(validPath, payload);
    const writtenContent = await readFile(validPath, 'utf8');
    expect(writtenContent).toContain('"name": "demo"');
    expect(writtenContent.endsWith('\n')).toBe(true);
    await expect(readJsonFile<typeof payload>(validPath)).resolves.toEqual(payload);

    const invalidPath = path.join(tempDir, 'invalid.json');
    await writeFile(invalidPath, '{"broken": ', 'utf8');
    await expect(readJsonFile(invalidPath)).rejects.toThrow(`Invalid JSON in ${invalidPath}:`);
  });

  it('detects files and directories for existing and missing paths', async () => {
    const dirPath = path.join(tempDir, 'demo-dir');
    const filePath = path.join(dirPath, 'demo.txt');
    const missingPath = path.join(tempDir, 'missing.txt');

    await mkdir(dirPath, { recursive: true });
    await writeFile(filePath, 'content', 'utf8');

    await expect(isFile(filePath)).resolves.toBe(true);
    await expect(isFile(dirPath)).resolves.toBe(false);
    await expect(isFile(missingPath)).resolves.toBe(false);

    await expect(isDirectory(dirPath)).resolves.toBe(true);
    await expect(isDirectory(filePath)).resolves.toBe(false);
    await expect(isDirectory(path.join(tempDir, 'missing-dir'))).resolves.toBe(false);
  });

  it('escapes HTML characters', () => {
    expect(escapeHtml(`A&B <tag> "double" 'single'`)).toBe('A&amp;B &lt;tag&gt; &quot;double&quot; &#39;single&#39;');
  });
});
