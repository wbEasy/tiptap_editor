
import { Editor, Extension, Node, mergeAttributes } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import Link from '@tiptap/extension-link'
// not called Image: that would hide the browser's own new Image()
import ImageBase from '@tiptap/extension-image'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import TaskList from '@tiptap/extension-task-list'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import Placeholder from '@tiptap/extension-placeholder'
import DragHandle from 'tiptap-extension-global-drag-handle'
import { I18N } from './i18n.js'
import { uiStrings } from './state.js'
import { el, formatDatetime, itemHTML, place } from './ui/dom.js'
import { TI, TTI } from './ui/icons.js'
import { moveTableColumn, moveTableRow, setCellBg, setRowBg } from './table-tools.js'
import { FileTree, PageTree, makeCodeBlock } from './nodes/code-block.js'
import { makeTask } from './nodes/tasks.js'
import { makeCommands } from './commands.js'
import { PEN_ICON, captionNode, cleanCaption, toggleCaptionCode } from './image/caption.js'
import { linkParent, safeHref } from './link/href.js'
import { applyRatio, scaledHeight } from './image/size.js'
import { isSvgCode, svgFile } from './image/svg.js'
import { EMOJI_CATS, EMOJI_LS_KEY, EMOJI_LS_MAX, EMOJI_SEARCH } from './ui/emoji.js'
import { lowlight } from './highlight/languages.js'
import { ListDrag } from './nodes/list-drag.js'
import { CustomTableCell, CustomTableHeader } from './nodes/table.js'
import { Toggle, ToggleContent, ToggleSummary } from './nodes/toggle.js'
import { Callout } from './nodes/callout.js'
import { ANCHOR_TYPES, AnchorId, anchorSlug, anchorTarget } from './anchor.js'
import { HL_COLORS, TX_COLORS } from './ui/colors.js'
import { docToMarkdown } from './markdown.js'
import { cleanHtml } from './clean-html.js'
import { rememberUi } from './state.js'

