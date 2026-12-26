/* marker.js — marks what only TipTap writes
 * Every construct that needs a stylesheet or script on the published page gets
 * data-wbce-tiptap="<kind>" when the editor writes into the form field. The page
 * is searched for that attribute (see frontend_assets.php), so the assets follow
 * the content: whatever module prints it, and after a change of editor too.
 * The same rules in PHP: tiptap_mark_html().
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */
(function () {
  'use strict';

  var tiptap = window.WbceTiptap;
  if (!tiptap) return;

  /* a whole tag, quoted values included: nothing inside an attribute can match */
  var TAG = /<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^<>"'])*)>/g;

  function kindOf(name, attributes) {
    var match = /(?:^|\s)class\s*=\s*"([^"]*)"/.exec(attributes);
    var classes = match ? match[1].split(/\s+/) : [];
    var has = function (c) { return classes.indexOf(c) !== -1; };
    switch (name) {
      case 'div':     return has('ev-callout') ? 'callout' : (has('ev-link') ? 'link' : (has('ev-gallery') ? 'gallery' : ''));
      case 'details': return has('ev-toggle') ? 'toggle' : '';
      case 'figure':  return has('ev-figure') ? 'figure' : '';
      case 'ul':      return /(?:^|\s)data-type\s*=\s*"taskList"/.test(attributes) ? 'tasks' : '';
      case 'span':    return /(?:^|\s)data-datetime\s*=/.test(attributes) ? 'date' : '';
      case 'pre':     return has('file-tree') ? 'filetree' : (has('page-tree') ? 'pagetree' : 'code');
      default:        return '';
    }
  }

  tiptap.mark = function (html) {
    return String(html).replace(TAG, function (tag, name, attributes) {
      if (/(?:^|\s)data-wbce-tiptap\s*=/.test(attributes)) return tag;
      var kind = kindOf(name.toLowerCase(), attributes);
      return kind ? '<' + name + ' data-wbce-tiptap="' + kind + '"' + attributes + '>' : tag;
    });
  };
}());
