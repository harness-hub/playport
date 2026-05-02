import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export type DemoType = 'browser' | 'terminal';

export interface DemoRecord {
  name: string;
  type: DemoType;
  description: string;
  directoryPath: string;
  metadataPath: string;
  sourcePaths: string[];
  browser?: {
    indexHtmlPath?: string;
    mainJsPath?: string;
  };
  terminal?: {
    transcriptPath: string;
    commandPath: string;
  };
}

export interface Manifest {
  examplesDir: string;
  generatedAt: string;
  demos: DemoRecord[];
}

export function assertObject(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
}

export function asString(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new Error(`${label} must be a string.`);
  }

  return value;
}

export function asNonEmptyString(value: unknown, label: string): string {
  const normalized = asString(value, label).trim();

  if (!normalized) {
    throw new Error(`${label} must be a non-empty string.`);
  }

  return normalized;
}

export function asDemoType(value: unknown, label: string): DemoType {
  if (value === 'browser' || value === 'terminal') {
    return value;
  }

  throw new Error(`${label} must be either "browser" or "terminal".`);
}

export function resolvePath(baseDir: string, relativePath: string): string {
  return path.resolve(asNonEmptyString(baseDir, 'baseDir'), asNonEmptyString(relativePath, 'relativePath'));
}

export function ensureInside(baseDir: string, targetPath: string): string {
  const normalizedBaseDir = path.resolve(asNonEmptyString(baseDir, 'baseDir'));
  const normalizedTargetPath = path.resolve(asNonEmptyString(targetPath, 'targetPath'));
  const relative = path.relative(normalizedBaseDir, normalizedTargetPath);

  if (relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    return normalizedTargetPath;
  }

  throw new Error(`Path escapes base directory: ${normalizedTargetPath} is outside ${normalizedBaseDir}.`);
}

export async function ensureDir(dirPath: string): Promise<void> {
  await mkdir(asNonEmptyString(dirPath, 'dirPath'), { recursive: true });
}

function isMissingPathError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'ENOENT'
  );
}

export async function isFile(filePath: string): Promise<boolean> {
  try {
    const fileStat = await stat(asNonEmptyString(filePath, 'filePath'));
    return fileStat.isFile();
  } catch (error) {
    if (isMissingPathError(error)) {
      return false;
    }

    throw error;
  }
}

export async function isDirectory(dirPath: string): Promise<boolean> {
  try {
    const directoryStat = await stat(asNonEmptyString(dirPath, 'dirPath'));
    return directoryStat.isDirectory();
  } catch (error) {
    if (isMissingPathError(error)) {
      return false;
    }

    throw error;
  }
}

export async function readJsonFile<T>(filePath: string): Promise<T> {
  const normalizedPath = asNonEmptyString(filePath, 'filePath');
  const fileContent = await readFile(normalizedPath, 'utf8');

  try {
    return JSON.parse(fileContent) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown JSON parse error';
    throw new Error(`Invalid JSON in ${normalizedPath}: ${message}`);
  }
}

export async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  const normalizedPath = asNonEmptyString(filePath, 'filePath');
  await ensureDir(path.dirname(normalizedPath));
  await writeFile(normalizedPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return asString(value, 'value').replace(/[&<>"']/g, (character) => HTML_ESCAPE_MAP[character]);
}
