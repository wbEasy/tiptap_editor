// HTT, the template language of WBCE layouts: highlight.js XML plus {if …} tags,
// [PLACEHOLDER|filter] variables and {# comments #}, also inside attribute values.
import xml from 'highlight.js/lib/languages/xml'

export function httGrammar(hljs) {
  let grammar = xml(hljs);
  let doubleOrSingle = { className: "string", begin: /"[^"]*"|'[^']*'/ };
  let placeholder = { className: "variable", begin: /[A-Z_][A-Z0-9_.]*/ };
  let comment = { className: "comment", begin: /\{#/, end: /#\}/, relevance: 10 };
  let tag = {
    className: "template-tag",
    begin: /\{\/?(?:if|ifnot|foreach|switch|else|elseif|case|default|partial|include)\b/,
    end: /\}/,
    relevance: 10,
  };
  let variable = {
    className: "template-variable",
    begin: /\[(?=[A-Z_][A-Z0-9_.]*(?:\||\]))/,
    end: /\]/,
    relevance: 10,
    contains: [
      { className: "operator", begin: /\|/ },
      { className: "built_in", begin: /(?<=\|)[a-z][a-z0-9_-]*/ },
      { className: "string", begin: /"[^"]*"/ },
      placeholder,
    ],
  };
  let httModes = [comment, tag, variable];
  let seen = new Set();
  let extend = (mode) => {
    if (!mode || typeof mode != "object" || seen.has(mode)) return;
    seen.add(mode);
    (mode.variants || []).forEach(extend);
    (mode.contains || []).forEach(extend);
    if (mode.starts) {
      extend(mode.starts);
    }
    if (mode.className === "string" || mode.className === "tag" || mode.endsWithParent) {
      mode.contains = httModes.concat(mode.contains || []);
      if (mode.variants) {
        mode.variants.forEach((variant) => {
          variant.contains = httModes.concat(variant.contains || []);
        });
      }
    }
  };
  extend(grammar);
  grammar.name = "HTT";
  grammar.aliases = [];
  grammar.contains = httModes.concat(grammar.contains || []);
  return grammar;
}