// Builds one editor into options.editorId and keeps options.textareaId in sync.
// Everything that needs this instance lives inside; self-contained parts are imported.
export function init(options) {
  let { editorId, textareaId, uploadUrl = "", ftan = "", ftanName = "ftan", lang = "en" } = options;
  let T = Object.assign({}, I18N.en, options.strings || {});
  rememberUi(T, lang);
  const textarea = document.getElementById(textareaId)
  const mount    = document.getElementById(editorId)
  if (!mount || !textarea) {
    console.error("WbceTiptap: missing mount or textarea");
    return null;
  }

  /* ----- floating overlays (body-level to avoid clip/stacking issues) ----- */
  const slashEl   = el('div', 'ev-menu ev-slash-menu')
  const insertEl  = el('div', 'ev-menu ev-menu-narrow')
  const popEl     = el('div', 'ev-pop')
  const bubbleEl  = el('div', 'ev-bubble')
  const ttoolsEl  = el('div', 'ev-ttools')
  const cpickerEl = el('div', 'ev-cpicker')
  const imageEl   = el('div', 'ev-menu ev-menu-narrow')
  // link popover and anchor popover
  let linkEl = el("div", "ev-linkedit");
  let anchorEl = el("div", "ev-linkedit ev-anchoredit");
  document.body.append(slashEl, insertEl, popEl, bubbleEl, ttoolsEl, cpickerEl, imageEl, linkEl, anchorEl);

  /* ----- toolbar + import drop zone ----- */
  const toolbarEl = el('div', 'ev-toolbar')
  toolbarEl.innerHTML = `
    <button type="button" class="ev-tb-btn" data-cmd="setParagraph" title="${T.cmd_text}">${TI.text}</button>
    <button type="button" class="ev-tb-btn" data-cmd="setH1" title="${T.cmd_h1}">${TI.h1}</button>
    <button type="button" class="ev-tb-btn" data-cmd="setH2" title="${T.cmd_h2}">${TI.h2}</button>
    <button type="button" class="ev-tb-btn" data-cmd="setH3" title="${T.cmd_h3}">${TI.h3}</button>
    <span class="ev-tb-sep"></span>
    <button type="button" class="ev-tb-btn" data-cmd="codeBlock"    title="${T.cmd_code}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4l-2 2l2 2"/><path d="M12 4l2 2l-2 2"/><path d="M8 8l1 -4"/><path d="M17 6a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7"/></svg></button>
    <button type="button" class="ev-tb-btn" data-cmd="bulletList"   title="${T.tb_bullet}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.5" fill="currentColor" stroke="none"/></svg>
    </button>
    <button type="button" class="ev-tb-btn" data-cmd="orderedList"  title="${T.tb_ordered}">${TI.number}</button>
    <button type="button" class="ev-tb-btn" data-cmd="taskList"     title="${T.tb_task}">${TI.task}</button>
    <button type="button" class="ev-tb-btn" data-cmd="link"         title="${T.tb_link}">${TI.link}</button>
    <button type="button" class="ev-tb-btn" data-cmd="anchor"       title="${T.tb_anchor || "Anchor"}">${TI.anchor}</button>
    <button type="button" class="ev-tb-btn" data-cmd="image"        title="${T.tb_image}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21,15 16,10 5,21"/></svg>
    </button>
    <button type="button" class="ev-tb-btn" data-cmd="emoji" title="${T.tb_emoji}">${TI.emoji}</button>
    <span class="ev-tb-sep"></span>
    <button type="button" class="ev-tb-btn ev-primary" data-cmd="insertMenu">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </button>
    <button type="button" class="ev-tb-btn" data-cmd="exportMenu">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7,10 12,15 17,10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
    </button>
    <button type="button" class="ev-tb-btn" data-cmd="importMenu" title="${T.import_title}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
    </button>
    <span class="ev-tb-sep"></span>
    <button type="button" class="ev-tb-btn" data-cmd="undo"  title="${T.tb_undo}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14l-4 -4l4 -4"/><path d="M5 10h11a4 4 0 1 1 0 8h-1"/></svg>
    </button>
    <button type="button" class="ev-tb-btn" data-cmd="redo"  title="${T.tb_redo}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l4 -4l-4 -4"/><path d="M19 10h-11a4 4 0 1 0 0 8h1"/></svg>
    </button>
  `;
  mount.before(toolbarEl);

  /* Import drop zone */
  const dropZoneEl = el('div') // hidden, kept only for legacy drop-highlight compat
  dropZoneEl.style.display = "none";
  mount.after(dropZoneEl);
  ttoolsEl.innerHTML = `
    <button type="button" class="tt-btn" data-t="addColumnBefore"  title="${T.col_before}">${TTI.colBefore}</button>
    <button type="button" class="tt-btn" data-t="addColumnAfter"   title="${T.col_after}">${TTI.colAfter}</button>
    <button type="button" class="tt-btn danger" data-t="deleteColumn" title="${T.col_del}">${TTI.colDel}</button>
    <button type="button" class="tt-btn" data-t="moveColLeft"      title="${T.col_move_l}">${TTI.colMovL}</button>
    <button type="button" class="tt-btn" data-t="moveColRight"     title="${T.col_move_r}">${TTI.colMovR}</button>
    <span class="tt-sep"></span>
    <button type="button" class="tt-btn" data-t="addRowBefore"    title="${T.row_before}">${TTI.rowBefore}</button>
    <button type="button" class="tt-btn" data-t="addRowAfter"     title="${T.row_after}">${TTI.rowAfter}</button>
    <button type="button" class="tt-btn danger" data-t="deleteRow" title="${T.row_del}">${TTI.rowDel}</button>
    <button type="button" class="tt-btn" data-t="moveRowUp"       title="${T.row_move_u}">${TTI.rowMovU}</button>
    <button type="button" class="tt-btn" data-t="moveRowDown"     title="${T.row_move_d}">${TTI.rowMovD}</button>
    <span class="tt-sep"></span>
    <button type="button" class="tt-btn" data-t="toggleHeaderRow" title="${T.header_row}">${TTI.headerRow}</button>
    <button type="button" class="tt-btn" data-t="mergeOrSplit"    title="${T.merge_cells}">${TTI.mergeCell}</button>
    <button type="button" class="tt-btn danger" data-t="deleteTable" title="${T.table_del}">${TTI.tableDel}</button>
    <button type="button" class="tt-btn" data-t="cellBgPicker"   title="${T.cell_bg}">${TTI.cellBg}</button>
  `;
  cpickerEl.innerHTML = `
    <div class="ev-cp-swatches">
      <button type="button" class="ev-cp-swatch ev-cp-none" data-color="" title="${T.color_none}">×</button>
      <button type="button" class="ev-cp-swatch" data-color="#f8f9fa" style="background:#f8f9fa"></button>
      <button type="button" class="ev-cp-swatch" data-color="#ffe8cc" style="background:#ffe8cc"></button>
      <button type="button" class="ev-cp-swatch" data-color="#fff3bf" style="background:#fff3bf"></button>
      <button type="button" class="ev-cp-swatch" data-color="#d3f9d8" style="background:#d3f9d8"></button>
      <button type="button" class="ev-cp-swatch" data-color="#c5f6fa" style="background:#c5f6fa"></button>
      <button type="button" class="ev-cp-swatch" data-color="#d0ebff" style="background:#d0ebff"></button>
      <button type="button" class="ev-cp-swatch" data-color="#dbe4ff" style="background:#dbe4ff"></button>
      <button type="button" class="ev-cp-swatch" data-color="#e5dbff" style="background:#e5dbff"></button>
      <button type="button" class="ev-cp-swatch" data-color="#ffd6e7" style="background:#ffd6e7"></button>
      <button type="button" class="ev-cp-swatch" data-color="#ffe3e3" style="background:#ffe3e3"></button>
      <button type="button" class="ev-cp-swatch" data-color="#495057" style="background:#495057"></button>
    </div>
    <div class="ev-cp-free-row">
      <input type="color" class="ev-cp-free" value="#ffffff">
      <button type="button" class="ev-cp-apply" data-scope="cell">${T.cell_color_cell}</button>
      <button type="button" class="ev-cp-apply" data-scope="row">${T.cell_color_row}</button>
    </div>
  `;
  let cpAnchor = null
  function openCpicker(anchor) {
    if (!editor) return
    const { state } = editor.view, $a = state.selection.$anchor
    for (let d = $a.depth; d > 0; d--) {
      const n = $a.node(d)
      if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
        const bg = n.attrs.backgroundColor
        cpickerEl.querySelector('.ev-cp-free').value = bg || '#ffffff'
        break
      }
    }
    cpickerEl.classList.add('open')
    const r = anchor.getBoundingClientRect()
    place(cpickerEl, { left: r.left, right: r.right, top: r.top, bottom: r.bottom })
    cpAnchor = anchor
    setTimeout(() => document.addEventListener('mousedown', cpOutside, true), 0)
  }
  function closeCpicker() { cpickerEl.classList.remove('open'); document.removeEventListener('mousedown', cpOutside, true) }
  function cpOutside(e)   { if (!cpickerEl.contains(e.target) && e.target !== cpAnchor) closeCpicker() }
  cpickerEl.addEventListener("mousedown", (e) => e.preventDefault());
  cpickerEl.querySelectorAll(".ev-cp-swatch").forEach((btn) => btn.addEventListener("click", () => {
    let color = btn.dataset.color || null;
    if (color) {
      cpickerEl.querySelector(".ev-cp-free").value = color;
    }
    setCellBg(editor, color);
  }));
  cpickerEl.querySelectorAll(".ev-cp-apply").forEach((btn) => btn.addEventListener("click", () => {
    let color = cpickerEl.querySelector(".ev-cp-free").value;
    if (btn.dataset.scope === "row") {
      setRowBg(editor, color);
    } else {
      setCellBg(editor, color);
    }
  }));
  bubbleEl.innerHTML = `
    <button type="button" class="ev-bb-btn" data-cmd="bold"><b>B</b></button>
    <button type="button" class="ev-bb-btn" data-cmd="italic"><i>I</i></button>
    <button type="button" class="ev-bb-btn" data-cmd="underline"><u>U</u></button>
    <button type="button" class="ev-bb-btn" data-cmd="strike"><s>S</s></button>
    <span class="ev-bb-sep"></span>
    <button type="button" class="ev-bb-btn" data-cmd="hlPalette">${TI.highlight}</button>
    <button type="button" class="ev-bb-btn" data-cmd="colorPalette">${TI.palette}</button>
    <button type="button" class="ev-bb-btn" data-cmd="code">&lt;/&gt;</button>
    <button type="button" class="ev-bb-btn" data-cmd="link">${TI.link}</button>
    <span class="ev-bb-sep ev-bb-linksep"></span>
    <span class="ev-bb-linkinfo">
      <a class="ev-bb-url" target="_blank" rel="noopener noreferrer"></a>
      <button type="button" class="ev-bb-btn ev-bb-open" data-cmd="openLink"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15,3 21,3 21,9"/><line x1="10" y1="14" x2="21" y2="3"/></svg><span>${T.link_open}</span></button>
      <span class="ev-bb-sep"></span>
      <button type="button" class="ev-bb-btn" data-cmd="link" title="${T.link_edit}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
      <button type="button" class="ev-bb-btn" data-cmd="unlink" title="${T.link_del}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 0 1 3.5 8.5"/><line x1="8" y1="12" x2="12" y2="12"/><line x1="3" y1="3" x2="21" y2="21"/></svg></button>
    </span>
    <span class="ev-bb-sep"></span>
    <button type="button" class="ev-bb-btn" data-cmd="clear">✕</button>
  `;
  linkEl.innerHTML = `<div class="ev-le-label">${T.link_label}</div><input type="text" class="ev-le-input" spellcheck="false" autocomplete="off"><div class="ev-le-row"><button type="button" class="ev-le-btn ev-le-apply">${T.link_apply}</button><button type="button" class="ev-le-btn ev-le-remove">${T.link_remove}</button></div>`;
  anchorEl.innerHTML = `<div class="ev-le-label">${T.anchor_label || "Anchor name (link target #name)"}</div><input type="text" class="ev-le-input" spellcheck="false" autocomplete="off" maxlength="80"><div class="ev-le-err"></div><div class="ev-le-row"><button type="button" class="ev-le-btn ev-le-apply ev-an-apply">${T.link_apply}</button><button type="button" class="ev-le-btn ev-an-copy">${T.anchor_copy || "Copy link"}</button><button type="button" class="ev-le-btn ev-an-remove">${T.link_remove}</button></div>`;

  /* Export modal */
  const modalEl = el('div', 'ev-modal')
  modalEl.innerHTML = `
    <div class="ev-modal-card">
      <div class="ev-modal-head">
        <span class="ev-modal-title">${T.menu_export}</span><span style="flex:1"></span>
        <button type="button" class="ev-tb-btn" id="${editorId}_exportCopy">${T.export_copy}</button>
        <button type="button" class="ev-tb-btn" id="${editorId}_exportClose">✕</button>
      </div>
      <textarea class="ev-modal-area" id="${editorId}_exportArea" spellcheck="false" readonly></textarea>
    </div>
  `;
  document.body.appendChild(modalEl);

  /* Import modal */
  const importModalEl = el('div', 'ev-modal')
  importModalEl.innerHTML = `
    <div class="ev-modal-card ev-import-card">
      <div class="ev-modal-head">
        <span class="ev-modal-title">${T.import_title}</span>
        <span style="flex:1"></span>
        <button type="button" class="ev-tb-btn" id="${editorId}_importClose">✕</button>
      </div>
      <div class="ev-import-tabs">
        <button type="button" class="ev-import-tab active" data-mode="paste-html">${T.import_html}</button>
        <button type="button" class="ev-import-tab" data-mode="paste-md">${T.import_md}</button>
        <button type="button" class="ev-import-tab" data-mode="drop-html">${T.import_drop_html}</button>
        <button type="button" class="ev-import-tab" data-mode="drop-md">${T.import_drop_md}</button>
      </div>
      <textarea class="ev-import-ta ev-modal-area" id="${editorId}_importTA"
        placeholder="${T.import_ph_html}" spellcheck="false"></textarea>
      <div class="ev-import-dz" id="${editorId}_importDZ">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span>${T.import_dz}</span>
      </div>
      <div class="ev-import-footer">
        <button type="button" class="ev-tb-btn ev-primary" id="${editorId}_importApply">${T.import_apply}</button>
      </div>
    </div>
  `;
  document.body.appendChild(importModalEl);
  const blockSel   = document.getElementById(editorId + '_block')
  const exportArea = document.getElementById(editorId + '_exportArea')
  const exportCopy = document.getElementById(editorId + '_exportCopy')
  const exportClose = document.getElementById(editorId + '_exportClose')

  /* ----- TipTap extensions ----- */
  const CodeBlock = makeCodeBlock()
  const Task      = makeTask()
  const COMMANDS  = makeCommands(T, !!(options.gallery && window.WbceTiptap.galleryLoaded))

  /* Slash command suggestion */
  function slashRenderer() {
    let items = [], active = 0, command = null
    const paint = () => {
      if (!items.length) { slashEl.innerHTML = '<div class="ev-menu-empty">' + T.no_results + '</div>'; return }
      slashEl.innerHTML = '<div class="ev-menu-section">' + T.insert_blocks + '</div>' + items.map((c, i) => itemHTML(c, i, active)).join('')
      slashEl.querySelectorAll('.ev-menu-item').forEach(e2 => {
        e2.addEventListener('mousedown', e => e.preventDefault())
        e2.addEventListener('mouseenter', () => { active = +e2.dataset.i; hl() })
        e2.addEventListener('click', () => { if (items[+e2.dataset.i] && command) command(items[+e2.dataset.i]) })
      })
    }
    const hl = () => slashEl.querySelectorAll('.ev-menu-item').forEach((e2, i) => { e2.classList.toggle('active', i === active); if (i === active) e2.scrollIntoView({ block: 'nearest' }) })
    return {
      onStart(p)    { items = p.items; active = 0; command = p.command; slashEl.classList.add('open'); paint(); place(slashEl, p.clientRect && p.clientRect()) },
      onUpdate(p)   { items = p.items; command = p.command; if (active >= items.length) active = 0; paint(); place(slashEl, p.clientRect && p.clientRect()) },
      onKeyDown(p)  {
        const k = p.event.key, n = items.length
        if (k === 'ArrowDown') { active = n ? (active + 1) % n : 0; hl(); return true }
        if (k === 'ArrowUp')   { active = n ? (active - 1 + n) % n : 0; hl(); return true }
        if (k === 'Enter')     { if (items[active] && command) command(items[active]); return true }
        if (k === 'Escape')    { slashEl.classList.remove('open'); return true }
        return false
      },
      onExit() { slashEl.classList.remove('open') },
    }
  }
  let SlashCommand = Extension.create({ name: "slashCommand", addProseMirrorPlugins() {
    return [Suggestion({ editor: this.editor, char: "/", allowSpaces: false, startOfLine: false, items: ({ query }) => {
      let needle = query.toLowerCase();
      return COMMANDS.filter((command) => !needle || command.title.toLowerCase().includes(needle) || command.keys.some((key) => key.includes(needle)));
    }, command: ({ editor: editor_, range, props }) => {
      props.apply(editor_.chain().focus().deleteRange(range), openImageMenu, openDtMenu, openEmojiMenu, openAnchor).run();
    }, render: slashRenderer })];
  } });
  /* ----- Image upload ----- */
  async function sendImage(file) {
    let reader = new FormData();
    reader.append("file", file);
    reader.append(ftanName, ftan);
    try {
      let response = await fetch(uploadUrl, { method: "POST", body: reader });
      let json = null;
      try {
        json = await response.json();
      } catch {
      }
      return response.ok && json && json.url ? { url: json.url } : { error: json && json.error || "HTTP " + response.status };
    } catch (e) {
      return { error: e && e.message || "network error" };
    }
  }
  function uploadFailed(message) {
    alert((T.err_upload || "The image could not be uploaded and was not inserted.") + "\n\n" + message);
  }
  async function uploadImage(file, pos) {
    if (uploadUrl) {
      let result = await sendImage(file);
      if (result.url) {
        insertSrc(result.url, pos);
      } else {
        uploadFailed(result.error);
      }
      return;
    }
    let reader = new FileReader();
    reader.onload = () => insertSrc(reader.result, pos);
    reader.readAsDataURL(file);
  }
  function dataImages() {
    let found = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "image" && /^data:image\//i.test(node.attrs.src || "")) {
        found.push({ node: node, pos: pos });
      }
    });
    return found;
  }
  // Pasted HTML may carry images as data: URLs. Upload them and swap the src;
  // `known` are the sources that were in the document before the paste.
  async function uploadDataImages(known) {
    let sources = new Set(dataImages().map((source) => source.node.attrs.src).filter((source) => !known.has(source)));
    let lastError = "";
    for (let source of sources) {
      let result;
      try {
        result = await sendImage(await (await fetch(source)).blob());
      } catch (e) {
        result = { error: e && e.message || "invalid image" };
      }
      if (result.error) {
        lastError = result.error;
      }
      let tr = editor.state.tr;
      dataImages().reverse().forEach(({ node: node, pos: pos }) => {
        if (node.attrs.src === source) {
          if (result.url) {
            tr.setNodeMarkup(pos, void 0, { ...node.attrs, src: result.url });
          } else {
            tr.delete(pos, pos + node.nodeSize);
          }
        }
      });
      if (tr.docChanged) {
        editor.view.dispatch(tr);
      }
    }
    if (lastError) {
      uploadFailed(lastError);
    }
  }
  function insertSrc(src, pos) {
    const ch = editor.chain().focus()
    pos != null ? ch.insertContentAt(pos, { type: 'image', attrs: { src } }) : ch.setImage({ src })
    ch.run()
  }

  /* hidden file input for image picker */
  const fileInput = el('input')
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.style.display = "none";
  document.body.appendChild(fileInput);
  fileInput.addEventListener("change", () => {
    let file = fileInput.files && fileInput.files[0];
    if (file) {
      uploadImage(file, null);
    }
    fileInput.value = "";
  });
  // The core's file picker (include/MediaPicker); without it, or without a file
  // manager, the media entries are left out.
  function hasMediaPicker() {
    return !!(window.WbceMediaPicker && window.WbceMediaPicker.available());
  }
  // `selected` preselects the current file in the picker
  function openMediaPicker(onSelect, selected) {
    if (hasMediaPicker()) {
      window.WbceMediaPicker.open({ current: selected, onSelect: (url) => onSelect(url) });
    }
  }
  // the stock link mark drops title and style, so keep them
  let LinkWithStyle = Link.extend({ addAttributes() {
    return {
      ...this.parent?.(),
      title: { default: null },
      style: {
        default: null,
        parseHTML: (element) => element.getAttribute("style") || null,
        renderHTML: (element) => element.style ? { style: element.style } : {},
      },
    };
  } });
  /* ----- Image dialog ----- */
  // Source, width, height and ratio lock. Returns a function giving the changed attributes.
  function imageSizeFields(dialog, node) {
    let find = (selector) => dialog.querySelector(selector);
    let srcInput = find("#ev-imd-src");
    let widthInput = find("#ev-imd-w");
    let heightInput = find("#ev-imd-h");
    let lockButton = find("#ev-imd-lock");
    let mediaButton = find("#ev-imd-media");
    let attrs = node.attrs;
    let naturalWidth = 0;
    let naturalHeight = 0;
    let dirty = false;
    let lock = !(attrs.width && attrs.height);
    let last = "w";
    let seq = 0;
    let timer = 0;
    let num = (value) => {
      let number = parseInt(value, 10);
      return number > 0 ? number : null;
    };
    let paint = () => {
      lockButton.innerHTML = lock ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -6"/><path d="M9 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M13 11v-4a4 4 0 1 1 8 0v4"/></svg>';
      lockButton.setAttribute("aria-pressed", lock ? "true" : "false");
    };
    let follow = (changed) => {
      if (!lock || !naturalWidth || !naturalHeight) return;
      if (changed === "w") {
        heightInput.value = num(widthInput.value) ? Math.round(num(widthInput.value) * naturalHeight / naturalWidth) : "";
      } else {
        widthInput.value = num(heightInput.value) ? Math.round(num(heightInput.value) * naturalWidth / naturalHeight) : "";
      }
    };
    let show = () => {
      if (dirty) {
        follow(last);
        return;
      }
      widthInput.value = attrs.width || naturalWidth || "";
      heightInput.value = attrs.height || (attrs.width && naturalWidth ? Math.round(num(attrs.width) * naturalHeight / naturalWidth) : naturalHeight || "");
    };
    let load = () => {
      let request = ++seq;
      let probe = new Image();
      naturalWidth = naturalHeight = 0;
      probe.onload = () => {
        if (request === seq) {
          naturalWidth = probe.naturalWidth;
          naturalHeight = probe.naturalHeight;
          show();
        }
      };
      probe.src = srcInput.value.trim();
    };
    srcInput.value = attrs.src || "";
    paint();
    show();
    load();
    srcInput.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    });
    [[widthInput, "w"], [heightInput, "h"]].forEach(([input, side]) => input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "");
      dirty = true;
      last = side;
      follow(side);
    }));
    lockButton.addEventListener("click", () => {
      lock = !lock;
      paint();
      if (lock) {
        dirty = true;
        last = num(widthInput.value) ? "w" : "h";
        follow(last);
      }
    });
    if (mediaButton) {
      mediaButton.addEventListener("click", () => {
        let current = srcInput.value.trim();
        openMediaPicker((url) => {
          if (url) {
            srcInput.value = url;
            load();
          }
        }, current && !/^data:/i.test(current) ? current : void 0);
      });
    }
    return () => {
      let changes = {};
      let src = srcInput.value.trim();
      if (src && src !== attrs.src && !/^\s*(?:javascript|vbscript):/i.test(src)) {
        changes.src = src;
      }
      if (dirty) {
        let width = num(widthInput.value);
        let height = num(heightInput.value);
        if (!lock && width && height && (!naturalWidth || Math.abs(height - width * naturalHeight / naturalWidth) > 1)) {
          changes.width = width;
          changes.height = height;
        } else {
          changes.width = width || (height && naturalWidth ? Math.round(height * naturalWidth / naturalHeight) : null);
          changes.height = null;
        }
      }
      return changes;
    };
  }
  // alt, title, caption and size of the image at `pos`
  function openImageDialog(pos) {
    let node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== "image") return;
    let strings = uiStrings || I18N.en;
    let escapeHtml = (value) => String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    let modalId = "tiptap-image-modal";
    let previous = document.getElementById(modalId);
    if (previous) {
      previous.remove();
    }
    let modal = document.createElement("div");
    modal.id = modalId;
    modal.className = "modal micromodal-slide";
    modal.setAttribute("aria-hidden", "true");
    modal.innerHTML = '<div class="modal__overlay" tabindex="-1" data-micromodal-close><div class="modal__container" role="dialog" aria-modal="true" aria-labelledby="ev-imd-title"><header class="modal__header"><h1 class="dialog__title" id="ev-imd-title">' + escapeHtml(strings.img_dialog || "Image") + '</h1><button type="button" class="modal__close" data-micromodal-close aria-label="' + escapeHtml(strings.img_cancel || "Cancel") + '">&times;</button></header><main class="modal__content ev-imd"><div class="tox-form__group"><label class="modal__label" for="ev-imd-src">' + escapeHtml(strings.img_source || "Source") + '</label><div class="ev-imd-row ev-imd-row-src"><input id="ev-imd-src" type="text" class="tox-textfield ev-imd-grow" autocomplete="off" spellcheck="false">' + (hasMediaPicker() ? '<button type="button" class="ev-imd-icon" id="ev-imd-media" title="' + escapeHtml(strings.img_media || "Choose from the media library") + '" aria-label="' + escapeHtml(strings.img_media || "Choose from the media library") + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666"/><path d="M4.012 7.26a2.005 2.005 0 0 0 -1.012 1.737v10c0 1.1 .9 2 2 2h10c.75 0 1.158 -.385 1.5 -1"/><path d="M17 7h.01"/><path d="M7 13l3.644 -3.644a1.21 1.21 0 0 1 1.712 0l3.644 3.644"/><path d="M15 12l1.644 -1.644a1.21 1.21 0 0 1 1.712 0l2.644 2.644"/></svg></button>' : "") + '</div></div><div class="tox-form__group"><label class="modal__label" for="ev-imd-alt">' + escapeHtml(strings.img_alt || "Alternative text (alt)") + '</label><input id="ev-imd-alt" type="text" class="tox-textfield" style="width:100%" autocomplete="off"><div class="ev-imd-hint">' + escapeHtml(strings.img_alt_hint || "Empty = decorative image: screen readers skip it.") + '</div></div><div class="tox-form__group"><div class="ev-imd-row"><div class="ev-imd-grow"><label class="modal__label" for="ev-imd-w">' + escapeHtml(strings.img_width || "Width") + '</label><input id="ev-imd-w" type="text" inputmode="numeric" class="tox-textfield" autocomplete="off"></div><div class="ev-imd-grow"><label class="modal__label" for="ev-imd-h">' + escapeHtml(strings.img_height || "Height") + '</label><input id="ev-imd-h" type="text" inputmode="numeric" class="tox-textfield" autocomplete="off"></div><button type="button" class="ev-imd-icon" id="ev-imd-lock" title="' + escapeHtml(strings.img_ratio || "Keep proportions") + '" aria-label="' + escapeHtml(strings.img_ratio || "Keep proportions") + '"></button></div></div><div class="tox-form__group"><label class="modal__label" for="ev-imd-title">' + escapeHtml(strings.img_title || "Title (tooltip)") + '</label><input id="ev-imd-title" type="text" class="tox-textfield" style="width:100%" autocomplete="off"></div><div class="tox-form__group"><label class="modal__label">' + escapeHtml(strings.img_caption || "Description (caption below the image)") + '</label><div class="ev-imd-tools"><button type="button" data-f="bold" title="' + escapeHtml(strings.img_bold || "Bold") + ' (Ctrl+B)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5h6a3.5 3.5 0 0 1 0 7h-6z"/><path d="M13 12h1a3.5 3.5 0 0 1 0 7h-7v-7"/></svg></button><button type="button" data-f="italic" title="' + escapeHtml(strings.img_italic || "Italic") + ' (Ctrl+I)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5l6 0"/><path d="M7 19l6 0"/><path d="M14 5l-4 14"/></svg></button><button type="button" data-f="code" title="' + escapeHtml(strings.img_code || "Code (variable, file name)") + ' (Ctrl+E)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8l-4 4l4 4"/><path d="M17 8l4 4l-4 4"/><path d="M14 4l-4 16"/></svg></button></div><div id="ev-imd-cap" class="ev-imd-cap" contenteditable="true" role="textbox" aria-multiline="true"></div></div></main><footer class="modal__footer"><button type="button" class="modal__btn modal__btn-primary" id="ev-imd-ok">' + escapeHtml(strings.img_save || "Apply") + '</button><button type="button" class="modal__btn" data-micromodal-close>' + escapeHtml(strings.img_cancel || "Cancel") + "</button></footer></div></div>";
    document.body.appendChild(modal);
    let altInput = modal.querySelector("#ev-imd-alt");
    let titleInput = modal.querySelector("#ev-imd-title");
    let captionBox = modal.querySelector("#ev-imd-cap");
    altInput.value = node.attrs.alt || "";
    titleInput.value = node.attrs.title || "";
    captionBox.innerHTML = cleanCaption(node.attrs.caption);
    let sizeChanges = imageSizeFields(modal, node);
    let close = () => {
      if (window.MicroModal) {
        window.MicroModal.close(modalId);
      } else {
        modal.remove();
      }
    };
    let apply = () => {
      let caption = cleanCaption(captionBox.innerHTML);
      let scrollPositions = [[window, window.scrollX, window.scrollY]];
      for (let parent = editor.view.dom.parentElement; parent; parent = parent.parentElement) if (parent.scrollTop || parent.scrollLeft) {
        scrollPositions.push([parent, parent.scrollLeft, parent.scrollTop]);
      }
      let restoreScroll = () => scrollPositions.forEach((saved) => saved[0] === window ? window.scrollTo(saved[1], saved[2]) : (saved[0].scrollLeft = saved[1], saved[0].scrollTop = saved[2]));
      close();
      editor.chain().focus(null, { scrollIntoView: false }).setNodeSelection(pos).updateAttributes("image", {
        alt: altInput.value.trim() || null,
        title: titleInput.value.trim() || null,
        caption: caption || null,
        ...sizeChanges(),
      }).run();
      refresh();
      restoreScroll();
      requestAnimationFrame(restoreScroll);
      setTimeout(restoreScroll, 80);
      setTimeout(restoreScroll, 300);
    };
    modal.querySelector("#ev-imd-ok").addEventListener("click", apply);
    modal.querySelectorAll(".ev-imd-tools button").forEach((button) => {
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => {
        captionBox.focus();
        if (button.dataset.f === "code") {
          toggleCaptionCode(captionBox);
        } else {
          document.execCommand(button.dataset.f);
        }
      });
    });
    captionBox.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        toggleCaptionCode(captionBox);
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (event.ctrlKey || event.metaKey) {
          apply();
        } else {
          document.execCommand("insertLineBreak");
        }
      }
    });
    captionBox.addEventListener("paste", (event) => {
      event.preventDefault();
      let html = event.clipboardData.getData("text/html");
      let text = event.clipboardData.getData("text/plain");
      let clean = html ? cleanCaption(html) : escapeHtml(text).replace(/\r?\n/g, "<br>");
      document.execCommand("insertHTML", false, clean);
    });
    [altInput, titleInput, ...modal.querySelectorAll("#ev-imd-src,#ev-imd-w,#ev-imd-h")].forEach((input) => input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        apply();
      }
    }));
    if (window.MicroModal) window.MicroModal.show(modalId, { disableScroll: true, onClose: (element) => element.remove() });
    else {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      modal.addEventListener("click", (event) => {
        if (event.target.closest("[data-micromodal-close]")) {
          modal.remove();
        }
      });
      modal.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          modal.remove();
        }
      });
    }
    setTimeout(() => altInput.focus(), 50);
  }
  // Image with size, link, caption and an own node view (resize handle, pen button).
  let ResizableImage = ImageBase.extend({ addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.getAttribute("width") || null,
        renderHTML: (attrs) => attrs.width ? { width: attrs.width } : {},
      },
      height: {
        default: null,
        parseHTML: (element) => /aspect-ratio/i.test(element.getAttribute("style") || "") && element.getAttribute("height") || null,
        renderHTML: (element) => element.height && element.width ? {
          height: element.height,
          style: "aspect-ratio: " + parseInt(element.width, 10) + " / " + parseInt(element.height, 10) + "; height: auto",
        } : {},
      },
      href: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link ? safeHref(link.getAttribute("href")) : null;
      } },
      target: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link && link.getAttribute("target") || null;
      } },
      rel: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link && link.getAttribute("rel") || null;
      } },
      linkTitle: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link && link.getAttribute("title") || null;
      } },
      linkClass: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link && link.getAttribute("class") || null;
      } },
      linkStyle: { default: null, rendered: false, parseHTML: (element) => {
        let link = linkParent(element);
        return link && link.getAttribute("style") || null;
      } },
      caption: { default: null, rendered: false, parseHTML: (element) => {
        let figure = element.closest("figure");
        let figcaption = figure && figure.querySelector("figcaption");
        return figcaption && cleanCaption(figcaption.innerHTML) || null;
      } },
    };
  }, parseHTML() {
    return [...this.parent?.() || [], { tag: "figcaption", ignore: true }];
  }, addKeyboardShortcuts() {
    return { "Mod-Alt-i": () => {
      let selection = this.editor.state.selection;
      return selection.node && selection.node.type.name === "image" ? (openImageDialog(selection.from), true) : false;
    } };
  }, renderHTML({ node: node, HTMLAttributes: HTMLAttributes }) {
    let img = ["img", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)];
    let href = safeHref(node.attrs.href);
    let caption = cleanCaption(node.attrs.caption);
    if (!href) return caption ? ["figure", { class: "ev-figure" }, img, captionNode(caption)] : img;
    let linkAttrs = { href: href };
    if (node.attrs.target) {
      linkAttrs.target = node.attrs.target;
    }
    if (node.attrs.rel) {
      linkAttrs.rel = node.attrs.rel;
    }
    if (node.attrs.linkTitle) {
      linkAttrs.title = node.attrs.linkTitle;
    }
    if (node.attrs.linkClass) {
      linkAttrs.class = node.attrs.linkClass;
    }
    if (node.attrs.linkStyle) {
      linkAttrs.style = node.attrs.linkStyle;
    }
    return caption ? ["figure", { class: "ev-figure" }, ["a", linkAttrs, img], captionNode(caption)] : ["a", linkAttrs, img];
  }, addNodeView() {
    return ({ node, getPos }) => {
      let wrap = document.createElement("div");
      wrap.className = "ev-img-wrap";
      if (node.attrs.href) {
        wrap.dataset.href = node.attrs.href;
      }
      let img = document.createElement("img");
      img.src = node.attrs.src || "";
      img.alt = node.attrs.alt || "";
      img.title = node.attrs.title || "";
      if (node.attrs.width) {
        img.setAttribute("width", node.attrs.width);
      }
      applyRatio(img, node.attrs);
      let handle = document.createElement("div");
      handle.className = "ev-img-resize-handle";
      let label = document.createElement("div");
      label.className = "ev-img-size-label";
      let box = document.createElement("div");
      box.className = "ev-img-box";
      box.append(img, handle, label);
      let captionEl = document.createElement("div");
      captionEl.className = "ev-img-caption";
      captionEl.contentEditable = "false";
      captionEl.innerHTML = cleanCaption(node.attrs.caption);
      let editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "ev-img-edit";
      editButton.title = (uiStrings || I18N.en).img_edit || "Edit image: alt, title, caption (Ctrl+Alt+I)";
      editButton.innerHTML = PEN_ICON;
      editButton.addEventListener("mousedown", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      editButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos != null) {
          openImageDialog(pos);
        }
      });
      box.append(editButton);
      wrap.append(box, captionEl);
      function refreshLabel(overrideW) {
        if (!img.naturalWidth) {
          label.textContent = "";
          return;
        }
        let w = overrideW ?? (img.getAttribute("width") ? +img.getAttribute("width") : null);
        label.textContent = w != null ? Math.round(w / img.naturalWidth * 100) + "%" : "";
      }
      img.addEventListener("load", () => refreshLabel());
      label.addEventListener("mousedown", (e) => e.preventDefault());
      label.addEventListener("click", () => {
        if (typeof getPos == "function") {
          editor.chain().focus().setNodeSelection(getPos()).updateAttributes("image", { width: null, height: null }).run();
        }
      });
      img.addEventListener("dblclick", (e) => {
        e.preventDefault();
        if (hasMediaPicker()) {
          openMediaPicker((url) => {
            if (!(!url || typeof getPos != "function")) {
              editor.chain().focus().setNodeSelection(getPos()).updateAttributes("image", { src: url }).run();
            }
          }, img.src);
        }
      });
      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        let startX = e.clientX;
        let startW = img.offsetWidth;
        let onMove = (mv) => {
          let w = Math.max(50, startW + (mv.clientX - startX));
          img.style.width = w + "px";
          refreshLabel(w);
        };
        let onUp = (mv) => {
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
          let w = Math.max(50, startW + (mv.clientX - startX));
          if (typeof getPos == "function") {
            editor.chain().focus().setNodeSelection(getPos()).updateAttributes("image", {
              width: w,
              height: scaledHeight(img, w),
            }).run();
          }
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      });
      return { dom: wrap, update(updated) {
        return updated.type.name !== "image" ? false : (captionEl.innerHTML = cleanCaption(updated.attrs.caption), updated.attrs.href ? wrap.dataset.href = updated.attrs.href : delete wrap.dataset.href, img.src = updated.attrs.src || "", img.alt = updated.attrs.alt || "", img.title = updated.attrs.title || "", img.style.width = "", updated.attrs.width ? img.setAttribute("width", updated.attrs.width) : img.removeAttribute("width"), applyRatio(img, updated.attrs), refreshLabel(), true);
      } };
    };
  } });
  function openImageMenu() {
    const SVG_FILE   = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13,2 13,9 20,9"/></svg>'
    const SVG_URL    = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
    const SVG_MEDIA  = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>'
    const mediaItem  = hasMediaPicker()
      ? '<div class="ev-menu-item" data-i="media"><div class="ev-mi-icon">' + SVG_MEDIA + '</div><div class="ev-mi-title">' + T.img_media + '</div></div>'
      : ''
    imageEl.innerHTML =
      '<div class="ev-menu-item" data-i="file"><div class="ev-mi-icon">'  + SVG_FILE  + '</div><div class="ev-mi-title">' + T.img_file  + '</div></div>' +
      '<div class="ev-menu-item" data-i="url"><div class="ev-mi-icon">'   + SVG_URL   + '</div><div class="ev-mi-title">' + T.img_url   + '</div></div>' +
      mediaItem
    const out = e => { if (!imageEl.contains(e.target)) closeMenu(imageEl, out) }
    imageEl.classList.add('open')
    try {
      const co = editor.view.coordsAtPos(editor.state.selection.from)
      place(imageEl, { left: co.left, right: co.left, top: co.top, bottom: co.bottom })
    } catch (_) { imageEl.style.left = '50%'; imageEl.style.top = '160px' }
    imageEl.querySelectorAll('.ev-menu-item').forEach(e2 => {
      e2.addEventListener('mousedown', e => e.preventDefault())
      e2.addEventListener('click', () => {
        const k = e2.dataset.i; closeMenu(imageEl, out)
        if      (k === 'file')  fileInput.click()
        else if (k === 'media') openMediaPicker(url => { if (url) editor.chain().focus().setImage({ src: url }).run() })
        else { const url = window.prompt(T.img_url_prompt, 'https://'); if (url && url.trim()) editor.chain().focus().setImage({ src: url.trim() }).run() }
      })
    })
    setTimeout(() => document.addEventListener('mousedown', out, true), 0)
  }

  /* ----- DateTime picker ----- */
  const dtPickerEl = el('div', 'ev-dt-picker')
  dtPickerEl.innerHTML = '<div class="ev-dt-row"><input type="date" class="ev-dt-date"><input type="time" class="ev-dt-time" step="60"></div><div class="ev-dt-row"><button type="button" class="ev-dt-btn ev-dt-now">' + T.dt_now + '</button><button type="button" class="ev-dt-btn ev-dt-confirm">' + T.dt_confirm + "</button></div>";
  document.body.append(dtPickerEl);
  let _dtCb = null
  function dtPad(n) { return String(n).padStart(2, '0') }
  function dtSetInputs(iso) {
    const d = iso ? new Date(iso) : new Date()
    dtPickerEl.querySelector('.ev-dt-date').value = `${d.getFullYear()}-${dtPad(d.getMonth()+1)}-${dtPad(d.getDate())}`
    dtPickerEl.querySelector('.ev-dt-time').value = `${dtPad(d.getHours())}:${dtPad(d.getMinutes())}`
  }
  function dtGetValue() {
    const date = dtPickerEl.querySelector('.ev-dt-date').value
    const time = dtPickerEl.querySelector('.ev-dt-time').value || '00:00'
    return `${date}T${time}`
  }
  function closeDtPicker() { dtPickerEl.classList.remove('open'); document.removeEventListener('mousedown', dtOutside, true); _dtCb = null }
  function dtOutside(e) { if (!dtPickerEl.contains(e.target)) closeDtPicker() }
  function openDtPicker(anchorRect, existingIso, callback) {
    _dtCb = callback
    dtSetInputs(existingIso || null)
    dtPickerEl.classList.add('open')
    let r = anchorRect
    if (!r) {
      try { const co = editor.view.coordsAtPos(editor.state.selection.from); r = { left: co.left, right: co.left+1, top: co.top, bottom: co.bottom } }
      catch (_) { r = { left: innerWidth/2-130, right: innerWidth/2+130, top: 200, bottom: 220 } }
    }
    place(dtPickerEl, r)
    setTimeout(() => document.addEventListener('mousedown', dtOutside, true), 0)
  }
  dtPickerEl.addEventListener("mousedown", (e) => e.preventDefault());
  dtPickerEl.querySelector(".ev-dt-now").addEventListener("click", () => dtSetInputs(null));
  dtPickerEl.querySelector(".ev-dt-confirm").addEventListener("click", () => {
    let iso = dtGetValue();
    if (_dtCb) {
      _dtCb(iso);
      closeDtPicker();
    }
  });
  const DateTime = Node.create({
    name: 'dateTime', group: 'inline', inline: true, atom: true,
    addAttributes() { return { value: { default: '' } } },
    parseHTML()  { return [{ tag: 'span[data-datetime]', getAttrs: el => ({ value: el.getAttribute('data-datetime') || '' }) }] },
    renderHTML({ HTMLAttributes }) {
      const v = HTMLAttributes.value || ''
      return ['span', mergeAttributes(HTMLAttributes, { 'data-datetime': v, class: 'ev-dt-chip', contenteditable: 'false' }), formatDatetime(v)]
    },
    addNodeView() {
      return ({ node, getPos }) => {
        const dom = document.createElement('span'); dom.className = 'ev-dt-chip'; dom.contentEditable = 'false'
        const ic = document.createElement('span'); ic.className = 'ev-dt-icon'; ic.innerHTML = TI.calClock
        const txt = document.createTextNode(formatDatetime(node.attrs.value))
        dom.append(ic, txt)
        dom.addEventListener('mousedown', e => e.preventDefault())
        dom.addEventListener('click', e => {
          e.stopPropagation()
          const pos = typeof getPos === 'function' ? getPos() : null
          openDtPicker(dom.getBoundingClientRect(), node.attrs.value, iso => {
            if (pos == null) return
            editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, 'value', iso))
            editor.commands.focus()
          })
        })
        return {
          dom,
          update(u) { if (u.type.name !== 'dateTime') return false; txt.textContent = formatDatetime(u.attrs.value); return true },
          ignoreMutation() { return true },
        }
      }
    },
    addCommands() { return { insertDateTime: attrs => ({ commands }) => commands.insertContent({ type: this.name, attrs }) } },
  })
  const openDtMenu = () => openDtPicker(null, null, iso => editor.chain().focus().insertDateTime({ value: iso }).run())
  function emojiRecentGet() { try { return JSON.parse(localStorage.getItem(EMOJI_LS_KEY) || '[]') } catch(_) { return [] } }
  function emojiRecentSave(ch) {
    const a = [ch, ...emojiRecentGet().filter(x => x !== ch)].slice(0, EMOJI_LS_MAX)
    try { localStorage.setItem(EMOJI_LS_KEY, JSON.stringify(a)) } catch(_) {}
  }
  const emojiPickerEl = el('div', 'ev-emoji-picker')
  emojiPickerEl.innerHTML = '<input type="search" class="ev-emoji-search" placeholder="' + T.emoji_search + '"><div class="ev-emoji-panel"><div class="ev-emoji-recent-wrap"><div class="ev-emoji-rlabel">' + T.emoji_recent + '</div><div class="ev-emoji-recent"></div></div><div class="ev-emoji-scroll"></div></div><div class="ev-emoji-results"></div><div class="ev-emoji-nores">' + T.no_results + "</div>";
  document.body.append(emojiPickerEl);
  const emojiSearchEl   = emojiPickerEl.querySelector('.ev-emoji-search')
  const emojiPanelEl    = emojiPickerEl.querySelector('.ev-emoji-panel')
  const emojiScrollEl   = emojiPickerEl.querySelector('.ev-emoji-scroll')
  const emojiRecentWrap = emojiPickerEl.querySelector('.ev-emoji-recent-wrap')
  const emojiRecentEl   = emojiPickerEl.querySelector('.ev-emoji-recent')
  const emojiResultsEl  = emojiPickerEl.querySelector('.ev-emoji-results')
  const emojiNoResEl    = emojiPickerEl.querySelector('.ev-emoji-nores')
  function emojiBtn(ch) {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'ev-emoji-item'; b.textContent = ch
    b.addEventListener('mousedown', e => e.preventDefault())
    b.addEventListener('click', () => {
      emojiRecentSave(ch)
      editor.chain().focus().insertContent(ch).run()
      closeEmojiPicker()
    })
    return b
  }
  EMOJI_CATS.forEach(([label, emojis]) => {
    let sec = document.createElement("div");
    sec.className = "ev-emoji-cat";
    let lbl = document.createElement("div");
    lbl.className = "ev-emoji-rlabel";
    lbl.textContent = label;
    let grid = document.createElement("div");
    grid.className = "ev-emoji-grid";
    emojis.forEach((e) => grid.append(emojiBtn(e)));
    sec.append(lbl, grid);
    emojiScrollEl.append(sec);
  });
  function emojiRenderRecent() {
    const arr = emojiRecentGet(); emojiRecentEl.innerHTML = ''
    arr.forEach(e => emojiRecentEl.append(emojiBtn(e)))
    emojiRecentWrap.hidden = !arr.length
  }
  function emojiFilter(q) {
    const lq = q.toLowerCase()
    if (!lq) {
      emojiPanelEl.hidden = false; emojiResultsEl.hidden = true; emojiNoResEl.hidden = true
      emojiRenderRecent(); return
    }
    emojiPanelEl.hidden = true; emojiResultsEl.innerHTML = ''
    const hits = EMOJI_SEARCH.filter(([,kw]) => kw.includes(lq))
    hits.forEach(([ch]) => emojiResultsEl.append(emojiBtn(ch)))
    emojiResultsEl.hidden = !hits.length; emojiNoResEl.hidden = !!hits.length
  }
  emojiSearchEl.addEventListener("input", () => emojiFilter(emojiSearchEl.value.trim()));
  emojiPickerEl.addEventListener("mousedown", (e) => e.preventDefault());
  function closeEmojiPicker() {
    emojiPickerEl.classList.remove('open'); emojiSearchEl.value = ''
    emojiFilter(''); document.removeEventListener('mousedown', emojiOutside, true)
  }
  function emojiOutside(e) { if (!emojiPickerEl.contains(e.target)) closeEmojiPicker() }
  function openEmojiMenu() {
    emojiFilter(''); emojiPickerEl.classList.add('open')
    try {
      const co = editor.view.coordsAtPos(editor.state.selection.from)
      place(emojiPickerEl, { left: co.left, right: co.left + 1, top: co.top, bottom: co.bottom })
    } catch (_) {
      place(emojiPickerEl, { left: innerWidth / 2 - 140, right: innerWidth / 2 + 140, top: 200, bottom: 220 })
    }
    setTimeout(() => { emojiSearchEl.focus(); document.addEventListener('mousedown', emojiOutside, true) }, 0)
  }
  let editor = new Editor({
    element: mount,
    editorProps: {
      attributes: { class: "ev-prose", spellcheck: "true" },
      handleKeyDown: (view, event) => event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey ? (event.preventDefault(), event.shiftKey ? editor.commands.liftListItem("taskItem") || editor.commands.liftListItem("listItem") : editor.commands.sinkListItem("taskItem") || editor.commands.sinkListItem("listItem"), true) : false,
      handlePaste: (view, event) => {
        let files = event.clipboardData && event.clipboardData.files;
        // SVG code becomes an image, before a PNG of the same drawing. It stays text
        // in code and with Ctrl+Shift+V (the rule ProseMirror has for plain text).
        let text = event.clipboardData && event.clipboardData.getData("text/plain");
        if (isSvgCode(text)) {
          let { $from } = view.state.selection;
          let marks = view.state.storedMarks || $from.marks();
          let plain = view.input.shiftKey && view.input.lastKeyCode !== 45;
          if (plain || $from.parent.type.spec.code || marks.some((mark) => mark.type.spec.code || mark.type.name === "code")) return false;
          let svg = svgFile(text);
          if (svg) {
            uploadImage(svg, null);
            return true;
          }
        }
        if (files && files.length) {
          for (let f of files) if (f.type.startsWith("image/")) {
            uploadImage(f, null);
            return true;
          }
        }
        let html = event.clipboardData && event.clipboardData.getData("text/html");
        if (uploadUrl && html && /data:image\//i.test(html)) {
          let before = new Set(dataImages().map((image) => image.node.attrs.src));
          setTimeout(() => uploadDataImages(before), 0);
        }
        return false;
      },
      handleDrop: (view, event) => {
        let files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length) {
          for (let f of files) if (f.type.startsWith("image/")) {
            event.preventDefault();
            let coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            uploadImage(f, coords ? coords.pos : null);
            return true;
          }
        }
        return false;
      },
    },
    extensions: [StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      codeBlock: false,
    }), CodeBlock.configure({
      lowlight,
      defaultLanguage: "plaintext",
    }), FileTree, PageTree, DateTime, Underline, Highlight.configure({ multicolor: true }), TextStyle, Color, LinkWithStyle.configure({
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      HTMLAttributes: { target: null, rel: null, class: null },
    }), TaskList, Task.configure({ nested: true }), ListDrag, Table.configure({
      resizable: true,
      lastColumnResizable: true,
    }), TableRow, CustomTableHeader, CustomTableCell, Toggle, ToggleSummary, ToggleContent, ResizableImage.configure({
      inline: false,
      allowBase64: true,
    }), Callout, Placeholder.configure({ placeholder: ({ node }) => {
      let type = node.type.name;
      return type === "heading" ? T.ph_heading : type === "fileTree" ? T.ph_filetree : type === "pageTree" ? T.ph_pagetree : type === "toggleSummary" ? T.ph_toggle : type === "codeBlock" ? T.ph_code : T.placeholder;
    } }), SlashCommand, AnchorId, DragHandle.configure({
      dragHandleWidth: 22,
      scrollTreshold: 100,
      excludedTags: ["li"],
    }), ...window.WbceTiptap.extensions.map((before) => before({
      strings: T,
      uploadUrl,
      ftan,
      ftanName,
      gallery: options.gallery || null,
      editLink: () => setLink(),
      openLink: (after) => followLink(after),
    }))],
    content: textarea.value || "",
    onSelectionUpdate: refresh,
    onTransaction: refresh,
    onFocus: refresh,
    onBlur: () => setTimeout(() => {
      if (!editor.isFocused) {
        bubbleEl.classList.remove("open");
        ttoolsEl.classList.remove("open");
      }
    }, 120),
  });
  // add-ons may mark constructs in the saved HTML (assets/marker.js)
  let markHtml = (html) => window.WbceTiptap.mark ? window.WbceTiptap.mark(html) : html;
  textarea.value = markHtml(textarea.value);
  editor.on("update", () => {
    textarea.value = markHtml(editor.getHTML());
  });
  function openPalette(anchor, kind) {
    const colors     = kind === 'hl' ? HL_COLORS : TX_COLORS
    const defaultFree = kind === 'hl' ? '#fff3a3' : '#7c3aed'
    popEl.innerHTML =
      '<div class="ev-pop-swatches">' +
        colors.map(c =>
          '<button type="button" class="ev-sw" data-c="' + c[0] + '" title="' + c[1] + '" style="background:' + c[0] + '"></button>'
        ).join('') +
        '<button type="button" class="ev-sw ev-sw-none" data-c="" title="' + T.color_none + '">×</button>' +
      '</div>' +
      '<div class="ev-pop-free-row">' +
        '<input type="color" class="ev-pop-free" value="' + defaultFree + '">' +
        '<button type="button" class="ev-pop-apply">' + T.color_apply + '</button>' +
      '</div>'
    popEl.classList.add('open')
    const r = anchor.getBoundingClientRect()
    place(popEl, { left: r.left, right: r.right, top: r.top, bottom: r.bottom })
    const applyCol = col => {
      const ch = editor.chain().focus()
      if (kind === 'hl') { col ? ch.setHighlight({ color: col }).run() : ch.unsetHighlight().run() }
      else               { col ? ch.setColor(col).run()                : ch.unsetColor().run() }
      closePop(); refresh()
    }
    popEl.querySelectorAll('.ev-sw').forEach(b => {
      b.addEventListener('mousedown', e => e.preventDefault())
      b.addEventListener('click', () => {
        const col = b.dataset.c
        if (col) popEl.querySelector('.ev-pop-free').value = col
        applyCol(col || null)
      })
    })
    const applyBtn = popEl.querySelector('.ev-pop-apply')
    applyBtn.addEventListener('mousedown', e => e.preventDefault())
    applyBtn.addEventListener('click', () => applyCol(popEl.querySelector('.ev-pop-free').value))
    setTimeout(() => document.addEventListener('mousedown', popOutside, true), 0)
  }
  const popOutside = e => { if (!popEl.contains(e.target)) closePop() }
  const closePop   = ()  => { popEl.classList.remove('open'); document.removeEventListener('mousedown', popOutside, true) }
  function openInsertMenu() {
    insertEl.innerHTML = '<div class="ev-menu-section">' + T.insert_blocks + "</div>" + COMMANDS.map((c, i) => itemHTML(c, i, 0)).join("");
    let out = (e) => {
      if (!insertEl.contains(e.target)) {
        closeMenu(insertEl, out);
      }
    };
    insertEl.classList.add("open");
    let r = toolbarEl.getBoundingClientRect();
    place(insertEl, { left: r.left, right: r.left, top: r.top, bottom: r.bottom });
    insertEl.querySelectorAll(".ev-menu-item").forEach((e2) => {
      e2.addEventListener("mousedown", (e) => e.preventDefault());
      e2.addEventListener("click", () => {
        COMMANDS[+e2.dataset.i].apply(editor.chain().focus(), openImageMenu, openDtMenu, openEmojiMenu, openAnchor).run();
        closeMenu(insertEl, out);
        refresh();
      });
    });
    setTimeout(() => document.addEventListener("mousedown", out, true), 0);
  }
  const closeMenu = (domEl, handler) => { domEl.classList.remove('open'); document.removeEventListener('mousedown', handler, true) }

  /* ----- Export ----- */
  function openExportMenu() {
    const btnEl = toolbarEl.querySelector('[data-cmd="exportMenu"]')
    insertEl.innerHTML =
      '<div class="ev-menu-item" data-x="html"><div class="ev-mi-icon">&lt;/&gt;</div><div class="ev-mi-title">' + T.export_html + '</div></div>' +
      '<div class="ev-menu-item" data-x="md"><div class="ev-mi-icon">M↓</div><div class="ev-mi-title">' + T.export_md + '</div></div>'
    const out = e => { if (!insertEl.contains(e.target) && e.target !== btnEl) closeMenu(insertEl, out) }
    insertEl.classList.add('open')
    const r = btnEl.getBoundingClientRect(); place(insertEl, { left: r.left, right: r.right, top: r.top, bottom: r.bottom })
    insertEl.querySelectorAll('.ev-menu-item').forEach(e2 => {
      e2.addEventListener('mousedown', e => e.preventDefault())
      e2.addEventListener('click', () => { showExport(e2.dataset.x); closeMenu(insertEl, out) })
    })
    setTimeout(() => document.addEventListener('mousedown', out, true), 0)
  }
  function showExport(kind) {
    const out = kind === 'html' ? editor.getHTML().replace(/></g, '>\n<') : docToMarkdown(editor.getJSON())
    modalEl.querySelector('.ev-modal-title').textContent = kind === 'html' ? 'HTML' : 'Markdown'
    exportArea.value = out
    modalEl.classList.add('open')
  }
  exportClose.addEventListener("click", () => modalEl.classList.remove("open"));
  modalEl.addEventListener("mousedown", (e) => {
    if (e.target === modalEl) {
      modalEl.classList.remove("open");
    }
  });
  exportCopy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(exportArea.value);
    } catch {
      exportArea.removeAttribute("readonly");
      exportArea.select();
      document.execCommand("copy");
      exportArea.setAttribute("readonly", "");
    }
    let label = exportCopy.textContent;
    exportCopy.textContent = T.export_copied;
    setTimeout(() => exportCopy.textContent = label, 1200);
  });
  function closeLinkPopover() {
    linkImagePos = null;
    linkEl.classList.remove("open");
  }
  function unlink() {
    let imagePos = linkImagePos != null ? linkImagePos : selectedImage() && selectedImage().pos;
    linkImagePos = null;
    if (imagePos != null && imagePos !== false) {
      closeLinkPopover();
      setImageAttrs(imagePos, { href: null, target: null, rel: null, linkTitle: null, linkClass: null, linkStyle: null });
      return;
    }
    closeLinkPopover();
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    refresh();
  }
  function applyLinkInput() {
    let prev = linkEl.querySelector(".ev-le-input").value.trim();
    if (!prev) return unlink();
    if (linkImagePos != null) {
      let imagePos = linkImagePos;
      linkImagePos = null;
      closeLinkPopover();
      setImageAttrs(imagePos, { href: safeHref(prev), target: "_blank", rel: "noopener noreferrer nofollow" });
      return;
    }
    closeLinkPopover();
    editor.chain().focus().extendMarkRange("link").setLink({
      href: prev,
      target: "_blank",
      rel: "noopener noreferrer nofollow",
    }).run();
    refresh();
  }
  /* ----- Anchor popover ----- */
  function anchorTaken(id, ownPos) {
    let taken = false;
    editor.state.doc.descendants((node, pos) => {
      if (pos !== ownPos && node.attrs && node.attrs.id === id && ANCHOR_TYPES.includes(node.type.name)) {
        taken = true;
      }
      return !taken;
    });
    return taken;
  }
  function closeAnchor() {
    anchorEl.classList.remove("open");
  }
  function openAnchor() {
    let target = anchorTarget(editor.state);
    if (!target) {
      alert(T.anchor_none || "Place the cursor in a heading or paragraph first.");
      return;
    }
    bubbleEl.classList.remove("open");
    linkEl.classList.remove("open");
    anchorEl.classList.add("open");
    let current = target.node.attrs.id || "";
    let input = anchorEl.querySelector(".ev-le-input");
    let rect = selectionRect();
    let proposal = current || anchorSlug(target.node.textContent);
    if (!current) {
      let candidate = proposal;
      let counter = 2;
      for (; anchorTaken(proposal, target.pos); ) proposal = candidate + "-" + counter++;
    }
    input.value = proposal;
    anchorEl.querySelector(".ev-le-err").textContent = "";
    anchorEl.querySelector(".ev-an-remove").style.display = current ? "" : "none";
    anchorEl.querySelector(".ev-an-copy").style.display = current ? "" : "none";
    let width = anchorEl.offsetWidth;
    let height = anchorEl.offsetHeight;
    let left = rect ? rect.left : innerWidth / 2 - width / 2;
    let top = rect ? rect.bottom + 8 : 120;
    left = Math.min(Math.max(Math.max(8, mount.getBoundingClientRect().left), left), innerWidth - width - 8);
    if (rect && top + height > innerHeight - 12) {
      top = Math.max(12, rect.top - height - 8);
    }
    anchorEl.style.left = left + "px";
    anchorEl.style.top = Math.max(8, top) + "px";
    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
  }
  function applyAnchor() {
    let target = anchorTarget(editor.state);
    if (!target) return closeAnchor();
    let id = anchorEl.querySelector(".ev-le-input").value.trim().replace(/^#/, "");
    if (!id) return removeAnchor();
    let error = anchorEl.querySelector(".ev-le-err");
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)) {
      error.textContent = T.anchor_invalid || "Letters, digits, - and _ only; start with a letter.";
      return;
    }
    if (anchorTaken(id, target.pos)) {
      error.textContent = T.anchor_duplicate || "This name is already used in this text.";
      return;
    }
    closeAnchor();
    editor.chain().focus().setAnchorId(id).run();
    refresh();
  }
  function removeAnchor() {
    closeAnchor();
    editor.chain().focus().setAnchorId(null).run();
    refresh();
  }
  function copyAnchor(button) {
    let text = "#" + anchorEl.querySelector(".ev-le-input").value.trim().replace(/^#/, "");
    let done = () => {
      let label = button.textContent;
      button.textContent = T.anchor_copied || "Copied";
      setTimeout(() => button.textContent = label, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {
    });
    else {
      let helper = document.createElement("textarea");
      helper.value = text;
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand("copy");
        done();
      } catch {
      }
      helper.remove();
    }
  }
  function refreshAnchorButton() {
    let button = toolbarEl.querySelector('[data-cmd="anchor"]');
    if (button) {
      let target = anchorTarget(editor.state);
      button.classList.toggle("active", !!(target && target.node.attrs.id));
    }
  }
  anchorEl.addEventListener("click", (event) => {
    let button = event.target.closest("button");
    if (button) {
      if (button.classList.contains("ev-an-apply")) {
        applyAnchor();
      } else {
        if (button.classList.contains("ev-an-remove")) {
          removeAnchor();
        } else {
          if (button.classList.contains("ev-an-copy")) {
            copyAnchor(button);
          }
        }
      }
    }
  });
  anchorEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyAnchor();
    } else {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAnchor();
        editor.commands.focus();
      }
    }
  });
  document.addEventListener("mousedown", (event) => {
    if (anchorEl.classList.contains("open") && !anchorEl.contains(event.target) && !toolbarEl.contains(event.target)) {
      closeAnchor();
    }
  });
  /* ----- Links: the WBCE LinkWidget where present, else the small popover ----- */
  let linkWidget = null;
  let linkWidgetRange = null;
  // internal [wblink…] codes are resolved by the server before opening
  function followLink(href) {
    if (!/\[(?:[a-z0-9_]+:\d+|wblink\d+)\]/i.test(href)) {
      window.open(href, "_blank", "noopener");
      return;
    }
    let tab = window.open("", "_blank");
    fetch(uploadUrl.replace(/upload\.php.*$/, "resolve_link.php") + "?href=" + encodeURIComponent(href), { credentials: "same-origin" }).then((response) => response.json()).then((data) => {
      let url = data && data.url || "";
      if (/^(https?:\/\/|\/)/i.test(url)) {
        if (tab) {
          tab.opener = null;
          tab.location.replace(url);
        } else {
          window.open(url, "_blank", "noopener");
        }
      } else {
        if (tab) {
          tab.close();
        }
        alert(T.link_unresolved || "This link could not be resolved.");
      }
    }).catch(() => {
      if (tab) {
        tab.close();
      }
    });
  }
  function openLinkWidget() {
    if (typeof window.LinkWidget !== "function") return false;
    editor.chain().extendMarkRange("link").run();
    let { from: from, to: to } = editor.state.selection;
    let current = editor.getAttributes("link");
    let text = from === to ? "" : editor.state.doc.textBetween(from, to, " ");
    linkWidgetRange = { F: from, T: to, C: text };
    bubbleEl.classList.remove("open");
    if (!linkWidget) {
      linkWidget = new window.LinkWidget({
        modalId: "link-widget-modal-tiptap",
        defaultTarget: "",
        features: {},
        onInsert: applyLinkWidget,
      });
    }
    linkWidget.open({
      href: current.href || "",
      text: text,
      title: current.title || "",
      target: current.target || "",
      rel: current.rel || "",
      cssClass: current.class || "",
      style: current.style || "",
    });
    return true;
  }
  function applyLinkWidget(link) {
    let range = linkWidgetRange;
    if (!range || !editor) return;
    linkWidgetRange = null;
    if (range.img != null) {
      linkImagePos = null;
      setImageAttrs(range.img, {
        href: safeHref(link.href),
        target: link.target || null,
        rel: link.rel || null,
        linkTitle: link.title || null,
        linkClass: link.cssClass || null,
        linkStyle: link.style || null,
      });
      return;
    }
    let attrs = {
      href: link.href,
      target: link.target || null,
      rel: link.rel || null,
      class: link.cssClass || null,
      title: link.title || null,
      style: link.style || null,
    };
    let text = link.text || range.C || link.href;
    let chain = editor.chain().focus().setTextSelection({ from: range.F, to: range.T });
    if (range.F === range.T || text !== range.C) {
      chain.insertContentAt({
        from: range.F,
        to: range.T,
      }, { type: "text", text: text, marks: [{ type: "link", attrs: attrs }] });
    } else {
      chain.setLink(attrs);
    }
    chain.run();
    refresh();
  }
  // position of the image whose link is being edited, else null
  let linkImagePos = null;
  function selectedImage() {
    let selection = editor.state.selection;
    return selection.node && selection.node.type.name === "image" ? { pos: selection.from, node: selection.node } : null;
  }
  function setImageAttrs(pos, attrs) {
    editor.chain().focus().setNodeSelection(pos).updateAttributes("image", attrs).run();
    refresh();
  }
  function openImageLink(image) {
    let href = image.node.attrs.href || "";
    if (typeof window.LinkWidget === "function") {
      linkWidgetRange = { img: image.pos };
      bubbleEl.classList.remove("open");
      if (!linkWidget) {
        linkWidget = new window.LinkWidget({
          modalId: "link-widget-modal-tiptap",
          defaultTarget: "",
          features: {},
          onInsert: applyLinkWidget,
        });
      }
      linkWidget.open({
        href: href,
        text: "",
        title: image.node.attrs.linkTitle || "",
        target: image.node.attrs.target || "",
        rel: image.node.attrs.rel || "",
        cssClass: image.node.attrs.linkClass || "",
        style: image.node.attrs.linkStyle || "",
      });
      return;
    }
    linkImagePos = image.pos;
    bubbleEl.classList.remove("open");
    linkEl.classList.add("open");
    let input = linkEl.querySelector(".ev-le-input");
    input.value = href || "https://";
    linkEl.querySelector(".ev-le-remove").style.display = href ? "" : "none";
    let selected = document.querySelector(".ev-img-wrap.ProseMirror-selectednode");
    let rect = selected ? selected.getBoundingClientRect() : null;
    let width = linkEl.offsetWidth;
    let height = linkEl.offsetHeight;
    let left = rect ? rect.left : innerWidth / 2 - width / 2;
    let top = rect ? rect.bottom + 8 : 120;
    left = Math.min(Math.max(8, left), innerWidth - width - 8);
    if (top + height > innerHeight - 12) {
      top = Math.max(12, (rect ? rect.top : top) - height - 8);
    }
    linkEl.style.left = left + "px";
    linkEl.style.top = Math.max(8, top) + "px";
    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
  }
  function setLink() {
    let image = selectedImage();
    if (image) return openImageLink(image);
    linkImagePos = null;
    if (openLinkWidget()) return;
    let current = editor.getAttributes("link").href || "";
    let rect = selectionRect();
    bubbleEl.classList.remove("open");
    linkEl.classList.add("open");
    let input = linkEl.querySelector(".ev-le-input");
    input.value = current || "https://";
    linkEl.querySelector(".ev-le-remove").style.display = current ? "" : "none";
    let width = linkEl.offsetWidth;
    let height = linkEl.offsetHeight;
    let left = rect ? rect.left : innerWidth / 2 - width / 2;
    let top = rect ? rect.bottom + 8 : 120;
    left = Math.min(Math.max(Math.max(8, mount.getBoundingClientRect().left), left), innerWidth - width - 8);
    if (rect && top + height > innerHeight - 12) {
      top = Math.max(12, rect.top - height - 8);
    }
    linkEl.style.left = left + "px";
    linkEl.style.top = Math.max(8, top) + "px";
    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
  }
  linkEl.addEventListener("click", (event) => {
    let button = event.target.closest("button");
    if (button) {
      if (button.classList.contains("ev-le-apply")) {
        applyLinkInput();
      } else {
        if (button.classList.contains("ev-le-remove")) {
          unlink();
        }
      }
    }
  });
  linkEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyLinkInput();
    } else {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLinkPopover();
        editor.commands.focus();
      }
    }
  });
  document.addEventListener("mousedown", (event) => {
    if (linkEl.classList.contains("open") && !linkEl.contains(event.target) && !bubbleEl.contains(event.target)) {
      closeLinkPopover();
    }
  });

  /* ----- List type conversion ----- */
  function convertCurrentList(targetTypeName) {
    if (!editor) return false
    const { state, view } = editor, { $from } = state.selection
    const ALL_LISTS = new Set(['bulletList', 'orderedList', 'taskList'])
    const tgtSchema = state.schema.nodes[targetTypeName]; if (!tgtSchema) return false
    for (let d = $from.depth; d > 0; d--) {
      const node = $from.node(d)
      if (!ALL_LISTS.has(node.type.name) || node.type.name === targetTypeName) continue
      const listPos = $from.before(d)
      if (targetTypeName === 'taskList') {
        const { taskList, taskItem, paragraph } = state.schema.nodes
        function toTask(li) {
          const children = []
          li.forEach(ch => {
            if (ch.type.name === 'paragraph') children.push(ch)
            else if (ALL_LISTS.has(ch.type.name)) {
              const nested = []; ch.forEach(nli => nested.push(toTask(nli)))
              children.push(taskList.create(null, nested))
            }
          })
          return taskItem.create({ state: 'todo', checked: false }, children.length ? children : [paragraph.create()])
        }
        const items = []; node.forEach(li => items.push(toTask(li)))
        view.dispatch(state.tr.replaceWith(listPos, listPos + node.nodeSize, taskList.create(null, items)))
      } else {
        const { listItem, paragraph } = state.schema.nodes
        function toLi(srcItem) {
          const children = []
          srcItem.forEach(ch => {
            if (ch.type.name === 'paragraph') children.push(ch)
            else if (ALL_LISTS.has(ch.type.name)) {
              const nested = []; ch.forEach(nItem => nested.push(toLi(nItem)))
              children.push(tgtSchema.create(null, nested))
            }
          })
          return listItem.create(null, children.length ? children : [paragraph.create()])
        }
        const items = []; node.forEach(li => items.push(toLi(li)))
        view.dispatch(state.tr.replaceWith(listPos, listPos + node.nodeSize, tgtSchema.create(null, items)))
      }
      return true
    }
    return false
  }
  function exec(cmd, btnEl) {
    if (!editor) return;
    let c = editor.chain().focus();
    switch (cmd) {
      case "bold":
        c.toggleBold().run();
        break;
      case "italic":
        c.toggleItalic().run();
        break;
      case "underline":
        c.toggleUnderline().run();
        break;
      case "strike":
        c.toggleStrike().run();
        break;
      case "code":
        c.toggleCode().run();
        break;
      case "codeBlock":
        c.toggleCodeBlock().run();
        break;
      case "bulletList":
        if (!convertCurrentList("bulletList")) {
          c.toggleBulletList().run();
        }
        break;
      case "orderedList":
        if (!convertCurrentList("orderedList")) {
          c.toggleOrderedList().run();
        }
        break;
      case "taskList":
        if (!convertCurrentList("taskList")) {
          c.toggleTaskList().run();
        }
        break;
      case "clear":
        c.unsetAllMarks().run();
        break;
      case "setH1":
        c.toggleHeading({ level: 1 }).run();
        break;
      case "setH2":
        c.toggleHeading({ level: 2 }).run();
        break;
      case "setH3":
        c.toggleHeading({ level: 3 }).run();
        break;
      case "setParagraph":
        c.setParagraph().run();
        break;
      case "undo":
        c.undo().run();
        break;
      case "redo":
        c.redo().run();
        break;
      case "openLink": {
        let href = editor.getAttributes("link").href;
        if (href) {
          followLink(href);
        }
        return;
      }
      case "unlink":
        unlink();
        return;
      case "link":
        setLink();
        return;
      case "anchor":
        openAnchor();
        return;
      case "image":
        openImageMenu();
        return;
      case "emoji":
        openEmojiMenu();
        return;
      case "hlPalette":
        openPalette(btnEl, "hl");
        return;
      case "colorPalette":
        openPalette(btnEl, "color");
        return;
      case "insertMenu":
        openInsertMenu();
        return;
      case "exportMenu":
        openExportMenu();
        return;
      case "importMenu":
        openImportModal();
        return;
    }
    refresh();
  }
  function refresh() {
    if (editor) {
      updateToolbar();
      updateBubble();
      updateTableTools();
      refreshAnchorButton();
    }
  }
  function updateToolbar() {
    toolbarEl.querySelectorAll(".ev-tb-btn[data-cmd]").forEach((b) => {
      let cmd = b.dataset.cmd;
      let m = {
        bold: "bold",
        italic: "italic",
        underline: "underline",
        strike: "strike",
        code: "code",
        codeBlock: "codeBlock",
        bulletList: "bulletList",
        orderedList: "orderedList",
        taskList: "taskList",
        link: "link",
      }[cmd];
      if (m) {
        b.classList.toggle("active", editor.isActive(m));
      } else {
        if (cmd === "setH1") {
          b.classList.toggle("active", editor.isActive("heading", { level: 1 }));
        } else {
          if (cmd === "setH2") {
            b.classList.toggle("active", editor.isActive("heading", { level: 2 }));
          } else {
            if (cmd === "setH3") {
              b.classList.toggle("active", editor.isActive("heading", { level: 3 }));
            } else {
              if (cmd === "setParagraph") {
                b.classList.toggle("active", !editor.isActive("heading") && !editor.isActive("codeBlock"));
              }
            }
          }
        }
      }
    });
  }
  function selectionRect() {
    const s = window.getSelection(); let rect = null
    if (s && s.rangeCount) rect = s.getRangeAt(0).getBoundingClientRect()
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      try {
        const { from, to } = editor.state.selection
        const a = editor.view.coordsAtPos(from), b = editor.view.coordsAtPos(to)
        rect = { left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom), width: Math.abs(b.left - a.left), height: b.bottom - a.top }
      } catch (_) {}
    }
    return rect
  }
  function updateBubble() {
    let { empty } = editor.state.selection;
    let onLink = editor.isActive("link");
    if (empty && !onLink || !editor.isFocused || editor.isActive("codeBlock") || editor.isActive("gallery") || slashEl.classList.contains("open") || linkEl.classList.contains("open")) {
      bubbleEl.classList.remove("open");
      return;
    }
    let rect = selectionRect();
    if (!rect) {
      bubbleEl.classList.remove("open");
      return;
    }
    bubbleEl.classList.add("open");
    bubbleEl.classList.toggle("linkonly", !!(empty && onLink));
    let href = onLink && editor.getAttributes("link").href || "";
    let linkInfo = bubbleEl.querySelector(".ev-bb-linkinfo");
    let linkSeparator = bubbleEl.querySelector(".ev-bb-linksep");
    if (linkInfo) {
      linkInfo.style.display = href ? "flex" : "none";
      let urlLink = linkInfo.querySelector(".ev-bb-url");
      urlLink.href = href || "#";
      urlLink.onclick = /\[(?:[a-z0-9_]+:\d+|wblink\d+)\]/i.test(href) ? (e) => {
        e.preventDefault();
        followLink(href);
      } : null;
      urlLink.title = href;
      urlLink.textContent = href.length > 52 ? href.slice(0, 50) + "…" : href;
    }
    if (linkSeparator) {
      linkSeparator.style.display = href ? "" : "none";
    }
    let bw = bubbleEl.offsetWidth;
    let bh = bubbleEl.offsetHeight;
    let left = empty && onLink ? rect.left - 8 : rect.left + rect.width / 2 - bw / 2;
    let top = rect.top - bh - 8;
    if (top < 8) {
      top = rect.bottom + 8;
    }
    left = Math.min(Math.max(Math.max(8, mount.getBoundingClientRect().left), left), innerWidth - bw - 8);
    bubbleEl.style.left = left + "px";
    bubbleEl.style.top = top + "px";
    bubbleEl.querySelectorAll(".ev-bb-btn[data-cmd]").forEach((b) => {
      let m = {
        bold: "bold",
        italic: "italic",
        underline: "underline",
        strike: "strike",
        code: "code",
        link: "link",
      }[b.dataset.cmd];
      if (m) {
        b.classList.toggle("active", editor.isActive(m));
      }
    });
  }
  function closestTable() {
    try {
      const { from } = editor.state.selection; let dom = editor.view.domAtPos(from).node
      if (dom && dom.nodeType === 3) dom = dom.parentNode
      while (dom && dom !== editor.view.dom) { if (dom.nodeName === 'TABLE') return dom; dom = dom.parentNode }
    } catch (_) {}
    return null
  }
  function updateTableTools() {
    if (!editor.isActive('table') || !editor.isFocused) { ttoolsEl.classList.remove('open'); return }
    const t = closestTable(); if (!t) { ttoolsEl.classList.remove('open'); return }
    const r = t.getBoundingClientRect()
    ttoolsEl.classList.add('open')
    const w = ttoolsEl.offsetWidth
    let left = r.left, top = r.top - ttoolsEl.offsetHeight - 8
    if (top < 8) top = r.bottom + 8
    left = Math.min(Math.max(8, left), innerWidth - w - 8)
    ttoolsEl.style.left = left + 'px'; ttoolsEl.style.top = top + 'px'
  }
  toolbarEl.addEventListener("mousedown", (e) => {
    if (e.target.closest("[data-cmd]")) {
      e.preventDefault();
    }
  });
  toolbarEl.addEventListener("click", (e) => {
    let b = e.target.closest("[data-cmd]");
    if (b) {
      exec(b.dataset.cmd, b);
    }
  });
  if (blockSel) {
    blockSel.addEventListener("mousedown", () => editor && editor.commands.focus());
    blockSel.addEventListener("change", (e) => {
      let v = e.target.value;
      let c = editor.chain().focus();
      if (v === "p") {
        c.setParagraph().run();
      } else {
        c.setHeading({ level: +v[1] }).run();
      }
      refresh();
    });
  }
  bubbleEl.addEventListener("mousedown", (e) => e.preventDefault());
  bubbleEl.addEventListener("click", (e) => {
    let b = e.target.closest("[data-cmd]");
    if (b) {
      exec(b.dataset.cmd, b);
    }
  });
  ttoolsEl.addEventListener("mousedown", (e) => e.preventDefault());
  ttoolsEl.addEventListener("click", (e) => {
    let b = e.target.closest("[data-t]");
    if (!b) return;
    let cmd = b.dataset.t;
    if (cmd === "moveRowUp") {
      moveTableRow(editor, -1);
      refresh();
      return;
    }
    if (cmd === "moveRowDown") {
      moveTableRow(editor, 1);
      refresh();
      return;
    }
    if (cmd === "moveColLeft") {
      moveTableColumn(editor, -1);
      refresh();
      return;
    }
    if (cmd === "moveColRight") {
      moveTableColumn(editor, 1);
      refresh();
      return;
    }
    if (cmd === "cellBgPicker") {
      openCpicker(b);
      return;
    }
    editor.chain().focus()[cmd]().run();
    refresh();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      modalEl.classList.remove("open");
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && editor && editor.isFocused) {
      e.preventDefault();
      setLink();
    }
  });
  addEventListener("scroll", () => {
    if (editor) {
      updateBubble();
      updateTableTools();
    }
  }, true);
  addEventListener("resize", () => editor && refresh());

  /* ----- Import modal logic ----- */
  let importMode = 'paste-html'
  const importTA    = document.getElementById(editorId + '_importTA')
  const importDZ    = document.getElementById(editorId + '_importDZ')
  const importApply = document.getElementById(editorId + '_importApply')
  const importClose = document.getElementById(editorId + '_importClose')
  function setImportMode(mode) {
    importMode = mode
    importModalEl.querySelectorAll('.ev-import-tab').forEach(t =>
      t.classList.toggle('active', t.dataset.mode === mode))
    const isPaste = mode.startsWith('paste')
    importTA.style.display  = isPaste ? '' : 'none'
    importDZ.style.display  = isPaste ? 'none' : ''
    importApply.style.display = isPaste ? '' : 'none'
    importTA.placeholder = mode === 'paste-html' ? T.import_ph_html : T.import_ph_md
  }
  function openImportModal() {
    importModalEl.classList.add('open')
    setImportMode('paste-html')
    importTA.value = ''
    setTimeout(() => importTA.focus(), 50)
  }
  importModalEl.querySelectorAll(".ev-import-tab").forEach((tab) => tab.addEventListener("click", () => setImportMode(tab.dataset.mode)));
  importClose.addEventListener("click", () => importModalEl.classList.remove("open"));
  importModalEl.addEventListener("mousedown", (e) => {
    if (e.target === importModalEl) {
      importModalEl.classList.remove("open");
    }
  });
  importApply.addEventListener("click", () => {
    if (importTA.value.trim()) {
      importString(importTA.value, importMode === "paste-md");
      importTA.value = "";
    }
    importModalEl.classList.remove("open");
  });
  ["dragover", "dragenter"].forEach((ev) => importDZ.addEventListener(ev, (e) => {
    e.preventDefault();
    importDZ.classList.add("active");
  }));
  ["dragleave"].forEach((ev) => importDZ.addEventListener(ev, () => importDZ.classList.remove("active")));
  importDZ.addEventListener("drop", (e) => {
    e.preventDefault();
    importDZ.classList.remove("active");
    let f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) {
      importFile(f);
      importModalEl.classList.remove("open");
    }
  });
  function importFile(file) {
    const reader = new FileReader()
    reader.onload = () => {
      let html = reader.result
      if (file.name.endsWith('.md')) {
        // Basic MD → HTML via marked (loaded separately as standalone file)
        if (typeof window.marked !== 'undefined') {
          html = window.marked.parse(html)
        } else {
          // Minimal fallback: headings + paragraphs only
          html = html
            .replace(/^### (.+)$/gm, '<h3>$1</h3>')
            .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
            .replace(/^# (.+)$/gm,   '<h1>$1</h1>')
            .replace(/\n\n+/g, '</p><p>')
          html = '<p>' + html + '</p>'
        }
      }
      // Sanitize / clean HTML
      html = cleanHtml(html)
      editor.commands.setContent(html, true)
    }
    reader.readAsText(file, 'utf-8')
  }
  function importString(text, asMarkdown) {
    let html = text.trim()
    if (!html) return
    // Use explicit mode flag; fall back to content-sniff only when undefined
    const treatAsMd = asMarkdown === true ||
      (asMarkdown !== false && !/^\s*</.test(html) && !/<[a-z][a-z0-9]*[\s/>]/i.test(html))
    if (treatAsMd) {
      if (window.marked && window.marked.parse) {
        html = window.marked.parse(html)           // marked v4+
      } else if (typeof window.marked === 'function') {
        html = window.marked(html)                  // marked v1-3 compat
      } else {
        // minimal fallback if marked not loaded
        html = html
          .replace(/```[\s\S]*?```/g, m => '<pre><code>' + m.slice(m.indexOf('\n') + 1, -3) + '</code></pre>')
          .replace(/`([^`]+)`/g, '<code>$1</code>')
          .replace(/^### (.+)$/gm, '<h3>$1</h3>')
          .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
          .replace(/^# (.+)$/gm,   '<h1>$1</h1>')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g,    '<em>$1</em>')
          .replace(/\n\n+/g, '</p><p>')
        html = '<p>' + html + '</p>'
      }
    }
    html = cleanHtml(html)
    editor.commands.insertContent(html)
    editor.commands.focus()
  }
  mount.addEventListener("drop", (e) => {
    let files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    let f = files[0];
    if (f.name.endsWith(".md") || f.name.endsWith(".html") || f.name.endsWith(".htm")) {
      e.preventDefault();
      e.stopPropagation();
      importFile(f);
    }
  });
  refresh();
  return editor;
}
