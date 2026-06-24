#!/usr/bin/env node
/**
 * CLI entrypoint.
 *
 * @param {string[]} argv Raw process arguments.
 * @param {{ cwd?: string, stdout?: NodeJS.WritableStream, stderr?: NodeJS.WritableStream }} [io]
 * @returns {Promise<number>} Process exit code.
 */
export function main(argv?: string[], io?: {
    cwd?: string;
    stdout?: NodeJS.WritableStream;
    stderr?: NodeJS.WritableStream;
}): Promise<number>;
export type ParsedArgs = {
    positionals: string[];
    flags: {
        catalog?: string;
        exportName?: string;
        out?: string;
        force: boolean;
        json: boolean;
    };
};
export type Catalog = import("./types.js").Catalog;
export type Diagnostic = import("./types.js").Diagnostic;
export type Gap = import("./types.js").Gap;
export type RunResult = import("./types.js").RunResult;
