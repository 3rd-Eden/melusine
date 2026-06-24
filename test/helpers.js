// @ts-check

import { scorer, task } from '../src/index.js';

/**
 * @param {string} body
 * @param {string} [frontmatter]
 * @returns {string}
 */
export function journey(body, frontmatter = 'journey: test-journey') {
  return [
    '---',
    frontmatter.trim(),
    '---',
    '',
    '# Test',
    '',
    '```mermaid',
    body.trim(),
    '```',
    '',
  ].join('\n');
}

/**
 * @returns {import('../src/types.js').Catalog}
 */
export function linearCatalog() {
  return {
    start: task(() => ({ count: 0 }), { as: 'subject' }),
    step: task(({ context }) => {
      context.subject.count += 1;
      return context.subject.count;
    }),
    done: scorer(({ context }) => ({
      pass: context.subject.count === 1,
      actual: context.subject.count,
      expected: 1,
    })),
  };
}
