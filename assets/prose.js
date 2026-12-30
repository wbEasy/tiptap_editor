/* prose.js — code block enhancements for .wbce-prose output and TipTap code blocks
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
 * twice), otherwise the file is loaded from MarkdownWbce. The root of the
 * installation comes from this script's own src: in the module, a template's copy,
 * or WBCE's asset cache (cache/assets/), like in filetree.js.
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

  // code blocks in a .wbce-prose text, and TipTap's own wherever they are printed
  var CODE = '.wbce-prose pre, pre[data-wbce-tiptap="code"]';

  var HLJS_URL = (function () {
    var src  = document.currentScript ? document.currentScript.src : '';
    var root = src.replace(/\/(?:templates\/[^\/]+\/modules|modules|cache)\/.*$/, '');
    // unexpected layout - rather nothing than the wrong file
    return root !== src ? root + '/modules/MarkdownWbce/layout/vendor/hljs/highlight.min.js' : '';
  }());

  var SVG_COPY  = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var SVG_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  // The saved class comes first. highlight.js appends its own name for the same
  // language (html gets language-xml), which is not what the author picked.
  function getLang(code) {
    var saved = Array.from(code.classList).find(function (c) { return c.startsWith('language-'); });
    var lang = saved ? saved.slice(9) : '';
    if (lang === 'javascript') return 'js';              // the short name on the badge
    return lang === 'plaintext' ? '' : lang;
  }

  function enhanceBlock(pre) {
    var code = pre.querySelector('code');
    if (!code || pre.dataset.proseEnhanced) return;
    pre.dataset.proseEnhanced = '1';

    if (pre.classList.contains('file-tree') || pre.classList.contains('page-tree')) return;

    var lang = getLang(code);

    // one row at the top right: the copy button, then the language at the edge
    var tools = document.createElement('span');
    tools.className = 'ev-code-tools';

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

    tools.appendChild(btn);
    if (lang) {
      var badge = document.createElement('span');
      badge.className = 'ev-code-lang';
      badge.textContent = lang;
      tools.appendChild(badge);
    }
    pre.appendChild(tools);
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

  // Twig is missing from that build too. This is the grammar the editor bundle
  // carries (highlight.js "twig"), so editor and page colour it alike.
  function registerTwig(hljs) {
    if (!hljs || hljs.getLanguage('twig')) return;
    hljs.registerLanguage('twig', function (h) {
      var FUNCTIONS = (
        'absolute_url asset|0 asset_version attribute block constant controller|0 ' +
        'country_timezones csrf_token cycle date dump expression form|0 form_end form_errors ' +
        'form_help form_label form_rest form_row form_start form_widget html_classes include ' +
        'is_granted logout_path logout_url max min parent path|0 random range relative_path ' +
        'render render_esi source template_from_string url|0').split(' ');
      var FILTERS = (
        'abs abbr_class abbr_method batch capitalize column convert_encoding country_name ' +
        'currency_name currency_symbol data_uri date date_modify default escape file_excerpt ' +
        'file_link file_relative filter first format format_args format_args_as_text ' +
        'format_currency format_date format_datetime format_file format_file_from_text ' +
        'format_number format_time html_to_markdown humanize inky_to_html inline_css join ' +
        'json_encode keys language_name last length locale_name lower map markdown ' +
        'markdown_to_html merge nl2br number_format raw reduce replace reverse round slice slug ' +
        'sort spaceless split striptags timezone_name title trans transchoice trim u|0 upper ' +
        'url_encode yaml_dump yaml_encode').split(' ');
      var TAGS = (
        'apply autoescape block cache deprecated do embed extends filter flush for form_theme ' +
        'from if import include macro sandbox set stopwatch trans trans_default_domain ' +
        'transchoice use verbatim with').split(' ');
      TAGS = TAGS.concat(TAGS.map(function (t) { return 'end' + t; }));

      var STRING = { scope: 'string', variants: [{ begin: /'/, end: /'/ }, { begin: /"/, end: /"/ }] };
      var NUMBER = { scope: 'number', match: /\d+/ };
      var PARAMS = { begin: /\(/, end: /\)/, excludeBegin: true, excludeEnd: true, contains: [STRING, NUMBER] };
      var FUNCTION = { beginKeywords: FUNCTIONS.join(' '), keywords: { name: FUNCTIONS }, relevance: 0, contains: [PARAMS] };
      var FILTER = {
        match: /\|(?=[A-Za-z_]+:?)/, beginScope: 'punctuation', relevance: 0,
        contains: [{ match: /[A-Za-z_]+:?/, keywords: FILTERS }]
      };
      function tag(names, relevance) {
        return {
          begin: [/\{%/, /\s*/, h.regex.either.apply(h.regex, names)],
          beginScope: { 1: 'template-tag', 3: 'name' },
          end: /%\}/, endScope: 'template-tag',
          keywords: 'in', relevance: relevance,
          contains: [FILTER, FUNCTION, STRING, NUMBER]
        };
      }
      return {
        name: 'Twig', aliases: ['craftcms'], case_insensitive: true, subLanguage: 'xml',
        contains: [
          h.COMMENT(/\{#/, /#\}/),
          tag(TAGS, 2),
          tag([/[a-z_]+/], 1),
          { className: 'template-variable', begin: /\{\{/, end: /\}\}/, contains: ['self', FILTER, FUNCTION, STRING, NUMBER] }
        ]
      };
    });
  }

  function applyHighlight() {
    registerHtt(window.hljs);
    registerTwig(window.hljs);
    document.querySelectorAll(':is(' + CODE + ') code[class*="language-"]').forEach(function (el) {
      if (!el.dataset.highlighted) {
        window.hljs.highlightElement(el);
      }
      if (window.WbceCodeTokens) window.WbceCodeTokens.element(el);
    });
  }

  function init() {
    var blocks = document.querySelectorAll(CODE);
    if (!blocks.length) return;

    var needsHljs = !!document.querySelector(':is(' + CODE + ') code[class*="language-"]:not([class*="language-plaintext"])');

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
