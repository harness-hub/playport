import path from 'node:path';
import { buildPlayground } from './buildPlayground.ts';
import { discoverExamples } from './discoverExamples.ts';

type CliBuildArgs = {
  examplesDir: string;
  outDir: string;
};

function printUsage(stream: NodeJS.WriteStream = process.stdout): void {
  stream.write(
    [
      'Playport CLI',
      '',
      'Usage:',
      '  playport discover <examplesDir>',
      '  playport build <examplesDir> [--out-dir <dir>]',
      '  playport hello',
      '',
      'Commands:',
      '  discover   Scan examples and print a readable inventory.',
      '  build      Generate dist/index.html + dist/manifest.json (or custom --out-dir).',
      '  hello      Print a short Playport greeting.',
      '',
      'Flags:',
      '  -h, --help Show this help.',
      '',
    ].join('\n')
  );
}

function isHelpFlag(value: string | undefined): value is '-h' | '--help' {
  return value === '-h' || value === '--help';
}

function parseDiscoverArgs(args: string[]): string {
  if (args.length === 0) {
    throw new Error('Missing <examplesDir> for discover.');
  }
  if (args.length > 1) {
    throw new Error(`Unexpected arguments for discover: ${args.slice(1).join(' ')}`);
  }
  if (args[0].startsWith('-')) {
    throw new Error(`Invalid <examplesDir>: ${args[0]}`);
  }
  return args[0];
}

function parseBuildArgs(args: string[]): CliBuildArgs {
  if (args.length === 0) {
    throw new Error('Missing <examplesDir> for build.');
  }
  if (args[0].startsWith('-')) {
    throw new Error(`Invalid <examplesDir>: ${args[0]}`);
  }

  const examplesDir = args[0];
  let outDir = 'dist';
  let index = 1;

  while (index < args.length) {
    const token = args[index];

    if (token === '--out-dir') {
      const nextToken = args[index + 1];
      if (!nextToken || nextToken.startsWith('-')) {
        throw new Error('Expected a value after --out-dir.');
      }
      outDir = nextToken;
      index += 2;
      continue;
    }

    if (token.startsWith('--out-dir=')) {
      const value = token.slice('--out-dir='.length);
      if (!value) {
        throw new Error('Expected a value after --out-dir=');
      }
      outDir = value;
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument for build: ${token}`);
  }

  return { examplesDir, outDir: path.resolve(outDir) };
}

async function runDiscover(examplesDir: string): Promise<void> {
  const manifest = await discoverExamples(examplesDir);

  console.log(`Discovered ${manifest.demos.length} demo(s) in ${manifest.examplesDir}`);
  for (const demo of manifest.demos) {
    console.log(`- [${demo.type}] ${demo.name}: ${demo.description}`);
  }

  if (manifest.demos.length === 0) {
    console.log('No demos found.');
  }
}

async function runBuild(args: CliBuildArgs): Promise<void> {
  const manifest = await discoverExamples(args.examplesDir);
  const result = await buildPlayground(manifest, args.outDir);

  console.log(`Built playground for ${manifest.demos.length} demo(s).`);
  console.log(`- index.html: ${result.indexPath}`);
  console.log(`- manifest.json: ${result.manifestPath}`);
}

function printHello(): void {
  console.log('=== Playport ===');
  console.log('Use "playport --help" to see discover/build commands.');
}

function formatError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error);
}

async function runCli(argv: string[]): Promise<number> {
  if (argv.length === 0 || isHelpFlag(argv[0])) {
    printUsage();
    return 0;
  }

  const [command, ...args] = argv;

  if (isHelpFlag(args[0]) && args.length === 1) {
    printUsage();
    return 0;
  }

  try {
    switch (command) {
      case 'discover':
        await runDiscover(parseDiscoverArgs(args));
        return 0;
      case 'build':
        await runBuild(parseBuildArgs(args));
        return 0;
      case 'hello':
        printHello();
        return 0;
      default:
        throw new Error(`Unknown command: ${command}`);
    }
  } catch (error) {
    console.error(`Error: ${formatError(error)}`);
    console.error('');
    printUsage(process.stderr);
    return 1;
  }
}

void runCli(process.argv.slice(2)).then((exitCode) => {
  process.exitCode = exitCode;
});
