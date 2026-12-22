/* unfurl-front.js — video link cards on the published page
 * Without this script a card is a plain link to the video. With it, the
 * thumbnail becomes a button that loads the YouTube player in place (only
 * then is anything requested from YouTube); title and text stay a link.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */
(function () {
  'use strict';

  var PLAY = /^de/i.test(document.documentElement.lang || '') ? 'Video abspielen' : 'Play video';

  function play(box, card, button, id, title) {
    var frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    frame.title = title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    var player = document.createElement('div');
    player.className = 'ev-link-player';
    player.appendChild(frame);
    card.replaceChild(player, button);
    // a compact card shows the video in the large view; the saved content is untouched
    box.classList.remove('ev-link--small');
    box.classList.add('ev-link--large');
    frame.focus();
  }

  function enhance(box) {
    var id = box.getAttribute('data-video');
    var link = box.querySelector('a.ev-link-card');
    var thumb = link && link.querySelector('.ev-link-thumb');
    var text = link && link.querySelector('.ev-link-text');
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '') || !thumb || !text) return;

    var title = box.getAttribute('data-title') || 'YouTube';
    var card = document.createElement('div');
    card.className = 'ev-link-card';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'ev-link-thumb';
    button.setAttribute('aria-label', PLAY + ': ' + title);
    while (thumb.firstChild) button.appendChild(thumb.firstChild);
    var more = document.createElement('a');
    more.className = 'ev-link-text';
    more.href = link.href;
    while (text.firstChild) more.appendChild(text.firstChild);
    card.appendChild(button);
    card.appendChild(more);
    link.parentNode.replaceChild(card, link);
    button.addEventListener('click', function () { play(box, card, button, id, title); });
  }

  function init() {
    document.querySelectorAll('.ev-link[data-video]').forEach(enhance);
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', init)
    : init();
}());
