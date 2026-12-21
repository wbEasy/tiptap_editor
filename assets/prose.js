/* prose.js — code block enhancements for .wbce-prose output
 * Applies syntax highlighting and injects a language badge and copy button on
 * every <pre> block.
 *
 * highlight.js is deliberately NOT vendored here. It comes from
 * modules/MarkdownWbce/layout/vendor/hljs/, for three reasons: MarkdownWbce is
 * part of the WBCE core package and therefore always present; it already
 * self-hosts that library for its own reader; and one copy per installation
 * means one version to keep current and one file in the browser cache for every
 * page that shows code, no matter whether that code comes from a TipTap section
 * or from a rendered Markdown document. Nothing is fetched from a CDN.
 *
 * Resolution order: an already loaded window.hljs wins (nothing is fetched
 * twice), otherwise the file is loaded from MarkdownWbce. The URL is derived
 * from this script's own src, so it follows the installation wherever it lives.
 * Should MarkdownWbce be missing, code blocks simply stay uncoloured — the
 * language badge and the copy button do not depend on highlight.js.
 *
 * Inside the editor none of this applies: there, highlighting is part of
 * tiptap.bundle.js. Token colours come from prose.css, not from a highlight.js
 * theme.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */
(function () {
  'use strict';

  var HLJS_URL = (function () {
    var me = document.currentScript && document.currentScript.src;
    if (!me) return '';
    var url = me.replace(
      /\/modules\/[^\/]+\/assets\/prose\.js(?:\?.*)?$/,
      '/modules/MarkdownWbce/layout/vendor/hljs/highlight.min.js'
    );
    return url === me ? '' : url;   // unexpected layout - rather nothing than the wrong file
  }());

  var SVG_COPY  = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var SVG_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  function getLang(code) {
    var lang = '';
    code.classList.forEach(function (c) { if (c.startsWith('language-')) lang = c.slice(9); });
    return lang === 'plaintext' ? '' : lang;
  }

  function enhanceBlock(pre) {
    var code = pre.querySelector('code');
    if (!code || pre.dataset.proseEnhanced) return;
    pre.dataset.proseEnhanced = '1';

    if (pre.classList.contains('file-tree') || pre.classList.contains('page-tree')) return;

    var lang = getLang(code);

    if (lang) {
      var badge = document.createElement('span');
      badge.className = 'ev-code-lang';
      badge.textContent = lang;
      pre.appendChild(badge);
    }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ev-code-copy';
    btn.setAttribute('aria-label', 'Code kopieren');
    btn.innerHTML = SVG_COPY;

    btn.addEventListener('click', function () {
      var text = code.textContent;
      var promise = navigator.clipboard
        ? navigator.clipboard.writeText(text)
        : Promise.reject(new Error('no clipboard API'));

      promise.then(function () {
        btn.innerHTML = SVG_CHECK;
        btn.classList.add('ev-code-copied');
        setTimeout(function () {
          btn.innerHTML = SVG_COPY;
          btn.classList.remove('ev-code-copied');
        }, 2000);
      }).catch(function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:-999px;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
        btn.innerHTML = SVG_CHECK;
        btn.classList.add('ev-code-copied');
        setTimeout(function () {
          btn.innerHTML = SVG_COPY;
          btn.classList.remove('ev-code-copied');
        }, 2000);
      });
    });

    pre.appendChild(btn);
  }

  // HTT (LayoutParser templates) is not part of highlight.js. The editor bundle
  // carries its own definition; this is the same set of rules for the published
  // page: template comments, tags, variables with filters, and everything in
  // between highlighted as HTML. Registered once, only if nobody else did.
  function registerHtt(hljs) {
    if (!hljs || hljs.getLanguage('htt')) return;
    hljs.registerLanguage('htt', function () {
      return {
        name: 'HTT',
        subLanguage: 'xml',
        contains: [
          { className: 'comment', begin: /\{#/, end: /#\}/, relevance: 10 },
          {
            className: 'template-tag',
            begin: /\{\/?(?:if|ifnot|foreach|switch|else|elseif|case|default|partial|include)\b/,
            end: /\}/,
            relevance: 10
          },
          {
            className: 'template-variable',
            begin: /\[(?=[A-Z_][A-Z0-9_.]*(?:\||\]))/,
            end: /\]/,
            relevance: 10,
            contains: [
              { className: 'operator', begin: /\|/ },
              { className: 'built_in', begin: /(?<=\|)[a-z][a-z0-9_-]*/ },
              { className: 'string', begin: /"[^"]*"/ },
              { className: 'variable', begin: /[A-Z_][A-Z0-9_.]*/ }
            ]
          }
        ]
      };
    });
  }

  function applyHighlight() {
    registerHtt(window.hljs);
    document.querySelectorAll('.wbce-prose pre code[class*="language-"]').forEach(function (el) {
      if (!el.dataset.highlighted) {
        window.hljs.highlightElement(el);
      }
    });
  }

  function init() {
    var blocks = document.querySelectorAll('.wbce-prose pre');
    if (!blocks.length) return;

    var needsHljs = !!document.querySelector('.wbce-prose pre code[class*="language-"]:not([class*="language-plaintext"])');

    if (needsHljs) {
      if (window.hljs) {
        applyHighlight();
        blocks.forEach(enhanceBlock);
      } else if (!HLJS_URL) {
        // Could not work out where MarkdownWbce would be — badge and copy
        // button still work, only the colours are missing.
        blocks.forEach(enhanceBlock);
      } else {
        var s = document.createElement('script');
        s.src = HLJS_URL;
        s.onload  = function () { applyHighlight(); blocks.forEach(enhanceBlock); };
        s.onerror = function () { blocks.forEach(enhanceBlock); };
        document.head.appendChild(s);
      }
    } else {
      blocks.forEach(enhanceBlock);
    }
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', init)
    : init();
}());
