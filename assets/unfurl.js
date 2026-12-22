/* unfurl.js — link previews in the TipTap editor
 *
 * A web link can be shown in four ways and switched between them at any time:
 *   large  preview card (big image, title, description, domain)   block node
 *   small  compact card (thumbnail, title, domain)                block node
 *   title  normal link, the page title as its text                link mark
 *   url    normal link, the address as its text                   link mark
 * Both forms keep the address and everything read from the page, so switching
 * loses nothing and loads nothing twice. The data comes from unfurl.php.
 *
 * This file is readable source on purpose: it plugs into the built bundle
 * through window.WbceTiptap.api / .extensions.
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
  if (!tiptap || !tiptap.api || tiptap.unfurlLoaded) return;
  tiptap.unfurlLoaded = true;
  var api = tiptap.api;

  var MODES = ['large', 'small', 'title', 'url'];
  var CARD_FIELDS = ['title', 'description', 'image', 'width', 'height', 'site', 'video'];

  /* mark attribute -> HTML attribute on <a> */
  var LINK_ATTRS = {
    metaUrl: 'data-link-url', metaMode: 'data-link-mode', metaFetched: 'data-link-fetched',
    metaTitle: 'data-link-title', metaDescription: 'data-link-desc', metaImage: 'data-link-image',
    metaWidth: 'data-link-width', metaHeight: 'data-link-height', metaSite: 'data-link-site',
    metaVideo: 'data-link-video'
  };
  var META_ATTR = {
    title: 'metaTitle', description: 'metaDescription', image: 'metaImage', width: 'metaWidth',
    height: 'metaHeight', site: 'metaSite', video: 'metaVideo'
  };

  var TEXT = {
    link_menu: 'Link display', link_large: 'Large card', link_small: 'Compact card',
    link_title: 'Page title', link_url: 'Address (URL)', link_open: 'Open link',
    link_edit: 'Edit link', link_remove: 'Remove card', link_unlink: 'Remove link',
    link_loading: 'Loading …', link_failed: 'No preview available for this address',
    link_play: 'Play video'
  };

  function icon(paths) {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"' +
      ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICONS = {
    large: icon('<rect x="4" y="4" width="16" height="10" rx="2"/><path d="M4 18h16"/><path d="M4 21h10"/>'),
    small: icon('<rect x="3" y="6" width="7" height="12" rx="1"/><path d="M14 9h7"/><path d="M14 15h5"/>'),
    title: icon('<path d="M4 7v-2h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>'),
    url: icon('<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>'),
    open: icon('<path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6"/><path d="M11 13l9 -9"/><path d="M15 4h5v5"/>'),
    edit: icon('<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>'),
    remove: icon('<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3h6v3"/>')
  };

  /* ---- small helpers ------------------------------------------------------ */

  function isWeb(url) { return /^https?:\/\/[^\s]+$/i.test(url || ''); }

  function bare(text) { return String(text || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '').toLowerCase(); }

  function domain(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; }
  }

  function videoId(value) { return /^[A-Za-z0-9_-]{11}$/.test(value || '') ? value : ''; }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /* ---- card markup --------------------------------------------------------
   * One description for both: what is stored (a plain link around the card)
   * and what the node view shows (the same without a link, plus a play button).
   */
  function cardSpec(a) {
    var thumb = null, text;
    if (a.image || videoId(a.video)) {
      thumb = ['span', { class: 'ev-link-thumb' }];
      if (a.image) {
        var img = { src: a.image, alt: '', loading: 'lazy' };
        if (a.width && a.height) { img.width = a.width; img.height = a.height; }
        thumb.push(['img', img]);
      }
      if (videoId(a.video)) thumb.push(['span', { class: 'ev-link-play', 'aria-hidden': 'true' }]);
    }
    text = ['span', { class: 'ev-link-text' }, ['span', { class: 'ev-link-title' }, a.title || a.url]];
    if (a.description) text.push(['span', { class: 'ev-link-desc' }, a.description]);
    text.push(['span', { class: 'ev-link-site' }, domain(a.url)]);
    var link = ['a', { class: 'ev-link-card', href: a.url }];
    if (thumb) link.push(thumb);
    link.push(text);
    return link;
  }

  function cardAttributes(a) {
    var out = {
      class: 'ev-link ev-link--' + a.mode + (videoId(a.video) ? ' ev-link--video' : ''),
      'data-url': a.url, 'data-mode': a.mode
    };
    CARD_FIELDS.forEach(function (k) { if (a[k]) out['data-' + k] = a[k]; });
    return out;
  }

  function player(id, title) {
    var frame = document.createElement('iframe');
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    frame.title = title || 'YouTube';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    var box = el('div', 'ev-link-player');
    box.appendChild(frame);
    return box;
  }

  function cardView(node, strings) {
    var dom = el('div'), current = node, playing = false;
    dom.contentEditable = 'false';

    function render() {
      var a = current.attrs, id = videoId(a.video);
      dom.className = 'ev-link ev-link--' + (playing ? 'large' : a.mode) + (id ? ' ev-link--video' : '');
      dom.textContent = '';
      var card = el('div', 'ev-link-card');
      if (playing) {
        card.appendChild(player(id, a.title));
      } else if (a.image || id) {
        var thumb = el('span', 'ev-link-thumb');
        if (a.image) {
          var img = el('img');
          img.src = a.image;
          img.alt = '';
          img.draggable = false;
          thumb.appendChild(img);
        }
        if (id) {
          var play = el('button', 'ev-link-play');
          play.type = 'button';
          play.title = strings.link_play;
          play.setAttribute('aria-label', strings.link_play);
          play.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            playing = true;
            render();
          });
          thumb.appendChild(play);
        }
        card.appendChild(thumb);
      }
      var text = el('span', 'ev-link-text');
      text.appendChild(el('span', 'ev-link-title', a.title || a.url));
      if (a.description) text.appendChild(el('span', 'ev-link-desc', a.description));
      text.appendChild(el('span', 'ev-link-site', domain(a.url)));
      card.appendChild(text);
      dom.appendChild(card);
    }
    render();

    return {
      dom: dom,
      update: function (next) {
        if (next.type.name !== 'linkCard') return false;
        var same = ['url', 'mode'].concat(CARD_FIELDS).every(function (k) { return next.attrs[k] === current.attrs[k]; });
        if (next.attrs.url !== current.attrs.url || next.attrs.mode !== current.attrs.mode) playing = false;
        current = next;
        if (!same) render();
        return true;
      },
      stopEvent: function (e) { return !!(e.target.closest && e.target.closest('button.ev-link-play, iframe')); },
      ignoreMutation: function () { return true; }
    };
  }

  /* ---- the link mark under the cursor / a position ------------------------ */

  function linkAt(state, pos) {
    var type = state.schema.marks.link;
    var $pos = state.doc.resolve(pos);
    var parent = $pos.parent;
    if (!parent.isTextblock) return null;
    var start = $pos.start(), runs = [], run = null;
    parent.forEach(function (child, offset) {
      var mark = child.isText && type.isInSet(child.marks);
      if (mark && run && run.href === mark.attrs.href) {
        run.to = start + offset + child.nodeSize;
        run.text += child.text;
        return;
      }
      run = mark ? { href: mark.attrs.href, mark: mark, from: start + offset, to: start + offset + child.nodeSize, text: child.text } : null;
      if (run) runs.push(run);
    });
    return runs.filter(function (r) { return pos >= r.from && pos <= r.to; })[0] || null;
  }

  /* May the paragraph around this link become a card? */
  function cardPlace(state, link) {
    var $from = state.doc.resolve(link.from);
    var parent = $from.parent;
    if (parent.type.name !== 'paragraph') return null;
    var alone = true;
    var start = $from.start();
    parent.forEach(function (child, offset) {
      var inside = start + offset >= link.from && start + offset + child.nodeSize <= link.to;
      if (!inside && !(child.isText && !child.text.trim()) && child.type.name !== 'hardBreak') alone = false;
    });
    if (!alone) return null;
    var depth = $from.depth;
    var index = $from.index(depth - 1);
    var card = state.schema.nodes.linkCard;
    if (!$from.node(depth - 1).canReplaceWith(index, index + 1, card)) return null;
    return { from: $from.before(depth), to: $from.after(depth) };
  }

  /* what we know about an inline link */
  function linkMeta(link) {
    var a = link.mark.attrs, meta = { url: a.href, fetched: false };
    if (a.metaUrl === a.href) {
      meta.fetched = a.metaFetched === '1';
      Object.keys(META_ATTR).forEach(function (k) { meta[k] = a[META_ATTR[k]] || ''; });
    }
    // a text that is not the address is the title (the user's own wording wins)
    if (bare(link.text) !== bare(a.href)) meta.title = link.text;
    return meta;
  }

  function linkMode(link) { return bare(link.text) === bare(link.href) ? 'url' : 'title'; }

  function inlineContent(schema, meta, mode, baseAttrs) {
    var attrs = Object.assign({}, baseAttrs, { href: meta.url, metaUrl: meta.url, metaMode: mode, metaFetched: meta.fetched ? '1' : null });
    Object.keys(META_ATTR).forEach(function (k) { attrs[META_ATTR[k]] = meta[k] ? String(meta[k]) : null; });
    var text = mode === 'title' ? (meta.title || meta.url) : meta.url;
    return schema.text(text, [schema.marks.link.create(attrs)]);
  }

  function cardNode(schema, meta, mode) {
    var attrs = { url: meta.url, mode: mode };
    CARD_FIELDS.forEach(function (k) { attrs[k] = meta[k] ? String(meta[k]) : ''; });
    return schema.nodes.linkCard.create(attrs);
  }

  /* every change is its own undo step and is left alone by the autolinker */
  function step(state) {
    return api.closeHistory(state.tr).setMeta('preventAutolink', true);
  }

  /* ---- the extensions ----------------------------------------------------- */

  tiptap.extensions.push(function (options) {
    var strings = {};
    Object.keys(TEXT).forEach(function (k) { strings[k] = (options.strings && options.strings[k]) || TEXT[k]; });

    var endpoint = options.uploadUrl ? options.uploadUrl.replace(/upload\.php.*$/, 'unfurl.php') : '';
    var cache = {};

    /* Promise of {meta} or {error}; only answers that worked are kept */
    function load(url) {
      if (cache[url]) return cache[url];
      var body = new FormData();
      body.append('url', url);
      body.append(options.ftanName, options.ftan);
      var request = !endpoint ? Promise.resolve({ error: strings.link_failed }) :
        fetch(endpoint, { method: 'POST', body: body, credentials: 'same-origin' })
          .then(function (response) {
            return response.json().then(function (data) {
              if (!response.ok || !data || !data.title) return { error: (data && data.error) || strings.link_failed };
              data.url = url;
              data.fetched = true;
              return { meta: data };
            });
          })
          .catch(function () { return { error: strings.link_failed }; });
      cache[url] = request.then(function (result) {
        if (result.error) delete cache[url];
        return result;
      });
      return cache[url];
    }

    var cardExtension = api.Node.create({
      name: 'linkCard',
      group: 'block',
      atom: true,
      selectable: true,
      draggable: true,

      addAttributes: function () {
        var attributes = {};
        ['url', 'mode'].concat(CARD_FIELDS).forEach(function (k) {
          attributes[k] = {
            default: k === 'mode' ? 'large' : '',
            parseHTML: function (element) { return element.getAttribute('data-' + k) || (k === 'mode' ? 'large' : ''); },
            renderHTML: function () { return {}; }
          };
        });
        return attributes;
      },

      parseHTML: function () {
        return [{
          tag: 'div.ev-link[data-url]',
          priority: 200,
          getAttrs: function (element) { return isWeb(element.getAttribute('data-url')) ? null : false; }
        }];
      },

      renderHTML: function (props) {
        return ['div', cardAttributes(props.node.attrs), cardSpec(props.node.attrs)];
      },

      addNodeView: function () {
        return function (props) { return cardView(props.node, strings); };
      }
    });

    var behaviour = api.Extension.create({
      name: 'linkUnfurl',
      priority: 2000,   // before the link extension's own paste handling

      addGlobalAttributes: function () {
        var attributes = {};
        Object.keys(LINK_ATTRS).forEach(function (name) {
          var html = LINK_ATTRS[name];
          attributes[name] = {
            default: null,
            parseHTML: function (element) { return element.getAttribute(html); },
            renderHTML: function (values) {
              var out = {};
              if (values[name]) out[html] = values[name];
              return out;
            }
          };
        });
        return [{ types: ['link'], attributes: attributes }];
      },

      addKeyboardShortcuts: function () {
        var editor = this.editor;
        var storage = this.storage;
        return {
          'Mod-Alt-u': function () { return storage.focusMenu(); },
          Enter: function () {
            var node = editor.state.selection.node;
            return node && node.type.name === 'linkCard' ? storage.focusMenu() : false;
          }
        };
      },

      addStorage: function () {
        return { focusMenu: function () { return false; } };
      },

      addProseMirrorPlugins: function () {
        var editor = this.editor;
        var storage = this.storage;
        var key = new api.PluginKey('linkUnfurl');
        var serial = 0;

        /* ---- pasting a lone address into an empty line ---- */

        function insideListOrTable($pos) {
          for (var d = $pos.depth; d > 0; d--) {
            if (/^(listItem|taskItem|tableCell|tableHeader)$/.test($pos.node(d).type.name)) return true;
          }
          return false;
        }

        function finishPaste(id, url, result) {
          if (editor.isDestroyed) return;
          var view = editor.view, state = view.state;
          var entry = key.getState(state).filter(function (p) { return p.id === id; })[0];
          if (!entry) return;
          var done = state.tr.setMeta(key, { remove: id }).setMeta('addToHistory', false);
          if (!result.meta) { view.dispatch(done); return; }

          var node = state.doc.nodeAt(entry.pos);
          var link = node && node.type.name === 'paragraph' && node.childCount === 1 ? linkAt(state, entry.pos + 1) : null;
          var place = link && link.href === url && link.text === url ? cardPlace(state, link) : null;
          if (!place) { view.dispatch(done); return; }   // the line was changed meanwhile

          var head = state.selection.from;
          var wasThere = head > place.from && head < place.to;
          var card = cardNode(state.schema, result.meta, 'large');
          var tr = step(state).setMeta(key, { remove: id }).replaceWith(place.from, place.to, card);
          var after = place.from + card.nodeSize;
          var next = tr.doc.nodeAt(after);
          if (!next || !next.isTextblock) {
            tr.insert(after, state.schema.nodes.paragraph.create());
          }
          if (wasThere) tr.setSelection(api.TextSelection.create(tr.doc, after + 1));
          view.dispatch(tr);
        }

        function handlePaste(view, event) {
          var data = event.clipboardData;
          if (!data || !view.editable) return false;
          var url = (data.getData('text/plain') || '').trim();
          if (!isWeb(url) || /data-pm-slice/.test(data.getData('text/html') || '')) return false;
          var state = view.state, $from = state.selection.$from;
          if (!state.selection.empty || $from.parent.type.name !== 'paragraph' || $from.parent.content.size) return false;

          var pos = $from.before();
          var link = state.schema.marks.link.create({ href: url });
          var id = ++serial;
          var tr = step(state).replaceSelectionWith(state.schema.text(url, [link]), false).setStoredMarks([]);
          var unfurl = endpoint && !insideListOrTable($from);
          if (unfurl) tr.setMeta(key, { add: { id: id, pos: pos } });
          view.dispatch(tr.scrollIntoView());
          if (unfurl) load(url).then(function (result) { finishPaste(id, url, result); });
          return true;
        }

        /* ---- the menu ---- */

        function menuView(view) {
          var menu = el('div', 'ev-unfurl-menu');
          menu.setAttribute('role', 'toolbar');
          menu.setAttribute('aria-label', strings.link_menu);
          var label = el('span', 'ev-unfurl-url');
          var note = el('span', 'ev-unfurl-note');
          note.setAttribute('role', 'status');
          var buttons = {};

          function button(name, title, run) {
            var b = el('button');
            b.type = 'button';
            b.innerHTML = ICONS[name];
            b.title = title;
            b.setAttribute('aria-label', title);
            b.dataset.action = name;
            b.addEventListener('click', function () { run(b); });
            menu.appendChild(b);
            buttons[name] = b;
            return b;
          }

          var shown = null;      // {pos, card} the menu belongs to
          var hovered = null;    // same, set by the pointer
          var hideTimer = 0;
          var busy = false;

          /* what the object at a position is, read from the current document */
          function read(target) {
            var state = view.state;
            if (!target || target.pos > state.doc.content.size) return null;
            if (target.card) {
              var node = state.doc.nodeAt(target.pos);
              if (!node || node.type.name !== 'linkCard') return null;
              return { card: true, pos: target.pos, node: node, url: node.attrs.url, mode: node.attrs.mode };
            }
            var link = linkAt(state, target.pos);
            if (!link || !isWeb(link.href)) return null;
            return { card: false, pos: target.pos, link: link, url: link.href, mode: linkMode(link), place: cardPlace(state, link) };
          }

          function fromSelection() {
            var sel = view.state.selection;
            if (sel.node && sel.node.type.name === 'linkCard') return { card: true, pos: sel.from };
            if (sel.empty && view.hasFocus()) return { card: false, pos: sel.from };
            return null;
          }

          function metaOf(object) {
            if (!object.card) return linkMeta(object.link);
            var meta = { url: object.url, fetched: true };
            CARD_FIELDS.forEach(function (k) { meta[k] = object.node.attrs[k]; });
            return meta;
          }

          function rewrite(object, meta, mode) {
            var state = view.state, schema = state.schema, tr = step(state), pos = object.pos;
            var toCard = mode === 'large' || mode === 'small';
            if (object.card && toCard) {
              tr.setNodeMarkup(pos, undefined, Object.assign({}, object.node.attrs, { mode: mode }));
              tr.setSelection(api.NodeSelection.create(tr.doc, pos));
              shown = { card: true, pos: pos };
            } else if (object.card) {
              var paragraph = schema.nodes.paragraph.create(null, inlineContent(schema, meta, mode, {}));
              tr.replaceWith(pos, pos + object.node.nodeSize, paragraph);
              tr.setSelection(api.TextSelection.create(tr.doc, pos + 2));
              shown = { card: false, pos: pos + 2 };
            } else if (toCard) {
              tr.replaceWith(object.place.from, object.place.to, cardNode(schema, meta, mode));
              tr.setSelection(api.NodeSelection.create(tr.doc, object.place.from));
              shown = { card: true, pos: object.place.from };
            } else {
              var text = inlineContent(schema, meta, mode, object.link.mark.attrs);
              var others = schema.text(text.text, object.link.mark.type.removeFromSet(view.state.doc.nodeAt(object.link.from).marks).concat(text.marks));
              tr.replaceWith(object.link.from, object.link.to, others);
              tr.setSelection(api.TextSelection.create(tr.doc, object.link.from + 1));
              shown = { card: false, pos: object.link.from + 1 };
            }
            hovered = null;
            view.dispatch(tr.scrollIntoView());
          }

          function switchTo(mode) {
            var object = read(shown);
            if (!object || busy || object.mode === mode) return;
            var meta = metaOf(object);
            var needsPage = mode !== 'url' && !meta.fetched && !(mode === 'title' && meta.title);
            var keepFocus = menu.contains(document.activeElement);
            var finish = function (object, meta) {
              rewrite(object, meta, mode);
              if (keepFocus) buttons[mode].focus(); else view.focus();
            };
            if (!needsPage) { finish(object, meta); return; }

            busy = true;
            note.textContent = strings.link_loading;
            var target = shown, doc = view.state.doc;
            load(object.url).then(function (result) {
              busy = false;
              note.textContent = '';
              var now = view.state.doc === doc ? read(target) : null;
              if (!now || now.url !== object.url) return;
              if (!result.meta) { note.textContent = result.error; place(); return; }
              var merged = Object.assign({}, result.meta);
              if (meta.title) merged.title = meta.title;
              finish(now, merged);
            });
          }

          MODES.forEach(function (mode) {
            button(mode, strings['link_' + mode], function () { switchTo(mode); });
          });
          menu.appendChild(el('span', 'ev-unfurl-sep'));
          button('open', strings.link_open, function () {
            var object = read(shown);
            if (object) options.openLink(object.url);
          });
          button('edit', strings.link_edit, function () {
            var object = read(shown);
            if (!object || object.card) return;
            editor.chain().focus().setTextSelection(object.link.from + 1).run();
            hide();
            options.editLink();
          });
          button('remove', strings.link_remove, function () {
            var object = read(shown);
            if (!object) return;
            var tr = step(view.state);
            if (object.card) tr.delete(object.pos, object.pos + object.node.nodeSize);
            else tr.removeMark(object.link.from, object.link.to, view.state.schema.marks.link);
            hovered = null;
            view.dispatch(tr);
            view.focus();
          });
          menu.appendChild(label);
          menu.appendChild(note);
          document.body.appendChild(menu);

          function rect(object) {
            if (object.card) {
              var dom = view.nodeDOM(object.pos);
              return dom && dom.getBoundingClientRect ? dom.getBoundingClientRect() : null;
            }
            var a = view.coordsAtPos(object.link.from), b = view.coordsAtPos(object.link.to, -1);
            return { left: a.left, top: a.top, bottom: b.bottom, right: Math.max(a.right, b.right) };
          }

          function place() {
            var object = read(shown);
            var box = object && rect(object);
            if (!box || box.bottom < 0 || box.top > window.innerHeight) { menu.classList.remove('open'); return; }
            var h = menu.offsetHeight, w = menu.offsetWidth;
            var top = box.top - h - 6;
            if (top < 8) top = box.bottom + 6;
            menu.style.top = Math.max(8, top) + 'px';
            menu.style.left = Math.max(8, Math.min(box.left, window.innerWidth - w - 8)) + 'px';
          }

          /* a selected card takes no text formatting: the selection toolbar stays away */
          function markSelection() {
            var node = view.state.selection.node;
            document.body.classList.toggle('ev-unfurl-card', !!node && node.type.name === 'linkCard' && view.hasFocus());
          }

          function hide() {
            shown = null;
            note.textContent = '';
            menu.classList.remove('open');
            document.body.classList.remove('ev-unfurl-inline');
          }

          function refresh() {
            markSelection();
            if (busy) return;
            var focused = menu.contains(document.activeElement);
            var object = focused ? read(shown) : (read(hovered) || read(fromSelection()));
            if (!object || !view.editable) { hide(); return; }
            var moved = !shown || shown.pos !== object.pos || shown.card !== object.card;
            if (moved) note.textContent = '';
            shown = { card: object.card, pos: object.pos };

            MODES.forEach(function (mode) {
              var card = mode === 'large' || mode === 'small';
              buttons[mode].hidden = card && !object.card && !object.place;
              buttons[mode].setAttribute('aria-pressed', object.mode === mode ? 'true' : 'false');
            });
            buttons.edit.hidden = object.card;
            var remove = object.card ? strings.link_remove : strings.link_unlink;
            buttons.remove.title = remove;
            buttons.remove.setAttribute('aria-label', remove);
            label.textContent = !object.card && object.mode === 'title' ? domain(object.url) : '';
            label.title = object.url;
            menu.classList.add('open');
            // one menu for a web link: the selection toolbar's link strip steps back
            document.body.classList.toggle('ev-unfurl-inline', !object.card);
            place();
          }

          storage.focusMenu = function () {
            hovered = null;
            var object = read(fromSelection());
            if (!object) return false;
            refresh();
            var b = buttons[object.mode];
            if (b) b.focus();
            return true;
          };

          /* keyboard inside the menu */
          menu.addEventListener('keydown', function (e) {
            var list = Array.prototype.filter.call(menu.querySelectorAll('button'), function (b) { return !b.hidden; });
            var i = list.indexOf(document.activeElement);
            var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
            if (to !== undefined) {
              e.preventDefault();
              list[(to + list.length) % list.length].focus();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              view.focus();
            }
          });
          /* the pointer must not take the editor's selection away */
          menu.addEventListener('mousedown', function (e) { e.preventDefault(); });
          menu.addEventListener('focusout', function () { setTimeout(refresh, 150); });

          /* hover */
          function targetOf(element) {
            if (!element || !element.closest) return null;
            var card = element.closest('.ev-link');
            if (card && view.dom.contains(card)) {
              var at = view.posAtDOM(card, 0);
              var node = view.state.doc.nodeAt(at);
              if (node && node.type.name === 'linkCard') return { card: true, pos: at };
              return at > 0 ? { card: true, pos: at - 1 } : null;
            }
            var a = element.closest('a[href]');
            if (a && view.dom.contains(a)) return { card: false, pos: view.posAtDOM(a, 0) + 1 };
            return null;
          }
          function over(e) {
            var target = targetOf(e.target);
            if (!target) return;
            clearTimeout(hideTimer);
            hovered = target;
            refresh();
          }
          function out(e) {
            if (!hovered || menu.contains(e.relatedTarget)) return;
            clearTimeout(hideTimer);
            hideTimer = setTimeout(function () { hovered = null; refresh(); }, 350);
          }
          view.dom.addEventListener('mouseover', over);
          view.dom.addEventListener('mouseout', out);
          menu.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
          menu.addEventListener('mouseleave', out);
          /* a link inside a card must never leave the editor */
          view.dom.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('.ev-link a')) e.preventDefault();
          });

          var reposition = function () { if (shown) place(); };
          window.addEventListener('scroll', reposition, true);
          window.addEventListener('resize', reposition);
          var later = function () { setTimeout(refresh, 0); };
          editor.on('focus', later);
          editor.on('blur', function () { setTimeout(refresh, 150); });

          return {
            update: function (v, previous) {
              if (previous.doc !== v.state.doc || !previous.selection.eq(v.state.selection)) {
                hovered = null;   // typing or moving the cursor beats a resting pointer
                refresh();
              }
            },
            destroy: function () {
              window.removeEventListener('scroll', reposition, true);
              window.removeEventListener('resize', reposition);
              document.body.classList.remove('ev-unfurl-inline', 'ev-unfurl-card');
              menu.remove();
            }
          };
        }

        return [new api.Plugin({
          key: key,
          /* lines that wait for their preview; positions follow the edits */
          state: {
            init: function () { return []; },
            apply: function (tr, pending) {
              var meta = tr.getMeta(key);
              if (tr.docChanged) {
                pending = pending.map(function (p) { return { id: p.id, pos: tr.mapping.map(p.pos, -1) }; });
              }
              if (meta && meta.add) pending = pending.concat([meta.add]);
              if (meta && meta.remove) pending = pending.filter(function (p) { return p.id !== meta.remove; });
              return pending;
            }
          },
          props: { handlePaste: handlePaste },
          view: menuView
        })];
      }
    });

    return api.Extension.create({
      name: 'unfurlKit',
      addExtensions: function () { return [cardExtension, behaviour]; }
    });
  });
}());
