/* gallery-front.js — opens the images of a gallery in include/litebox
 * Own listener instead of a class like "cb": the Colorbox output filter would take
 * those links too. Without litebox, or with Ctrl held, the link opens the image.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */
(function () {
  'use strict';

  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('.ev-gallery .ev-gallery-item > a');
    if (!link || !window.litebox || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (link.closest('.ProseMirror')) return;
    e.preventDefault();
    var links = Array.from(link.closest('.ev-gallery').querySelectorAll('.ev-gallery-item > a'));
    window.litebox.open(links.map(function (a) { return { href: a.href, title: a.title, type: 'image' }; }), links.indexOf(link));
  });
}());
