import { readdir } from 'node:fs/promises';
import path from 'node:path';
import {
  asDemoType,
  asNonEmptyString,
  assertObject,
  ensureInside,
  isDirectory,
  isFile,
  readJsonFile,
  resolvePath,
  type DemoRecord,
  type DemoType,
  type Manifest,
} from './shared';

function getRequiredMetadataField(
  metadata: Record<string, unknown>,
  fieldName: 'name' | 'description' | 'type',
  directoryName: string,
): string {
  return asNonEmptyString(metadata[fieldName], `metadata.json in '${directoryName}' field '${fieldName}'`);
}

async function getBrowserSources(
  demoName: string,
  directoryName: string,
  demoDirPath: string,
): Promise<Pick<DemoRecord, 'sourcePaths' | 'browser'>> {
  const indexHtmlPath = ensureInside(demoDirPath, resolvePath(demoDirPath, 'index.html'));
  const mainJsPath = ensureInside(demoDirPath, resolvePath(demoDirPath, 'main.js'));

  const [hasIndexHtml, hasMainJs] = await Promise.all([isFile(indexHtmlPath), isFile(mainJsPath)]);

  if (!hasIndexHtml && !hasMainJs) {
    throw new Error(
      `Browser demo '${demoName}' in '${directoryName}' must include at least one entry file: index.html or main.js.`,
    );
  }

  return {
    sourcePaths: [
      ...(hasIndexHtml ? [indexHtmlPath] : []),
      ...(hasMainJs ? [mainJsPath] : []),
    ],
    browser: {
      ...(hasIndexHtml ? { indexHtmlPath } : {}),
      ...(hasMainJs ? { mainJsPath } : {}),
    },
  };
}

async function getTerminalSources(
  demoName: string,
  directoryName: string,
  demoDirPath: string,
): Promise<Pick<DemoRecord, 'sourcePaths' | 'terminal'>> {
  const transcriptPath = ensureInside(demoDirPath, resolvePath(demoDirPath, 'transcript.txt'));
  const commandPath = ensureInside(demoDirPath, resolvePath(demoDirPath, 'command.txt'));

  const [hasTranscript, hasCommand] = await Promise.all([isFile(transcriptPath), isFile(commandPath)]);

  if (!hasTranscript || !hasCommand) {
    const missing: string[] = [];

    if (!hasTranscript) {
      missing.push('transcript.txt');
    }

    if (!hasCommand) {
      missing.push('command.txt');
    }

    throw new Error(`Terminal demo '${demoName}' in '${directoryName}' is missing required file(s): ${missing.join(', ')}.`);
  }

  return {
    sourcePaths: [transcriptPath, commandPath],
    terminal: {
      transcriptPath,
      commandPath,
    },
  };
}

async function buildDemoRecord(examplesDirPath: string, directoryName: string): Promise<DemoRecord> {
  const demoDirPath = ensureInside(examplesDirPath, resolvePath(examplesDirPath, directoryName));
  const metadataPath = ensureInside(demoDirPath, resolvePath(demoDirPath, 'metadata.json'));

  if (!(await isFile(metadataPath))) {
    throw new Error(`Demo directory '${directoryName}' is missing required file metadata.json.`);
  }

  const metadata = await readJsonFile<Record<string, unknown>>(metadataPath);
  assertObject(metadata, `metadata.json in '${directoryName}'`);

  const name = getRequiredMetadataField(metadata, 'name', directoryName);
  const description = getRequiredMetadataField(metadata, 'description', directoryName);
  const type = asDemoType(getRequiredMetadataField(metadata, 'type', directoryName), `metadata.json in '${directoryName}' field 'type'`);

  const typeSpecific =
    type === 'browser'
      ? await getBrowserSources(name, directoryName, demoDirPath)
      : await getTerminalSources(name, directoryName, demoDirPath);

  return {
    name,
    type,
    description,
    directoryPath: demoDirPath,
    metadataPath,
    sourcePaths: [metadataPath, ...typeSpecific.sourcePaths],
    ...(type === 'browser' ? { browser: typeSpecific.browser } : { terminal: typeSpecific.terminal }),
  };
}

function assertUniqueDemoNames(records: DemoRecord[]): void {
  const seen = new Map<string, string>();

  for (const record of records) {
    const existingDirectory = seen.get(record.name);

    if (existingDirectory) {
      throw new Error(
        `Duplicate demo name '${record.name}' found in '${existingDirectory}' and '${path.basename(record.directoryPath)}'. ` +
          'Demo names must be unique.',
      );
    }

    seen.set(record.name, path.basename(record.directoryPath));
  }
}

export async function discoverExamples(examplesDir: string): Promise<Manifest> {
  const normalizedExamplesDir = path.resolve(asNonEmptyString(examplesDir, 'examplesDir'));

  if (!(await isDirectory(normalizedExamplesDir))) {
    throw new Error(`examplesDir must exist and be a directory: ${normalizedExamplesDir}`);
  }

  const entries = await readdir(normalizedExamplesDir, { withFileTypes: true });
  const directoryNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const demos: DemoRecord[] = [];

  for (const directoryName of directoryNames) {
    demos.push(await buildDemoRecord(normalizedExamplesDir, directoryName));
  }

  assertUniqueDemoNames(demos);

  return {
    examplesDir: normalizedExamplesDir,
    generatedAt: new Date().toISOString(),
    demos,
  };
}

export type { DemoRecord, DemoType, Manifest };
