/* code-tokens.js — names and operators in JavaScript, PHP and Twig code blocks
 * highlight.js leaves plain names, properties and operators unmarked, so they stay
 * in the text colour where CodeMirror colours them. This marks them afterwards, the
 * same way in the editor (its lowlight output) and on the published page (the DOM):
 *   hljs-tt-var    a name           hljs-operator  = + -> && …
 *   hljs-tt-prop   a JS property    hljs-regexp    a regex literal the grammar missed
 *   hljs-tt-brace  {{ and }} in Twig
 * and names the grammar takes for something else: a method call (hljs-tt-prop), a PHP
 * class name in use (hljs-tt-var), a JS template string (hljs-tt-template).
 * The colours are in code-colorize.css.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */
(function () {
  'use strict';

  var LANGS = { js: 'js', javascript: 'js', php: 'php', twig: 'twig' };

  // Inside these, text is still code. Inside every other token (string, comment,
  // keyword, …) it is left alone.
  var OPEN = { 'hljs-class': 1, 'hljs-function': 1, 'hljs-params': 1, 'hljs-subst': 1, 'hljs-template-variable': 1 };

  var PARTS = /([\p{L}_$][\p{L}\p{N}_$]*)|(\p{N}[\p{L}\p{N}_.]*)|(\{\{-?|-?\}\})|([=+\-*\/%<>!&|^~?]+)/gu;
  var REGEX = /\/(?![\/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^\/\\\n\[])+\/[a-z]*/y;

  var TWIG_WORDS = /^(?:and|or|not|in|is|as|if|else|with|defined|empty|matches|starts|ends)$/;
  var TWIG_ATOMS = /^(?:true|false|null|none)$/;

  // The stretches of a source that are code at all: everything, except that PHP and
  // Twig may sit inside HTML.
  function codeRanges(source, lang) {
    var find = lang === 'twig' ? /\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g
             : lang === 'php' && source.indexOf('<?') !== -1 ? /<\?[\s\S]*?(?:\?>|$)/g
             : null;
    if (!find) return [[0, source.length]];
    var ranges = [], m;
    while ((m = find.exec(source)) && m[0]) ranges.push([m.index, m.index + m[0].length]);
    return ranges;
  }

  function before(source, at) {          // last non-blank characters before a position
    return source.slice(Math.max(0, at - 40), at).replace(/\s+$/, '');
  }

  function classify(source, at, match, lang) {
    var text = match[0];
    if (match[2]) return 'hljs-number';              // the editor's grammar skips numbers in ${…}
    if (match[3]) return lang === 'twig' ? 'hljs-tt-brace' : null;
    if (match[4]) return 'hljs-operator';
    if (lang === 'twig') {
      return TWIG_WORDS.test(text) ? 'hljs-keyword' : TWIG_ATOMS.test(text) ? 'hljs-literal' : 'hljs-tt-var';
    }
    if (lang === 'js') {
      var prev = before(source, at);
      if (/(^|[^.])\.$/.test(prev)) return 'hljs-tt-prop';                        // a.name, a?.name
      if (/[{,]$/.test(prev) && /^\s*:(?!:)/.test(source.slice(at + text.length))) return 'hljs-tt-prop';   // { name: … }
    }
    return 'hljs-tt-var';
  }

  // A token the grammar classed differently from CodeMirror: its new classes, or null.
  function reclass(classes, source, at, length, lang) {
    if (lang === 'js') {
      // the page's grammar classes console, document, … like "this"
      if (classes.indexOf('language_') !== -1 && !/^(?:this|super)$/.test(source.substr(at, length))) return ['hljs-tt-var'];
      if (classes.indexOf('hljs-string') !== -1 && source.charAt(at) === '`') return classes.concat('hljs-tt-template');
      if (classes.indexOf('hljs-title') !== -1 && /(^|[^.])\.$/.test(before(source, at))) return ['hljs-tt-prop'];
    }
    if (lang === 'php' && classes.indexOf('hljs-title') !== -1
        && (/^\s*::/.test(source.slice(at + length)) || /(\bextends|\bimplements|\)\s*:)$/.test(before(source, at)))) {
      return ['hljs-tt-var'];
    }
    return null;
  }

  function textLength(node) {
    return node.type === 'text' ? node.value.length
         : (node.children || []).reduce(function (sum, child) { return sum + textLength(child); }, 0);
  }

  /** [[class|null, text], …] for source[start..end]; null when nothing is to be marked. */
  function split(source, start, end, lang, ranges) {
    var out = [], done = start, found = false, i, from, to, m, cls, at, length;
    function add(a, b, name) {
      if (a > done) out.push([null, source.slice(done, a)]);
      out.push([name, source.slice(a, b)]);
      done = b;
      found = true;
    }
    for (i = 0; i < ranges.length; i++) {
      from = Math.max(start, ranges[i][0]);
      to   = Math.min(end, ranges[i][1]);
      if (from >= to) continue;
      PARTS.lastIndex = from;
      while ((m = PARTS.exec(source)) && m.index < to) {
        at = m.index;
        length = m[0].length;
        cls = null;
        // a slash where a value is expected starts a regex, not a division
        if (lang === 'js' && m[0].charAt(0) === '/' && /(^|[=(,:\[!&|?{};+\-*%<>~^]|\breturn)$/.test(before(source, at))) {
          REGEX.lastIndex = at;
          var re = REGEX.exec(source);
          if (re) { length = re[0].length; cls = 'hljs-regexp'; PARTS.lastIndex = at + length; }
        }
        if (!cls) cls = classify(source, at, m, lang);
        if (cls && at >= done) add(at, Math.min(at + length, end), cls);
      }
    }
    if (!found) return null;
    if (done < end) out.push([null, source.slice(done, end)]);
    return out;
  }

  /** The editor: lowlight's result tree for `source`. */
  function tree(root, language, source) {
    var lang = LANGS[language];
    if (!lang || !root || !root.children) return root;
    var ranges = codeRanges(source, lang), offset = 0;
    (function walk(node, open) {
      var children = [];
      node.children.forEach(function (child) {
        if (child.type === 'text') {
          var parts = open ? split(source, offset, offset + child.value.length, lang, ranges) : null;
          offset += child.value.length;
          if (!parts) { children.push(child); return; }
          parts.forEach(function (p) {
            var text = { type: 'text', value: p[1] };
            children.push(p[0] ? { type: 'element', tagName: 'span', properties: { className: [p[0]] }, children: [text] } : text);
          });
          return;
        }
        if (child.children) {
          var own = ((child.properties && child.properties.className) || []).filter(function (c) { return c.indexOf('hljs-') === 0; });
          var other = reclass(own, source, offset, textLength(child), lang);
          if (other) child.properties.className = other;
          walk(child, own.length ? !!OPEN[own[0]] : open);
        }
        children.push(child);
      });
      node.children = children;
    }(root, true));
    return root;
  }

  /** The published page: a <code> element highlight.js is done with. */
  function element(code) {
    var saved = Array.from(code.classList).find(function (c) { return c.indexOf('language-') === 0; });
    var lang = saved && LANGS[saved.slice(9)];
    if (!lang || code.dataset.ttTokens) return;
    code.dataset.ttTokens = '1';

    var walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT), nodes = [], node;
    var source = '', starts = new Map();
    while ((node = walker.nextNode())) {
      nodes.push(node);
      starts.set(node, source.length);
      source += node.data;
    }
    var ranges = codeRanges(source, lang), offset = 0;

    code.querySelectorAll('[class*="hljs-"]').forEach(function (el) {
      var first = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
      if (!first) return;
      var other = reclass(Array.from(el.classList), source, starts.get(first), el.textContent.length, lang);
      if (other) el.className = other.join(' ');
    });

    nodes.forEach(function (n) {
      var start = offset, open = true;
      offset += n.data.length;
      for (var el = n.parentElement; el && el !== code; el = el.parentElement) {
        var own = Array.from(el.classList).find(function (c) { return c.indexOf('hljs-') === 0; });
        if (own) { open = !!OPEN[own]; break; }
      }
      var parts = open ? split(source, start, offset, lang, ranges) : null;
      if (!parts) return;
      var fragment = document.createDocumentFragment();
      parts.forEach(function (p) {
        if (!p[0]) { fragment.appendChild(document.createTextNode(p[1])); return; }
        var span = document.createElement('span');
        span.className = p[0];
        span.textContent = p[1];
        fragment.appendChild(span);
      });
      n.parentNode.replaceChild(fragment, n);
    });
  }

  window.WbceCodeTokens = { tree: tree, element: element };

  // in the editor: mark what lowlight returns
  var lowlight = window.WbceTiptap && window.WbceTiptap.api && window.WbceTiptap.api.lowlight;
  if (lowlight) {
    var highlight = lowlight.highlight;
    lowlight.highlight = function (language, source) {
      return tree(highlight.apply(lowlight, arguments), language, source);
    };
  }
}());
