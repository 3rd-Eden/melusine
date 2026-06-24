/**
 * Parse Markdown containing optional YAML frontmatter and the first Mermaid
 * flowchart fence into the journey IR.
 *
 * Author mistakes are reported as diagnostics. This function only throws for
 * ordinary JavaScript programmer errors outside the supported input contract.
 *
 * @param {string} text Markdown journey text.
 * @returns {ParseResult}
 */
export function parse(text: string): ParseResult;
export type ParsedTerm = {
    id: string;
    node?: Node;
};
export type ParsedEdge = {
    from: ParsedTerm;
    to: ParsedTerm;
    label?: string;
};
export type Binding = import("./types.js").Binding;
export type Diagnostic = import("./types.js").Diagnostic;
export type Edge = import("./types.js").Edge;
export type JourneyGraph = import("./types.js").JourneyGraph;
export type Node = import("./types.js").Node;
export type NodeKind = import("./types.js").NodeKind;
export type ParseResult = import("./types.js").ParseResult;
