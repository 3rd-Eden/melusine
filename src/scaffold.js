// @ts-check

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/**
 * @typedef {object} InitOptions
 * @property {boolean} [force] Overwrite starter files when they already exist.
 */

/**
 * Create a project-local Melusine starter.
 *
 * @param {string} cwd Target project directory.
 * @param {InitOptions} [options] Init options.
 * @returns {Promise<string[]>} Files written or updated.
 */
export async function initProject(cwd, options = {}) {
  const catalogPath = join(cwd, 'melusine.catalog.js');
  const journeyPath = join(cwd, 'journeys', 'example.journey.md');
  const packagePath = join(cwd, 'package.json');
  const packageJson = await readPackageJson(packagePath);
  const force = options.force === true;
  /** @type {string[]} */
  const written = [];

  if (!force) {
    await assertMissing(catalogPath);
    await assertMissing(journeyPath);
  }

  await writeNewFile(catalogPath, STARTER_CATALOG);
  written.push(catalogPath);
  await writeNewFile(journeyPath, STARTER_JOURNEY);
  written.push(journeyPath);

  if (packageJson) {
    /** @type {Record<string, string>} */
    const scripts = typeof packageJson.scripts === 'object'
      && packageJson.scripts !== null
      && !Array.isArray(packageJson.scripts)
      ? /** @type {Record<string, string>} */ (packageJson.scripts)
      : {};
    scripts['melusine:validate'] = 'melusine validate journeys/example.journey.md --catalog melusine.catalog.js';
    scripts['melusine:test'] = 'melusine test journeys/example.journey.md --catalog melusine.catalog.js';
    packageJson.scripts = scripts;
    await writeFile(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');
    written.push(packagePath);
  }

  return written;
}

/**
 * @param {string} path
 * @returns {Promise<Record<string, unknown> | undefined>}
 */
async function readPackageJson(path) {
  try {
    const pkg = JSON.parse(await readFile(path, 'utf8'));
    if (typeof pkg !== 'object' || pkg === null || Array.isArray(pkg)) {
      throw new Error('package.json must contain an object');
    }
    return pkg;
  } catch (error) {
    if (error && typeof error === 'object' && Reflect.get(error, 'code') === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
}

/**
 * @param {string} path
 */
async function assertMissing(path) {
  try {
    await readFile(path, 'utf8');
    throw new Error(`refusing to overwrite existing file: ${path}`);
  } catch (error) {
    if (!(error && typeof error === 'object' && Reflect.get(error, 'code') === 'ENOENT')) {
      throw error;
    }
  }
}

/**
 * @param {string} path
 * @param {string} text
 */
async function writeNewFile(path, text) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, 'utf8');
}

const STARTER_CATALOG = `// @ts-check

import { scorer, task } from 'melusine';

export default {
  createSubject: task(({ args }) => {
    return { name: args[0], completed: false };
  }, { as: 'subject', requiredArgs: 1 }),

  completeSubject: task(({ context }) => {
    const subject = context.subject;
    if (!subject || typeof subject !== 'object') {
      throw new Error('subject missing from context');
    }
    subject.completed = true;
    return subject;
  }),

  subjectCompleted: scorer(({ context }) => {
    return {
      pass: context.subject?.completed === true,
      actual: context.subject?.completed,
      expected: true,
      message: 'subject should be completed',
    };
  }),
};
`;

const STARTER_JOURNEY = `---
journey: melusine-starter
nodes:
  createSubject:
    args: ["starter"]
    as: subject
---

# Melusine starter journey

\`\`\`mermaid
graph TD
  start(["Start"]) --> createSubject
  createSubject["Create subject"] --> completeSubject
  completeSubject["Complete subject"] --> subjectCompleted
  subjectCompleted(["Subject completed"])
\`\`\`
`;
