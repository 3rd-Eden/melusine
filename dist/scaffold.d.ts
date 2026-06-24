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
export function initProject(cwd: string, options?: InitOptions): Promise<string[]>;
export type InitOptions = {
    /**
     * Overwrite starter files when they already exist.
     */
    force?: boolean | undefined;
};
