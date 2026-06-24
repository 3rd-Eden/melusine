#!/usr/bin/env node
// @ts-check

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { formatRunFailure, generateTest, parse, runText, validateCatalog } from './index.js';
import { initProject } from './scaffold.js';

/**
 * @typedef {import('./types.js').Catalog} Catalog
 * @typedef {import('./types.js').Diagnostic} Diagnostic
 * @typedef {import('./types.js').Gap} Gap
 * @typedef {import('./types.js').RunResult} RunResult
 */

const HELP = `melusine - test Mermaid journey charts with reusable catalogs

Usage:
  melusine validate <journey.md> [--catalog <catalog.js>] [--export <name>] [--json]
  melusine test <journey.md> --catalog <catalog.js> [--export <name>] [--json]
  melusine compile <journey.md> --catalog <catalog.js> [--export <name>] --out <file>
  melusine init [--force]

Commands:
  validate  Parse and validate a chart. With --catalog, also validate catalog references.
  test      Execute a journey directly with a catalog.
  compile   Write a node:test wrapper that calls the same direct runner.
  init      Create a project-local starter catalog, journey, and package scripts.

Options:
  -c, --catalog <file>      ESM module exporting a catalog.
      --export <name>       Named catalog export to load.
  -o, --out <file>          Output file for compile.
      --force               Overwrite starter files during init.
      --json                Print machine-readable output.
  -h, --help                Show this help.

Catalog loading:
  The CLI uses --export when provided. Otherwise it loads default, then catalog.

Examples:
  melusine init
  melusine validate journeys/example.journey.md --catalog melusine.catalog.js
  melusine test journeys/example.journey.md --catalog melusine.catalog.js
  melusine compile journeys/example.journey.md --catalog melusine.catalog.js --out journeys/example.test.mjs
`;

/**
 * CLI entrypoint.
 *
 * @param {string[]} argv Raw process arguments.
 * @param {{ cwd?: string, stdout?: NodeJS.WritableStream, stderr?: NodeJS.WritableStream }} [io]
 * @returns {Promise<number>} Process exit code.
 */
