// A compact JavaScript grammar for highlight.js.
export function javascriptGrammar(hljs) {
  let K = {
  keyword: "as async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield",
  literal: "true false null undefined NaN Infinity",
  built_in: "console window document Math JSON Array Object String Number Boolean Date RegExp Promise Map Set Error parseInt parseFloat setTimeout setInterval fetch require module exports",
};
  return {
  name: "JavaScript",
  aliases: ["javascript", "mjs"],
  keywords: K,
  contains: [
    hljs.C_LINE_COMMENT_MODE,
    hljs.C_BLOCK_COMMENT_MODE,
    hljs.APOS_STRING_MODE,
    hljs.QUOTE_STRING_MODE,
    {
      className: "string",
      begin: "`",
      end: "`",
      contains: [hljs.BACKSLASH_ESCAPE, { className: "subst", begin: "\\$\\{", end: "\\}", keywords: K }],
    },
    hljs.C_NUMBER_MODE,
    { className: "title", begin: /[A-Za-z_$][\w$]*(?=\()/, relevance: 0 },
    { className: "title", begin: /(?<=\bclass\s+)[A-Za-z_$][\w$]*/, relevance: 0 },
    { begin: "=>", relevance: 0 },
  ],
};
}
