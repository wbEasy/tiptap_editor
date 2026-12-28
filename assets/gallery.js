/* gallery.js — image galleries in the TipTap editor
 *
 * One block, <div class="ev-gallery">, whose images are managed here: uploaded,
 * copied from the media library, sorted, renamed, edited and given their texts.
 * The files are the server's business (gallery.php): it keeps three versions of
 * every image, name__original, name and name_thmb.
 *
 * init({gallery: null}) means that this user may not add images: galleries are
 * shown and can be sorted, but nothing is sent to the server.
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
  if (!tiptap || !tiptap.api || tiptap.galleryLoaded) return;
  tiptap.galleryLoaded = true;
  var api = tiptap.api;

  var VIEW = 'tiptap-gallery-view';                        // localStorage: tiles or list

  function svg(paths, size) {
    size = size || 18;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"' +
      ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICON = {
    photos: svg('<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z"/><path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5"/><path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"/>', 30),
    disk: svg('<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"/><path d="M7 9l5 -5l5 5"/><path d="M12 4v12"/>'),
    media: svg('<path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2"/>'),
    paste: svg('<path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2"/><path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2"/><path d="M12 11v6"/><path d="M9 14h6"/>'),
    tiles: svg('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
    list: svg('<rect x="3" y="4" width="6" height="6" rx="1"/><rect x="3" y="14" width="6" height="6" rx="1"/><path d="M13 5h8"/><path d="M13 9h5"/><path d="M13 15h8"/><path d="M13 19h5"/>'),
    trash: svg('<path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3h6v3"/>'),
    x: svg('<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>', 14),
    left: svg('<path d="M15 6l-6 6l6 6"/>'), right: svg('<path d="M9 6l6 6l-6 6"/>'),
    up: svg('<path d="M6 15l6 -6l6 6"/>'), down: svg('<path d="M6 9l6 6l6 -6"/>'),
    grip: svg('<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>'),
    edit: svg('<path d="M15 8h.01"/><path d="M11 20h-4a3 3 0 0 1 -3 -3v-10a3 3 0 0 1 3 -3h10a3 3 0 0 1 3 3v4"/><path d="M4 15l4 -4c.928 -.893 2.072 -.893 3 0l3 3"/><path d="M14 14l1 -1c.31 -.298 .644 -.497 .987 -.596"/><path d="M18.42 15.61a2.1 2.1 0 0 1 2.97 2.97l-3.39 3.42h-3v-3l3.42 -3.39z"/>', 17),
    pencil: svg('<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>', 15),
    crop: svg('<path d="M8 5v10a1 1 0 0 0 1 1h10"/><path d="M5 8h10a1 1 0 0 1 1 1v10"/>', 17),
    rows: svg('<rect x="3" y="5" width="11" height="6" rx="1"/><rect x="17" y="5" width="4" height="6" rx="1"/><rect x="3" y="14" width="5" height="6" rx="1"/><rect x="11" y="14" width="10" height="6" rx="1"/>'),
    masonry: svg('<rect x="4" y="4" width="6" height="9" rx="1"/><rect x="14" y="4" width="6" height="5" rx="1"/><rect x="4" y="16" width="6" height="4" rx="1"/><rect x="14" y="12" width="6" height="8" rx="1"/>'),
    lead: svg('<rect x="3" y="4" width="11" height="16" rx="1"/><rect x="17" y="4" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>'),
    look: svg('<path d="M4 6h8"/><path d="M16 6h4"/><circle cx="14" cy="6" r="2"/><path d="M4 12h2"/><path d="M10 12h10"/><circle cx="8" cy="12" r="2"/><path d="M4 18h11"/><path d="M19 18h1"/><circle cx="17" cy="18" r="2"/>')
  };

  /* [value, text, icon]; grid and lead show the square preview, the others the whole image */
  var LAYOUTS = [['grid', 'gal_grid', 'tiles'], ['lead', 'gal_lead', 'lead'], ['rows', 'gal_rows', 'rows'], ['masonry', 'gal_masonry', 'masonry']];
  var CAPTIONS = [['hover', 'gal_cap_hover'], ['below', 'gal_cap_below'], ['none', 'gal_cap_none']];
  function whole(layout, i) { return layout === 'rows' || layout === 'masonry' || (layout === 'lead' && i === 0); }
  function oneOf(list, value) { return list.some(function (l) { return l[0] === value; }) ? value : list[0][0]; }

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (html) node.innerHTML = html;
    return node;
  }
  function text(tag, className, value) {
    var node = el(tag, className);
    node.textContent = value;
    return node;
  }
  function button(className, html, title, onClick) {
    var b = el('button', className, html);
    b.type = 'button';
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    b.addEventListener('click', function (e) { e.preventDefault(); onClick(e); });
    return b;
  }
  function labelled(className, icon, label, title, onClick) {
    var b = button(className, icon + '<span></span>', title, onClick);
    b.querySelector('span').textContent = label;
    return b;
  }

  /* ---- the saved HTML ------------------------------------------------------ */

  /* one image: src, thumb, their sizes w × h and tw × th, alt, text */
  function readItems(dom) {
    return Array.prototype.map.call(dom.querySelectorAll('figure'), function (f) {
      var a = f.querySelector('a'), img = f.querySelector('img');
      if (!img) return null;
      var shown = [img.getAttribute('width'), img.getAttribute('height')], big = !!f.dataset.thumb;
      var size = big ? shown : (f.dataset.size || '').split('x');
      var small = big ? (f.dataset.thumbSize || '400x400').split('x') : shown;
      var title = (a && a.getAttribute('title')) || '', alt = img.getAttribute('alt') || '';
      return {
        src: (a && a.getAttribute('href')) || img.getAttribute('src'),
        thumb: f.dataset.thumb || img.getAttribute('src'),
        w: +size[0] || 0, h: +size[1] || 0, tw: +small[0] || 0, th: +small[1] || 0,
        alt: alt === title ? '' : alt, text: title
      };
    }).filter(Boolean);
  }
  function itemSpec(it, big) {
    var link = { href: it.src }, img = { src: big ? it.src : it.thumb, alt: it.alt || it.text };
    var w = big ? it.w : it.tw, h = big ? it.h : it.th;
    if (w && h) { img.width = w; img.height = h; }
    img.loading = 'lazy';
    if (it.text) link.title = it.text;                     // the lightbox shows it
    var figure = { class: 'ev-gallery-item', style: '--r: ' + (it.w && it.h ? (it.w / it.h).toFixed(3) : 1) + ';' };
    if (big) {                                             // what the <img> does not say itself
      figure['data-thumb'] = it.thumb;
      if (it.tw !== 400 || it.th !== 400) figure['data-thumb-size'] = it.tw + 'x' + it.th;
    } else {
      figure['data-size'] = it.w + 'x' + it.h;
    }
    var spec = ['figure', figure, ['a', link, ['img', img]]];
    if (it.text) spec.push(['figcaption', {}, it.text]);
    return spec;
  }

  function bare(url) { return String(url || '').replace(/[?#].*$/, ''); }
  function fileName(url) {
    var name = bare(url).split('/').pop();
    try { return decodeURIComponent(name); } catch (e) { return name; }
  }
  /* SVG and animated images: a single file, which cannot be edited */
  function isFixed(it) { return bare(it.src) === bare(it.thumb); }

  /* What the server says about an image, as an item. It cannot measure every file: SVG. */
  function toItem(image) {
    var it = { src: image.src, thumb: image.thumb, w: image.width, h: image.height, tw: image.thumbWidth, th: image.thumbHeight };
    if (it.w && it.h) return Promise.resolve(it);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = img.onerror = function () {
        it.w = img.naturalWidth || 0; it.h = img.naturalHeight || 0;
        if (isFixed(it)) { it.tw = it.w; it.th = it.h; }
        resolve(it);
      };
      img.src = it.src;
    });
  }

  /* ---- the server ----------------------------------------------------------- */

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* Talks to gallery.php for one editor. Everything rejects with a text for the
     user, or '' if the backend shows its own notice (session expired). */
  function server(options, T) {
    var cfg = options.gallery;

    function post(data, progress) {
      var body = new FormData();
      body.append(options.ftanName, options.ftan);
      body.append('section_id', cfg.section);
      Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
      return new Promise(function (resolve, reject) {
        var x = new XMLHttpRequest();                      // fetch() cannot report the progress
        x.open('POST', cfg.url);
        x.setRequestHeader('X-Requested-With', 'fetch');
        x.responseType = 'json';
        x.onload = function () { if (x.response) resolve(x.response); else reject(new Error()); };
        x.onerror = function () { reject(new Error()); };
        if (progress) x.upload.onprogress = function (e) { progress(e.loaded); };
        x.send(body);
      });
    }
    function checked(answer) {
      if (window.WbceSession && window.WbceSession.isDenied(answer)) throw '';
      if (!answer.ok) throw answer.message || T.gal_error;
      return answer;
    }
    function ask(data) {
      return post(data).catch(function () { throw T.gal_error; }).then(checked);
    }

    /* piece by piece, so the server's limits do not matter; resolves to an item */
    async function upload(file, progress) {
      var id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      var offset = 0, tries = 0;
      for (;;) {
        var chunk = file.slice(offset, offset + cfg.chunk), answer;
        try {
          answer = await post({ do: 'upload', name: file.name, id: id, offset: offset, total: file.size, chunk: chunk },
            (function (from) { return function (n) { progress(Math.min(1, (from + n) / (file.size || 1))); }; })(offset));
        } catch (e) {
          if (++tries > 3) throw T.gal_error;
          await wait(1000 * tries);                        // the connection may be back
          continue;
        }
        checked(answer);
        if (answer.image) return toItem(answer.image);
        if (answer.offset > offset) tries = 0; else if (++tries > 3) throw T.gal_error;
        offset = answer.offset;
      }
    }
    return { ask: ask, upload: upload };
  }

  /* ---- the image editor of the media library: one dialog for all galleries ---- */

  var openEditor = null, saving = null, dialog = null;

  function load(tag, url) {
    return new Promise(function (resolve, reject) {
      var node = document.createElement(tag);
      if (tag === 'link') { node.rel = 'stylesheet'; node.href = url; } else node.src = url;
      node.onload = resolve; node.onerror = reject;
      document.head.append(node);
    });
  }
  /* files: {what the script defines: its addresses}. By name, not by address: the
     Asset Optimizer serves the files the page has already from another one. */
  async function makeEditor(answer, files) {
    var missing = Object.keys(files).filter(function (name) { return !window[name]; });
    await Promise.all(missing.flatMap(function (name) {
      return files[name].map(function (url) { return load(/\.css(\?|$)/.test(url) ? 'link' : 'script', url); });
    }));
    var box = el('div', 'mt', answer.html);                // outside of any form: it has one itself
    document.body.append(box);
    dialog = box.querySelector('dialog');
    dialog.addEventListener('click', function (e) { if (e.target.closest('[data-act=close]')) dialog.close(); });
    openEditor = window.WbceMediaEditor(dialog, answer.cfg, function (path, data) { return saving(data); });
  }

  /* ---- undo ------------------------------------------------------------------ */

  /* The backend's message with a button, like toast() in admin/media/media.js.
     Returns what closes it. Without the backend's toasts Ctrl+Z is what is left. */
  function undoToast(T, message, undo) {
    var safe = text('i', '', message);
    if (window.showToast) window.showToast(safe.innerHTML, 'info', 9000);
    var close = window.showToast && document.querySelector('#toast-container .toast .toast-close');
    if (!close) return function () {};
    var b = button('evg-undo', '', '', function () { close.click(); undo(); });
    b.textContent = T.gal_undo;
    close.before(b);
    return function () { if (close.isConnected) close.click(); };
  }
  /* a step of its own for Ctrl+Z, however fast the next one follows */
  function step(editor, fn) {
    function cut() { editor.view.dispatch(api.closeHistory(editor.view.state.tr)); }
    cut(); fn(); cut();
  }
  function galleries(doc) {
    var list = [];
    doc.descendants(function (n, pos) { if (n.type.name === 'gallery') list.push({ node: n, pos: pos }); });
    return list;
  }
  /* A gallery is gone, by the button or by the Del key: offer to bring it back */
  function watchRemoved(editor, tr, T) {
    if (!tr.docChanged || tr.getMeta('history$') || tr.getMeta('preventUpdate') !== undefined) return;
    var before = galleries(tr.before);
    if (!before.length || galleries(tr.doc).length >= before.length) return;
    before.filter(function (g) { return g.node.attrs.items.length && tr.mapping.mapResult(g.pos).deleted; }).forEach(function (g) {
      var pos = tr.mapping.map(g.pos), items = g.node.attrs.items;
      function isBack() { return galleries(editor.state.doc).some(function (x) { return x.node.attrs.items === items; }); }
      function follow(e) {
        pos = e.transaction.mapping.map(pos);
        if (isBack()) { close(); editor.off('transaction', follow); }       // brought back with Ctrl+Z
      }
      var close = undoToast(T, T.gal_removed.replace('{count}', count(T, items.length)), function () {
        editor.off('transaction', follow);
        if (isBack()) return;
        step(editor, function () { editor.commands.insertContentAt(Math.min(pos, editor.state.doc.content.size), g.node.toJSON()); });
      });
      setTimeout(function () { editor.on('transaction', follow); }, 0);
    });
  }
  function count(T, n) { return n === 1 ? T.gal_count_one : T.gal_count.replace('{n}', n); }

  /* ---- the block in the editor ------------------------------------------------- */

  function galleryView(options, T, props) {
    var editor = props.editor, getPos = props.getPos, node = props.node;
    var may = !!options.gallery, ask = may ? server(options, T) : null;
    var dom = el('div', 'evg');
    dom.contentEditable = 'false'; dom.tabIndex = -1; dom.dataset.drop = T.gal_drop_title;
    var head = el('div', 'evg-head'), body = el('div', 'evg-body'), note = el('div', 'evg-note');
    note.setAttribute('role', 'status');
    dom.append(head, body, note);

    var view = 'tiles', selected = -1, lookOpen = false, alive = true;
    var jobs = [], working = false;                        // images on their way: {name, box, done}
    var pending = null, typing = false, timer = 0, noteTimer = 0;
    var removed = [], trail = [];
    try { view = localStorage.getItem(VIEW) === 'list' ? 'list' : 'tiles'; } catch (e) { /* no storage */ }

    var input = el('input');
    input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.hidden = true;
    input.addEventListener('change', function (e) { e.stopPropagation(); addFiles(input.files); input.value = ''; });
    dom.append(input);

    /* Ctrl+Z and Ctrl+Y as long as no text field has the focus */
    dom.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      var key = e.key.toLowerCase();
      if (key === 's') flush();                            // saving without leaving the field
      if ((key !== 'z' && key !== 'y') || e.target.tagName === 'INPUT') return;
      e.preventDefault(); flush();
      if (key === 'y' || e.shiftKey) editor.commands.redo(); else editor.commands.undo();
    });

    /* A form that is sent now would lose the images that are still on their way */
    function beforeSubmit(e) {
      if (!e.target.contains(dom)) return;
      flush();
      if (!jobs.length) return;
      e.preventDefault(); e.stopImmediatePropagation();
      say(T.gal_wait, true);
      dom.scrollIntoView({ block: 'nearest' });
    }
    document.addEventListener('submit', beforeSubmit, true);

    /* ---- changing the document ---- */

    function items() { return node.attrs.items; }
    function setAttr(key, value, silent) {
      var pos = alive ? getPos() : null;
      if (pos == null) return;
      var tr = editor.view.state.tr.setNodeAttribute(pos, key, value);
      if (silent) tr.setMeta('addToHistory', false);
      editor.view.dispatch(tr);
    }
    /* Texts go into the document after a short pause, without drawing the fields again */
    function flush() {
      clearTimeout(timer);
      if (!pending) return;
      var p = pending; pending = null;
      typing = true;
      setAttr('items', items().map(function (it, i) { return p[i] ? Object.assign({}, it, p[i]) : it; }));
      typing = false;
    }
    function setText(i, key, value) {
      pending = pending || {};
      (pending[i] = pending[i] || {})[key] = value;
      clearTimeout(timer); timer = setTimeout(flush, 350);
    }
    function change(fn) {
      flush();
      step(editor, function () { var list = items().slice(); fn(list); setAttr('items', list); });
    }
    /* The server has another version of an image. Not a step to undo: the file is replaced. */
    function refreshItem(src, fresh) {
      flush();
      setAttr('items', items().map(function (it) { return it.src === src ? Object.assign({}, it, fresh) : it; }), true);
    }
    function move(from, to) {
      if (to < 0 || to >= items().length || from === to) return;
      if (selected === from) selected = to;
      change(function (l) { l.splice(to, 0, l.splice(from, 1)[0]); });
    }
    function removeItem(i) {
      flush();
      var it = items()[i], was = selected === i;
      /* trail: the order including the images already taken out, so each finds its place again */
      var now = items().map(function (x) { return x.src; }), k = 0;
      trail.forEach(function (src) { if (src === now[k]) k++; });
      if (k < now.length) trail = now;                     // sorted or added to since then
      if (was) selected = -1; else if (selected > i) selected--;
      change(function (l) { l.splice(i, 1); });
      dom.focus({ preventScroll: true });                  // so Ctrl+Z arrives here
      var entry = { it: it };
      entry.close = undoToast(T, T.gal_image_removed, function () {
        if (!alive || items().indexOf(it) > -1) return;
        var place = trail.indexOf(it.src), at = Math.min(i, items().length);
        if (place > -1) at = items().filter(function (x) { var p = trail.indexOf(x.src); return p > -1 && p < place; }).length;
        if (selected >= at) selected++;
        if (was) selected = at;
        change(function (l) { l.splice(at, 0, it); });
        dom.focus({ preventScroll: true });
      });
      removed.push(entry);
    }

    function say(message, stay) {
      note.textContent = message || '';
      clearTimeout(noteTimer);
      if (message && !stay) noteTimer = setTimeout(function () { note.textContent = ''; }, 8000);
    }

    /* ---- new images ---- */

    /* One after the other: the order stays, and the server converts one at a time */
    async function work() {
      if (working) return;
      working = true;
      var done = 0, failed = false, copies = false;
      while (alive && jobs.length) {
        var job = jobs[0], fresh = null;
        try {
          fresh = await job.run(function (part) { if (job.box) job.box.textContent = part < 1 ? Math.round(part * 100) + ' %' : job.name; });
        } catch (message) {
          failed = true;
          if (message) say(job.name + ': ' + message, true);
        }
        jobs.shift();
        if (!alive) break;
        if (fresh) {
          done++; copies = copies || job.copy;
          change(function (l) { l.push(Object.assign({ alt: '', text: '' }, fresh)); });
        }
        render();
      }
      working = false;
      if (alive && note.textContent === T.gal_wait) say('');
      if (alive && copies && !failed) say(done === 1 ? T.gal_copied_one : T.gal_copied.replace('{n}', done));
    }
    function addFiles(files) {
      if (!may) return;
      var all = Array.from(files), images = all.filter(function (f) { return /^image\//.test(f.type); });
      say(images.length < all.length ? T.gal_skipped.replace('{n}', all.length - images.length) : '');
      images.forEach(function (file) { jobs.push({ name: file.name, run: function (progress) { return ask.upload(file, progress); } }); });
      render(); work();
    }
    function fromMedia() {
      window.WbceMediaPicker.open({ multiple: true, onSelect: function (files) {
        say('');
        files.forEach(function (file) {
          jobs.push({ name: file.title || fileName(file.url), copy: true, run: function () {
            return ask.ask({ do: 'copy', src: file.url }).then(function (answer) { return toItem(answer.image); });
          } });
        });
        render(); work();
      } });
    }

    /* ---- images from the clipboard ---- */

    /* The button. Browsers hand over the clipboard only on https and localhost, and
       may ask first; Ctrl+V works everywhere, so the block is made ready for it. */
    async function fromClipboard() {
      var files = [], hint = T.gal_paste_none;
      say('');
      try {
        for (var item of await navigator.clipboard.read()) {
          var svg = await svgOf(item);                     // rather than a PNG of the same drawing
          if (svg) { files.push(svg); continue; }
          var type = item.types.find(function (t) { return /^image\//.test(t); });
          if (!type) continue;
          var ending = type.slice(6).replace('jpeg', 'jpg').replace('svg+xml', 'svg');
          files.push(new File([await item.getType(type)], 'image.' + ending, { type: type }));
        }
      } catch (e) {
        files = []; hint = T.gal_paste_key;                // refused, or no such function
      }
      if (!alive) return;
      if (files.length) return addFiles(files);
      say(hint, true);
      dom.focus({ preventScroll: true });
    }
    async function svgOf(item) {
      for (var type of ['image/svg+xml', 'text/plain']) {
        if (item.types.indexOf(type) < 0) continue;
        var file = api.svgFile(await (await item.getType(type)).text());
        if (file) return file;
      }
      return null;
    }
    /* Ctrl+V. On the document: with the focus on a button, the browser reports the
       paste where the text cursor was last, and the image would land there. */
    function onPaste(e) {
      var active = document.activeElement, inside = dom.contains(active);
      if (!may || !e.clipboardData || !(inside || (dom.classList.contains('is-selected') && editor.view.hasFocus()))) return;
      var files = e.clipboardData.files, field = inside && active.tagName === 'INPUT';
      if (field && (!files.length || e.clipboardData.types.indexOf('text/plain') > -1)) return;
      var svg = api.svgFile(e.clipboardData.getData('text/plain'));
      if (svg) files = [svg];
      if (!inside && !files.length) return;                // text replaces the selected block, as always
      e.preventDefault(); e.stopImmediatePropagation();
      if (files.length) addFiles(files); else say(T.gal_paste_none);
    }
    document.addEventListener('paste', onPaste, true);

    /* ---- editing the image or its preview, always from the original ---- */

    async function edit(i, which, tool) {
      flush();
      var src = items()[i].src, text = T[which === 'thumb' ? 'gal_saved_thumb' : 'gal_saved_image'];
      tool.disabled = true;
      try {
        var answer = await ask.ask({ do: 'open', src: src, which: which, dialog: openEditor ? '' : 1 });
        // an image of another section has been copied into this one's folder
        if (bare(answer.image.src) !== bare(src)) { refreshItem(src, await toItem(answer.image)); src = answer.image.src; }
        if (!openEditor) await makeEditor(answer, options.gallery.editor);
        saving = async function (data) {
          try {
            var saved = await ask.ask({ do: 'save', src: src, which: which, width: data.width, height: data.height, steps: data.steps });
            var at = items().findIndex(function (it) { return it.src === src; });
            refreshItem(src, await toItem(saved.image));
            src = saved.image.src;
            say(which === 'thumb' && at > -1 && whole(node.attrs.layout, at) ? T.gal_saved_thumb_other : text);
            return { ok: true };
          } catch (message) {
            return { ok: false, message: typeof message === 'string' && message ? message : T.gal_error };
          }
        };
        var crop = which === 'thumb' && answer.crop;
        await openEditor(fileName(src), answer.url, { width: answer.width, height: answer.height, crop: crop });
        var own = crop && dialog.open && dialog.querySelector('.mt-own');
        if (own) own.click();                              // the square frame is there already
      } catch (message) {
        if (message !== '') say(typeof message === 'string' ? message : T.gal_error, true);
      } finally {
        tool.disabled = false;
      }
    }
    function editButton(i, which, className, label) {
      var title = T[which === 'thumb' ? 'gal_edit_thumb' : 'gal_edit_image'], icon = ICON[which === 'thumb' ? 'crop' : 'edit'];
      var go = function () { edit(i, which, b); };
      var b = label ? labelled(className, icon, title, title, go) : button(className, icon, title, go);
      b.dataset.focus = (label ? 'detail-' : '') + which + i;
      if (isFixed(items()[i])) { b.disabled = true; b.title = T.gal_edit_fixed; }
      return b;
    }

    /* ---- the name of the files: a click makes a field of it ---- */

    function nameButton(i) {
      var it = items()[i], src = it.src, name = fileName(src), dot = name.lastIndexOf('.');
      var box = el('div', 'evg-name');
      if (!may) { box.append(text('span', 'evg-name-fixed', name)); return box; }
      var show = button('evg-name-show', '<span></span>' + ICON.pencil, T.gal_rename.replace('{name}', name), open);
      show.firstChild.textContent = name;
      show.dataset.focus = 'name' + i;
      box.append(show);
      return box;

      function open() {
        flush();
        var field = el('input'), hint = el('small'), line = el('div', 'evg-name-line'), done = false, busy = false;
        field.type = 'text'; field.value = name.slice(0, dot); field.maxLength = 100; field.spellcheck = false;
        field.setAttribute('aria-label', T.gal_name);
        hint.textContent = isFixed(it) ? T.gal_name_hint_one : T.gal_name_hint;
        hint.id = 'evg-name-hint-' + i; hint.setAttribute('role', 'status');
        field.setAttribute('aria-describedby', hint.id);
        line.append(field, text('span', 'evg-name-ext', name.slice(dot)));
        box.textContent = ''; box.append(line, hint);
        field.focus(); field.select();
        field.addEventListener('blur', function () { if (!done && !busy) save(false); });
        field.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== 'Escape') return;
          e.preventDefault(); e.stopPropagation();
          if (e.key === 'Escape') close(true); else if (!busy) save(true);
        });
        function close(focus) {
          done = true;
          box.classList.remove('is-bad'); box.textContent = ''; box.append(show);
          if (focus) show.focus({ preventScroll: true });
        }
        async function save(focus) {
          if (field.value.trim() === name.slice(0, dot)) return close(focus);
          busy = true; field.readOnly = true;
          try {
            var fresh = await toItem((await ask.ask({ do: 'rename', src: src, name: field.value })).image);
            var at = items().findIndex(function (x) { return x.src === src; });
            close(focus);
            if (at < 0 || fresh.src === src) return;
            change(function (l) { l[at] = Object.assign({}, l[at], fresh); });
            say(T.gal_renamed.replace('{name}', fileName(fresh.src)));
          } catch (message) {
            busy = false; field.readOnly = false;
            box.classList.add('is-bad'); field.setAttribute('aria-invalid', 'true');
            hint.textContent = typeof message === 'string' ? message : T.gal_error;
          }
        }
      }
    }

    /* ---- alternative text and description ---- */

    function fields(i) {
      var it = items()[i], box = el('div', 'evg-fields');
      [['alt', T.gal_alt, T.gal_alt_ph], ['text', T.gal_text, T.gal_text_ph]].forEach(function (f) {
        var label = el('label', 'evg-field'), field = el('input');
        field.type = 'text'; field.value = it[f[0]] || ''; field.placeholder = f[2];
        field.dataset.key = f[0]; field.dataset.focus = f[0] + i;
        field.addEventListener('input', function () { setText(i, f[0], field.value.trim()); });
        field.addEventListener('blur', flush);
        field.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter') return;
          e.preventDefault(); flush();
          if (f[0] === 'alt') { box.querySelector('[data-key=text]').focus(); return; }
          if (i + 1 >= items().length) return;             // Enter: on to the next image
          if (view === 'tiles') { selected = i + 1; render(); }
          var next = dom.querySelector('[data-focus="alt' + (i + 1) + '"]');
          if (next) next.focus();
        });
        label.append(text('span', '', f[1]), field); box.append(label);
      });
      return box;
    }

    /* ---- sorting by dragging ---- */

    function sortable(item, handle, i, wrap) {
      handle.draggable = true;
      handle.addEventListener('dragstart', function (e) {
        flush();
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/x-evg', String(i));
        if (handle !== item) e.dataTransfer.setDragImage(item, 20, 20);
        wrap.dragItem = item; wrap.dragFrom = i;
        setTimeout(function () { item.classList.add('is-drag'); }, 0);
      });
      handle.addEventListener('dragend', function () { if (wrap.dragItem) { wrap.dragItem = null; render(); } });
      item.addEventListener('dragover', function (e) {
        if (!wrap.dragItem) return;
        e.preventDefault();
        if (wrap.dragItem === item) return;
        var r = item.getBoundingClientRect();
        var after = view === 'tiles' ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
        wrap.insertBefore(wrap.dragItem, after ? item.nextSibling : item);
      });
    }
    function drop(wrap, e) {
      if (!wrap.dragItem) return;
      e.preventDefault(); e.stopPropagation();
      var to = Array.prototype.indexOf.call(wrap.querySelectorAll('[data-item]'), wrap.dragItem), from = wrap.dragFrom;
      wrap.dragItem = null;
      if (to === from) render(); else move(from, to);
    }

    /* ---- drawing ---- */

    function picture(src) {
      var img = el('img');
      img.src = src; img.alt = ''; img.draggable = false;
      return img;
    }
    function missing(it) { return !it.alt && !it.text; }
    function flag() { return text('span', 'evg-flag', T.gal_missing); }
    function removeButton(className, icon, i) { return button(className, icon, T.gal_remove_image, function () { removeItem(i); }); }
    function moveButton(icon, title, from, to) {
      var b = button('evg-icon', icon, title, function () { move(from, to); });
      b.disabled = to < 0 || to >= items().length;
      return b;
    }

    function tile(i, wrap) {
      var it = items()[i], box = el('div', 'evg-tile' + (i === selected ? ' is-on' : ''));
      box.dataset.item = i;
      var open = button('evg-pick', '', T.gal_pick.replace('{i}', i + 1), function () { flush(); selected = selected === i ? -1 : i; render(); });
      open.setAttribute('aria-pressed', String(i === selected));
      open.dataset.focus = 'pick' + i;
      open.append(picture(it.thumb));
      box.append(open, removeButton('evg-x', ICON.x, i));
      if (missing(it)) box.append(flag());
      if (may) {
        var edits = el('div', 'evg-edits');
        edits.append(editButton(i, 'image', 'evg-mini'), editButton(i, 'thumb', 'evg-mini'));
        box.append(edits);
      }
      sortable(box, box, i, wrap);
      return box;
    }
    function detail(i) {
      var it = items()[i], box = el('div', 'evg-detail'), side = el('div', 'evg-side'), main = el('div', 'evg-main'), bar = el('div', 'evg-bar');
      [['image', it.src], ['thumb', it.thumb]].forEach(function (v) {
        var version = el('div', 'evg-ver is-' + v[0]), pic = el('div', 'evg-big');
        pic.append(picture(v[1]));
        version.append(pic);
        if (may) version.append(editButton(i, v[0], 'evg-btn is-small', true));
        side.append(version);
      });
      bar.append(text('span', 'evg-where', T.gal_pos.replace('{i}', i + 1).replace('{n}', items().length)), nameButton(i),
        moveButton(ICON.left, T.gal_left, i, i - 1), moveButton(ICON.right, T.gal_right, i, i + 1),
        removeButton('evg-icon evg-danger', ICON.trash, i));
      main.append(bar, fields(i)); box.append(side, main);
      return box;
    }
    function row(i, wrap) {
      var it = items()[i], box = el('div', 'evg-row'), grip = el('span', 'evg-grip', ICON.grip);
      var pic = el('div', 'evg-row-pic'), tools = el('div', 'evg-row-tools'), main = fields(i);
      box.dataset.item = i;
      grip.title = T.gal_grip;
      pic.append(picture(it.thumb));
      if (missing(it)) pic.append(flag());
      if (may) tools.append(editButton(i, 'image', 'evg-icon'), editButton(i, 'thumb', 'evg-icon'));
      tools.append(removeButton('evg-icon evg-danger', ICON.trash, i), moveButton(ICON.up, T.gal_up, i, i - 1), moveButton(ICON.down, T.gal_down, i, i + 1));
      main.prepend(nameButton(i));
      box.append(grip, pic, main, tools);
      sortable(box, grip, i, wrap);
      return box;
    }

    function sources(small) {
      if (!may) return [];
      var list = [labelled('evg-btn' + (small ? ' is-small' : ' is-main'), ICON.disk, small ? T.gal_upload : T.gal_from_disk, T.gal_from_disk, function () { input.click(); })];
      if (window.WbceMediaPicker && window.WbceMediaPicker.available()) {
        list.push(labelled('evg-btn' + (small ? ' is-small' : ''), ICON.media, small ? T.gal_media : T.gal_from_media, T.gal_from_media, fromMedia));
      }
      list.push(labelled('evg-btn' + (small ? ' is-small' : ''), ICON.paste, small ? T.gal_paste : T.gal_from_paste, T.gal_from_paste, fromClipboard));
      return list;
    }

    /* arrangement, columns, place of the description */
    function lookBar() {
      var a = node.attrs, bar = el('div', 'evg-look');
      function group(name, key, choices, value) {
        var box = el('div', 'evg-opt'), sw = el('div', 'evg-switch is-text');
        sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', name);
        choices.forEach(function (o) {
          var b = labelled(o[0] === value ? 'is-on' : '', o[2] ? ICON[o[2]] : '', o[1], '', function () { flush(); setAttr(key, o[0]); });
          b.setAttribute('aria-pressed', String(o[0] === value));
          b.dataset.focus = key + o[0];
          sw.append(b);
        });
        box.append(text('span', '', name), sw);
        return box;
      }
      function named(list) { return list.map(function (l) { return [l[0], T[l[1]], l[2]]; }); }
      bar.append(group(T.gal_layout, 'layout', named(LAYOUTS), a.layout),
        group(a.layout === 'rows' ? T.gal_per_row : T.gal_cols, 'cols', [2, 3, 4, 5].map(function (n) { return [n, String(n)]; }), a.cols),
        group(T.gal_caption, 'caption', named(CAPTIONS), a.caption));
      return bar;
    }

    /* Draw everything again; the focus and the cursor stay where they were */
    function render() {
      var had = dom.contains(document.activeElement) ? document.activeElement : null;
      var key = had && had.dataset.focus, cursor = had && had.tagName === 'INPUT' ? [had.selectionStart, had.selectionEnd] : null;
      draw();
      var again = key && dom.querySelector('[data-focus="' + key + '"]');
      if (!again) return;
      again.focus({ preventScroll: true });
      if (cursor && again.tagName === 'INPUT') again.setSelectionRange(cursor[0], cursor[1]);
    }
    function draw() {
      var list = items(), empty = !list.length && !jobs.length;
      if (selected >= list.length) selected = -1;
      dom.classList.toggle('is-empty', empty);
      head.textContent = ''; body.textContent = '';
      var del = button('evg-icon evg-danger', ICON.trash, T.gal_remove, function () {
        flush();
        var pos = getPos(), size = node.nodeSize;
        step(editor, function () { editor.view.dispatch(editor.view.state.tr.delete(pos, pos + size)); });
        editor.commands.focus();
      });

      if (empty) {
        var zone = el('div', 'evg-zone'), words = el('div', 'evg-zone-text'), pair = el('div', 'evg-pair');
        words.append(text('strong', '', may ? T.gal_drop_title : T.gal_title), text('span', '', may ? T.gal_drop_text : T.gal_not_allowed));
        pair.append.apply(pair, sources(false));
        zone.append(el('div', 'evg-zone-icon', ICON.photos), words, pair, del);
        body.append(zone);
        return;
      }

      var title = el('div', 'evg-title'), tools = el('div', 'evg-tools'), sw = el('div', 'evg-switch');
      title.append(text('strong', '', T.gal_title), text('span', '', count(T, list.length)));
      var layout = LAYOUTS.find(function (l) { return l[0] === node.attrs.layout; });
      var look = labelled('evg-btn is-small' + (lookOpen ? ' is-open' : ''), ICON[layout[2]], T[layout[1]], T.gal_layout + ': ' + T[layout[1]], function () { lookOpen = !lookOpen; render(); });
      look.insertAdjacentHTML('beforeend', ICON.down);
      look.setAttribute('aria-expanded', String(lookOpen)); look.dataset.focus = 'look';
      [['tiles', T.gal_tiles], ['list', T.gal_list]].forEach(function (v) {
        var b = button(view === v[0] ? 'is-on' : '', ICON[v[0]], v[1], function () {
          flush(); view = v[0];
          try { localStorage.setItem(VIEW, view); } catch (e) { /* no storage */ }
          render();
        });
        b.setAttribute('aria-pressed', String(view === v[0]));
        b.dataset.focus = 'view-' + v[0];
        sw.append(b);
      });
      tools.append.apply(tools, sources(true).concat([look, sw, del]));
      head.append(title, tools);
      if (lookOpen) body.append(lookBar());

      var wrap = el('div', view === 'tiles' ? 'evg-tiles' : 'evg-list');
      wrap.addEventListener('drop', function (e) { drop(wrap, e); });
      ['dragenter', 'dragover'].forEach(function (t) { wrap.addEventListener(t, function (e) { if (wrap.dragItem) e.preventDefault(); }); });
      list.forEach(function (_, i) { wrap.append(view === 'tiles' ? tile(i, wrap) : row(i, wrap)); });
      jobs.forEach(function (job) {
        var box = el('div', (view === 'tiles' ? 'evg-tile' : 'evg-row') + ' is-busy', '<i></i>');
        job.box = text('span', '', job.name);
        box.title = job.name;
        box.append(job.box); wrap.append(box);
      });
      body.append(wrap);
      if (view === 'tiles' && selected > -1) body.append(detail(selected));
    }
    /* while someone types, only the flag "no text" follows */
    function flags() {
      dom.querySelectorAll('[data-item]').forEach(function (box) {
        var it = items()[+box.dataset.item], old = box.querySelector('.evg-flag');
        if (!it) return;
        if (old && !missing(it)) old.remove();
        if (!old && missing(it)) (box.querySelector('.evg-row-pic') || box).append(flag());
      });
    }

    /* ---- files from the computer: the whole block takes them ---- */

    function hasFiles(e) { return may && e.dataTransfer && Array.from(e.dataTransfer.types).indexOf('Files') > -1; }
    var depth = 0;
    dom.addEventListener('dragenter', function (e) { if (hasFiles(e)) { e.preventDefault(); depth++; dom.classList.add('is-over'); } });
    dom.addEventListener('dragover', function (e) { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    dom.addEventListener('dragleave', function (e) { if (hasFiles(e) && --depth <= 0) { depth = 0; dom.classList.remove('is-over'); } });
    dom.addEventListener('drop', function (e) {
      depth = 0; dom.classList.remove('is-over');
      if (!hasFiles(e)) return;
      e.preventDefault(); addFiles(e.dataTransfer.files);
    });
    /* else the editor shows its own line, and inserts the first image itself */
    ['dragenter', 'dragover', 'dragleave', 'drop', 'dragend'].forEach(function (t) { dom.addEventListener(t, function (e) { e.stopPropagation(); }); });

    draw();
    return {
      dom: dom,
      update: function (updated) {
        if (updated.type.name !== 'gallery') return false;
        var same = Object.keys(updated.attrs).every(function (k) { return updated.attrs[k] === node.attrs[k]; });
        node = updated;
        removed = removed.filter(function (r) { if (items().indexOf(r.it) < 0) return true; r.close(); return false; });
        if (typing) flags(); else if (!same) { pending = null; render(); }
        return true;
      },
      selectNode: function () { dom.classList.add('is-selected'); },
      deselectNode: function () { dom.classList.remove('is-selected'); },
      stopEvent: function () { return true; },
      ignoreMutation: function () { return true; },
      destroy: function () {
        alive = false;
        document.removeEventListener('submit', beforeSubmit, true);
        document.removeEventListener('paste', onPaste, true);
        removed.forEach(function (r) { r.close(); });
        clearTimeout(timer); clearTimeout(noteTimer);
      }
    };
  }

  tiptap.extensions.push(function (options) {
    var T = options.strings;
    return api.Node.create({
      name: 'gallery', group: 'block', atom: true, selectable: true, draggable: false,
      addAttributes: function () {
        return {
          items: { default: [], rendered: false, parseHTML: readItems },
          layout: { default: 'grid', rendered: false, parseHTML: function (d) { return oneOf(LAYOUTS, d.dataset.layout); } },
          cols: { default: 3, rendered: false, parseHTML: function (d) { var n = +d.dataset.cols; return n >= 2 && n <= 5 ? n : 3; } },
          caption: { default: 'hover', rendered: false, parseHTML: function (d) { return oneOf(CAPTIONS, d.dataset.caption); } }
        };
      },
      parseHTML: function () { return [{ tag: 'div.ev-gallery', priority: 60 }]; },
      renderHTML: function (p) {
        var a = p.node.attrs;
        return ['div', { class: 'ev-gallery', 'data-wbce-tiptap': 'gallery', 'data-layout': a.layout, 'data-cols': a.cols, 'data-caption': a.caption }]
          .concat(a.items.map(function (it, i) { return itemSpec(it, whole(a.layout, i)); }));
      },
      addCommands: function () {
        return { setGallery: function () { return function (c) { return c.commands.insertContent({ type: 'gallery', attrs: { items: [] } }); }; } };
      },
      onTransaction: function (e) { watchRemoved(this.editor, e.transaction, T); },
      addNodeView: function () { return function (props) { return galleryView(options, T, props); }; }
    });
  });
}());