export async function main(argv = process.argv.slice(2), io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;

  try {
    if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
      stdout.write(HELP);
      return 0;
    }

    const command = argv[0];
    const args = argv.slice(1);

    if (command === 'validate') return validateCommand(args, { cwd, stdout, stderr });
    if (command === 'test') return testCommand(args, { cwd, stdout, stderr });
    if (command === 'compile') return compileCommand(args, { cwd, stdout, stderr });
    if (command === 'init') return initCommand(args, { cwd, stdout });

    stderr.write(`unknown command '${command}'\n\n${HELP}`);
    return 1;
  } catch (error) {
    stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

/**
 * @param {string[]} argv
 * @param {{ cwd: string, stdout: NodeJS.WritableStream, stderr: NodeJS.WritableStream }} io
 * @returns {Promise<number>}
 */
async function validateCommand(argv, io) {
  const parsedArgs = parseArgs(argv);
  const journeyPath = parsedArgs.positionals[0];
  if (!journeyPath) throw new Error('validate requires <journey.md>');

  const absoluteJourneyPath = resolve(io.cwd, journeyPath);
  const text = await readFile(absoluteJourneyPath, 'utf8');
  const parsed = parse(text);
  let diagnostics = parsed.diagnostics;

  if (!hasErrors(diagnostics) && parsedArgs.flags.catalog) {
    const catalog = await loadCatalog(resolve(io.cwd, parsedArgs.flags.catalog), parsedArgs.flags.exportName);
    diagnostics = diagnostics.concat(validateCatalog(parsed.graph, parsed.bindings, catalog));
  }

  if (parsedArgs.flags.json) {
    io.stdout.write(`${JSON.stringify({
      ok: !hasErrors(diagnostics),
      diagnostics,
      nodeCount: parsed.graph.nodes.size,
      edgeCount: parsed.graph.edges.length,
      start: parsed.graph.start,
    }, null, 2)}\n`);
  } else {
    reportDiagnostics(diagnostics, io.stderr);
    if (!hasErrors(diagnostics)) io.stderr.write(`valid: ${journeyPath}\n`);
  }

  return hasErrors(diagnostics) ? 1 : 0;
}

/**
 * @param {string[]} argv
 * @param {{ cwd: string, stdout: NodeJS.WritableStream, stderr: NodeJS.WritableStream }} io
 * @returns {Promise<number>}
 */
async function testCommand(argv, io) {
  const parsedArgs = parseArgs(argv);
  const journeyPath = parsedArgs.positionals[0];
  if (!journeyPath) throw new Error('test requires <journey.md>');
  if (!parsedArgs.flags.catalog) throw new Error('test requires --catalog <catalog.js>');

  const text = await readFile(resolve(io.cwd, journeyPath), 'utf8');
  const catalog = await loadCatalog(resolve(io.cwd, parsedArgs.flags.catalog), parsedArgs.flags.exportName);
  const result = await runText(text, catalog);

  if (parsedArgs.flags.json) {
    io.stdout.write(`${JSON.stringify(toJsonRunResult(result), null, 2)}\n`);
  } else if (result.ok) {
    io.stderr.write(`passed: ${journeyPath}\n`);
  } else {
    reportRunResult(result, io.stderr);
  }

  return result.ok ? 0 : 1;
}

/**
 * @param {string[]} argv
 * @param {{ cwd: string, stdout: NodeJS.WritableStream, stderr: NodeJS.WritableStream }} io
 * @returns {Promise<number>}
 */
async function compileCommand(argv, io) {
  const parsedArgs = parseArgs(argv);
  const journeyPath = parsedArgs.positionals[0];
  if (!journeyPath) throw new Error('compile requires <journey.md>');
  if (!parsedArgs.flags.catalog) throw new Error('compile requires --catalog <catalog.js>');
  if (!parsedArgs.flags.out) throw new Error('compile requires --out <file>');

  const absoluteJourneyPath = resolve(io.cwd, journeyPath);
  const absoluteCatalogPath = resolve(io.cwd, parsedArgs.flags.catalog);
  const absoluteOutPath = resolve(io.cwd, parsedArgs.flags.out);
  const text = await readFile(absoluteJourneyPath, 'utf8');
  const parsed = parse(text);

  let diagnostics = parsed.diagnostics;
  if (!hasErrors(diagnostics)) {
    const catalog = await loadCatalog(absoluteCatalogPath, parsedArgs.flags.exportName);
    diagnostics = diagnostics.concat(validateCatalog(parsed.graph, parsed.bindings, catalog));
  }
  reportDiagnostics(diagnostics, io.stderr);
  if (hasErrors(diagnostics)) return 1;

  const testName = typeof parsed.meta.journey === 'string' ? `journey: ${parsed.meta.journey}` : undefined;
  const code = generateTest({
    journeyPath: absoluteJourneyPath,
    catalogPath: absoluteCatalogPath,
    outPath: absoluteOutPath,
    exportName: parsedArgs.flags.exportName,
    testName,
  });

  await mkdir(dirname(absoluteOutPath), { recursive: true });
  await writeFile(absoluteOutPath, code, 'utf8');
  io.stderr.write(`compiled: ${absoluteOutPath}\n`);
  return 0;
}

/**
 * @param {string[]} argv
 * @param {{ cwd: string, stdout: NodeJS.WritableStream }} io
 * @returns {Promise<number>}
 */
async function initCommand(argv, io) {
  const parsedArgs = parseArgs(argv);
  const written = await initProject(io.cwd, { force: parsedArgs.flags.force });
  for (const path of written) {
    io.stdout.write(`created: ${path}\n`);
  }
  return 0;
}

/**
 * @typedef {object} ParsedArgs
 * @property {string[]} positionals
 * @property {{ catalog?: string, exportName?: string, out?: string, force: boolean, json: boolean }} flags
 */

/**
 * @param {string[]} argv
 * @returns {ParsedArgs}
 */
function parseArgs(argv) {
  /** @type {string[]} */
  const positionals = [];
  /** @type {ParsedArgs['flags']} */
  const flags = { force: false, json: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-c' || arg === '--catalog') {
      flags.catalog = requireValue(argv, i, arg);
      i += 1;
    } else if (arg === '-o' || arg === '--out') {
      flags.out = requireValue(argv, i, arg);
      i += 1;
    } else if (arg === '--export' || arg === '--catalog-export') {
      flags.exportName = requireValue(argv, i, arg);
      i += 1;
    } else if (arg === '--json') {
      flags.json = true;
    } else if (arg === '--force') {
      flags.force = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option '${arg}'`);
    } else {
      positionals.push(arg);
    }
  }

  return { positionals, flags };
}

/**
 * @param {string[]} argv
 * @param {number} index
 * @param {string} flag
 * @returns {string}
 */
function requireValue(argv, index, flag) {
  const value = argv[index + 1];
  if (!value || value.startsWith('-')) throw new Error(`${flag} requires a value`);
  return value;
}

/**
 * @param {string} catalogPath
 * @param {string | undefined} exportName
 * @returns {Promise<Catalog>}
 */
async function loadCatalog(catalogPath, exportName) {
  const module = await import(pathToFileURL(catalogPath).href);
  const candidate = exportName ? module[exportName] : (module.default ?? module.catalog);

  if (!candidate) {
    const suffix = exportName ? `export '${exportName}'` : 'a default export or named export `catalog`';
    throw new Error(`catalog module must provide ${suffix}`);
  }

  return candidate;
}

/**
 * @param {Diagnostic[]} diagnostics
 * @param {NodeJS.WritableStream} stream
 */
function reportDiagnostics(diagnostics, stream) {
  for (const diagnostic of diagnostics) {
    const node = diagnostic.node ? ` [${diagnostic.node}]` : '';
    stream.write(`${diagnostic.severity} ${diagnostic.code}${node}: ${diagnostic.message}\n`);
  }
}

/**
 * @param {RunResult} result
 * @param {NodeJS.WritableStream} stream
 */
function reportRunResult(result, stream) {
  reportDiagnostics(result.diagnostics, stream);
  for (const gap of result.gaps) {
    stream.write(`gap ${gap.kind} [${gap.nodeId}]: ${gap.reason}\n`);
  }
  for (const error of result.errors) {
    stream.write(`error [${error.nodeId}]: ${error.message}\n`);
  }
  for (const score of result.scores) {
    if (score.role === 'outcome' && !score.result.pass) {
      stream.write(`failed scorer [${score.node.id}]: ${score.result.message ?? 'score did not pass'}\n`);
    }
  }
}

/**
 * @param {Diagnostic[]} diagnostics
 * @returns {boolean}
 */
function hasErrors(diagnostics) {
  return diagnostics.some((diagnostic) => diagnostic.severity === 'error');
}

/**
 * @param {RunResult} result
 * @returns {object}
 */
function toJsonRunResult(result) {
  return {
    ok: result.ok,
    diagnostics: result.diagnostics,
    gaps: result.gaps,
    errors: result.errors,
    scores: result.scores.map((score) => ({
      nodeId: score.node.id,
      entryKey: score.entryKey,
      role: score.role,
      branch: score.branch,
      result: score.result,
    })),
    failure: result.ok ? undefined : formatRunFailure(result),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main();
}
