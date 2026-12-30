# TipTap Editor — Changelog

All notable changes to `modules/tiptap_editor` are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.7.2] - 2026-12-30

### Changed

- Tables now wear the colours of the toggle: a grey head row, white rows, every other one a
  little grey, and no space below the text in a cell. A template sets its own with
  `--wbce-table-*` (see `assets/prose.css`).
- The content of a toggle has a white background on the published page.
- Code blocks on the published page show the language at the right edge; the copy button
  appears to the left of it.

### Fixed

- A table head could be unreadable: a template with a dark head left its light text on the
  light background of the module.
- A template's `figure` margin no longer opens gaps between the rows of a gallery.

## [1.7.1] - 2026-12-30

### Changed

- The hint "Type / for commands" is shown only while the whole editor is empty, no longer on
  every empty line.
- Several selected blocks are moved together when one of them is dragged.
- A clearer icon for the code block, in the toolbar and in the `/` menu.

### Fixed

- The six dots for moving a block were hard to catch: they vanished in the gap between text
  and dots. Now they reach up to the text, stay for a moment when the pointer leaves the
  editor, and stay in place while the mouse button is down.
- A dragged block could be copied instead of moved, and the page scrolled away as soon as the
  pointer came within 100 pixels of the window's edge.
- Blocks narrower than about 70 pixels, small images for example, had no dots.

---

## [1.7.0] - 2026-12-29

### Added

- Galleries take images from the clipboard: a button "Paste", and Ctrl+V while the gallery
  has the focus, which also takes copied image files. Without https the browser refuses the
  button; the gallery then asks for Ctrl+V.
- Pasted SVG code (from Affinity, for example) becomes an image, in the text and in
  galleries. It is cleaned, and a missing `xmlns`, size or `viewBox` is added. In code, and
  with Ctrl+Shift+V, it stays text.
- Every SVG that is uploaded is cleaned on the server (core class `MediaSvg`): script,
  embedded HTML and event attributes are removed; a broken file is refused.

### Fixed

- With the backend theme "Argos Reloaded" many buttons were far too wide and in capitals:
  the menu of a link, emojis, table tools, colours, image and import dialog, galleries.
- Table tools: the delete buttons are red only while pointed at, whatever the theme.

---

## [1.6.1] - 2026-12-28

### Changed

- PageTree and FileTree show page visibility with the icons of WBCE 1.7.0: a shape and a
  colour of its own for public, hidden, registered, private, none and deleted.
- The editor addresses its scripts and style sheets with their change time instead of a
  hand-raised `?v=` number.

### Fixed

- After an update, browsers could go on using the old `filetree.css` in the editor.
- README: requirements and installation added; what it says about images is up to date.

---

## [1.6.0] - 2026-12-26

### Added

- Image galleries: `/gallery` in an empty line. Images come from the computer (button or
  drag and drop, several at once) or from the media library; they can be sorted, renamed,
  given an alternative text and a description, and edited with the media library's image
  editor, the image and its square thumbnail separately and always from the original.
  Taking out an image or the whole gallery can be undone from the message that appears.
- Every gallery has its own arrangement (grid, large first image, rows, masonry), number
  of columns and place for the descriptions. On the published page the images open in
  `include/litebox`; `gallery.css` and `gallery-front.js` are loaded by themselves.
- Galleries are offered only to users with the right to upload; others see the ones in the
  text and can change their order and texts. Markdown export writes a gallery as images.
- `gallery.php` and `GalleryFiles.php`: images are kept per section in `media/tiptap/sid_<section_id>/`
  in three versions: `name__original`, `name` and `name_thmb`. Files picked from the
  media library are copied, never changed. Images nothing uses any more are removed
  after a day at the earliest, into the media library's trash if it is on.
- `tiptap_instance()` takes a section id as its last parameter, `WysiwygEditor` the
  option `section_id`; without it the section being edited counts.

### Changed

- Files are picked through the core's `include/MediaPicker` instead of the module's own
  elFinder popup. Needs the MediaPicker of WBCE 1.7.0; without it the media entries are
  left out. The option `mediaUrl` of `WbceTiptap.init()` is gone.

### Fixed

- Code blocks on the published page had no colours when the Asset Optimizer was on:
  `prose.js` did not find highlight.js from its own address in `cache/assets/`. It now
  looks for the root of the installation the way `filetree.js` does.

---

## [1.5.0] - 2026-12-22

### FileTree and PageTree

- New file icons: source and text files share one shape in the colours of the language
  picker; SQL, Markdown, `.htaccess`, SVG, archives and images have their own, and each
  pixel image format its own colour. `.twig`, `.htt`, `.ini`, `.xml`, `.yml` and other
  extensions are recognised.
- Folders are brown-orange: drawn open when entries follow below them, closed and in a
  more muted tone when not.
- A name without an extension or slash is a folder only when entries follow below it,
  else a file (`LICENSE`, `README`).
- In page trees every row, subpages or not, has the icon of its visibility; the separate
  group icon is gone. Top-level pages are bold only when they have subpages.
- A page tree indented with spaces or tabs gets connector lines.
- `{DE}`, `{EN}` … show the flag from `/languages/` at the end of the row.
- The menu-link icon is orange, and PageTree has a new symbol in the menus and on its
  source view.
- The dark scheme covers both kinds of tree (`--wbce-tree-*` variables).
- Fixed: file trees showed a folder for files with an extension they did not know, such
  as `logo.png`.

### Added

- Link previews: a web link can be a large card, a compact card, a link with the page's
  title or a plain address, and can be switched at any time. An address pasted into an
  empty line becomes a large card; YouTube videos play in place after a click.
- Posts on X become a text card with author and text (through X's oEmbed service).
- `unfurl.php` reads title, description and picture of a page, guarded against requests
  to internal addresses. Preview pictures are copied to `media/unfurl/`.
- Callouts, toggles, task lists, figures, date chips, trees, code blocks and link cards
  get their styles and scripts on the published page by themselves, whatever module
  prints them: the editor marks them (`data-wbce-tiptap`) and the core asks for the
  assets (`WysiwygEditor::frontendAssets()`, needs the matching WBCE core).
- A template can replace any frontend file, or add to a stylesheet with
  `<name>_overrides.css`.
- The source of the editor bundle is in `build/`, with the script that builds
  `assets/tiptap.bundle.js`.

### Fixed

- The Markdown export stopped with an error when an image had a caption.

### Changed

- The styles of TipTap's own constructs, code blocks and syntax colours included, moved
  from `prose.css` to `content.css`; `prose.css` is typography only.
  `tiptap_prose_stylesheets()` returns both. Who links `prose.css` with a `<link>` of
  their own still gets `content.css` for marked content; content saved before this
  release has no mark yet and needs it linked as well.
- Syntax colours in the editor and on the page now follow the light "wbce-day" theme of
  the CodeMirror_Config module, per language. It is a fixed copy: nothing is read from
  that module, and the code boxes stay light. highlight.js splits code differently from
  CodeMirror, so single words can still differ.
- Code colours moved into `assets/code-colorize.css`, built on `--wbce-code-*` variables.
  A template switches to dark code blocks or to the former colours with an empty file
  `code-colorize-dark` or `code-colorize-classic` in its `modules/tiptap_editor/`, and
  sets own values in `code-colorize-custom.css` there. This applies in the editor too.
- Names, properties, method calls and operators in JavaScript, PHP and Twig blocks are
  coloured too (`assets/code-tokens.js`), in the editor and on the page.
- JavaScript code blocks are labelled "JS", on the page and in the editor's language
  picker.
- Twig code blocks are coloured on the published page too, with the same rules as in the
  editor. They stayed plain before.
- The language badge of an HTML code block said "XML" on the published page.

## [1.4.0] - 2026-12-22

### Added

- The image dialog has a *Source* field with a button for the media library, and
  *Width* / *Height* with a lock that keeps the proportions. With the lock open the
  image can get a ratio of its own (`width`, `height` and an `aspect-ratio` style).

### Fixed

- The backend theme no longer pushes the buttons of the image dialog out of line.

## [1.3.0] - 2026-12-22

### Added

- Pasted and dropped PNG and JPEG images are stored as WebP (the original is kept
  when the conversion is not possible; GIF and SVG stay as they are).
- Images inside pasted HTML that carry their data with them (`data:` URI) are
  uploaded to `media/pasted/` too.

### Changed

- The `</>` button in the main toolbar now turns the current block into a code block
  (and back). Inline code stays available in the selection toolbar and via Ctrl+E.
- Code in the editor uses the same font and size as the published page (Proggy, when
  the CodeMirror_Config module is installed).

### Fixed

- The "Code …" hint of an empty code block sits at the caret instead of in the top
  left corner of the box.
- A failed image upload was silent and embedded the picture as Base64 code in the
  text. It now shows the reason and inserts nothing.

### Security

- Uploading from the editor now needs the *media upload* right (`media_upload`), like
  uploading in the media library. Before, any logged-in user could do it.

## [1.2.0] - 2026-12-21

### Added
- **Alt, title and caption for images.** A pencil button on every image (and Ctrl+Alt+I on a selected one)
  opens a MicroModal dialog (`include/micromodal`, same look as the link dialog) with *Alternative text*,
  *Title* and *Description*. The description is a caption under the picture with **bold**, *italic* and
  `<>` code (Ctrl+E; for variables and file names); Enter = line break, Ctrl+Enter = apply. It is stored as
  `<figure class="ev-figure"><img alt title><figcaption>…</figcaption></figure>`; a linked image keeps its
  link inside the figure (`<figure><a><img></a><figcaption>`). Without a caption the image stays a plain
  `<img>` as before, so existing content is unchanged. The caption is shown under the image in the editor,
  `prose.css` styles it on the published page (as wide as the picture, wraps at that width), and the
  Markdown export writes `![](src)` (alt text and title are not exported) plus the caption as a line below (code as backticks).
- **Anchors.** Toolbar button, `/anchor` insert-menu entry and popover (suggested name, validation,
  duplicate check, copy `#name`, remove) set an `id` on headings 1–3, paragraphs, quotes, callouts,
  toggles, code blocks and tables. Duplicate ids (paste, copy) are removed automatically.
  The editor shows `# name` next to anchored blocks. `prose.css`: `scroll-margin-top` via
  `--wbce-anchor-offset` for linking under a sticky header.
- **Images can be linked.** An image is a block, so the link mark could not reach it: Ctrl+K / the link
  button did nothing on a selected image. The image now carries `href`, `target` and `rel` of its own and
  is stored as `<a href="…"><img …></a>` (existing linked images are read back correctly). The link
  popover (or the LinkWidget page picker, where available) opens for a selected image; a linked image
  shows its target at the bottom left in the editor. Markdown export writes `[![](src)](href)`.
- **Toggle: open on load, and removable.** Each toggle has a checkbox in its title bar (stored as `open` on
  `<details>`: the toggle starts open on the page) and a remove button (asks first when the toggle holds
  text; Ctrl+Z restores it). Until now a toggle could not be deleted at all.
- Texts for all of the above in `languages/EN.php` and `DE.php`.

### Changed
- **Toggles keep `open`.** 1.1.0 saved toggles without `open`; now the checkbox decides whether a toggle
  starts open on the published page. The docs_section and DynamicFields modules stopped stripping
  the attribute too, in versions released after their current ones (docs_section 1.1.0, DynamicFields 2.0.0).
- **Code font on the published page.** `tiptap_frontend_assets()` queues `Proggy.woff` of the
  CodeMirror_Config module through `I::insertFont()` (AssetQueue writes the self-hosted `@font-face`; nothing
  is skipped when that module is missing). `prose.css` puts it first in the code stack for inline code and
  code blocks, via `--wbce-code-font`, which a template can override. `pre code` now inherits the
  block's font even where a template styles bare `code`.
- On the published page the copy button of a code block now sits on the same line as the language badge
  (same top and height) instead of above it.
- The module now also loads the core `include/micromodal` plugin when it is present (optional; the image
  dialog falls back to its own handling without it).

### Fixed
- **Link dialog fields are no longer lost.** The inline-style field of the LinkWidget was switched off and the
  link mark had no `style` attribute; editing a link dropped its style. Links now keep href, target, rel,
  class, title and style; a linked image keeps the same fields (`<a class="…" title="…" style="…"><img></a>`).
- **Code blocks on the published page were unreadable in some templates.** `prose.css` made the code box
  light but never set a text colour, so it inherited one from the template. A template that styles `pre`
  as a dark box (light text) left everything highlight.js does not colour — operators, punctuation,
  a whole block of an unknown language — almost invisible. `.wbce-prose pre` now sets its own colour.
- **HTT code blocks were not highlighted on the published page.** The language exists in the editor bundle
  but not in the highlight.js copy that `prose.js` loads from MarkdownWbce. `prose.js` now registers `htt`
  (template comments, tags, variables with filters; the HTML in between as `xml`) unless a definition is
  already present. Template variables inside HTML attribute values are coloured more coarsely than in
  the editor.

---

## [1.1.0] - 2026-12-20

### Added
- **`precheck.php`**: the installer now refuses the module on WBCE older than 1.7.0, PHP older
  than 8.1 or without the `fileinfo` extension, and says which check failed.
- File header (package, author, copyright, license, link, requirements) in every PHP, CSS and
  JS file of the module.
- **Proper i18n.** All texts now live in `languages/<CODE>.php` (EN and DE) instead of a table
  inside the bundle. Other languages are added by copying a file; missing keys fall back to
  English. Tooltips that were hard-coded in English (inline code, lists, link, image, emoji,
  undo/redo, Export) and the error messages of `upload.php` / `resolve_link.php` are
  translated too. Non-English language files carry `$module_name` and `$module_description`.
- **Per-template styling of the published page.** `templates/<template>/modules/tiptap_editor/prose.css`
  replaces the module's `prose.css`; `prose_overrides.css` is loaded after whichever
  `prose.css` is active. New helpers `tiptap_prose_stylesheets()` and
  `tiptap_frontend_assets()` in `include.php`.
- Callouts in four colours (green, red, yellow, blue) chosen from a dropdown.
- Code languages JavaScript and HTT (LayoutParser templates).
- Tabler Icons (MIT), which the toolbar and menu icons are taken from, are now listed in the
  README's license table.

### Changed
- Main toolbar: the bold, italic, underline, strike, highlight and text-colour buttons are
  gone (they are in the inline toolbar); new undo/redo icons.
- `LICENSE.md` lists the module's and all bundled components' licenses; the separate `LICENSE`
  file is removed (the GPL v2 text comes with WBCE CMS).
- Module description in `info.php`: "TipTap based WYSIWYG-Editor. See README file for details."
- Toggles are saved without `open` and start closed on the published page; the editor
  still opens them on load.
- Language and callout colour pickers use the core `wbeSelect` widget when available.
- No grey placeholder hint inside list items, quotes and toggle bodies.

## [1.0.8] - 2026-09-13

### Changed
- **No more CDN for frontend highlighting.** `prose.js` used to fetch highlight.js
  from cdnjs on every published page carrying a code block - an external request,
  and no colours at all on an installation without internet access, even though
  the editor's own highlighting has always been part of `tiptap.bundle.js`. It now
  loads `modules/MarkdownWbce/layout/vendor/hljs/highlight.min.js` (v11.9.0,
  BSD-3-Clause): MarkdownWbce ships with WBCE and already self-hosts that library,
  so an installation keeps one copy and one version of it, shared by rendered
  Markdown documents and TipTap sections alike. An already loaded `window.hljs`
  wins, so nothing is fetched twice; the URL is derived from `prose.js`'s own
  `src`; without MarkdownWbce code blocks stay uncoloured, while the language
  badge and the copy button keep working.

### Added
- `README.md` - purpose and use cases, the three entry points, frontend
  rendering, tree syntax, images, stored format, files, author, licences.
- Module licence stated as GNU GPL2 (`info.php`); the bundled libraries and their
  own licences are listed in the README.

---

## [1.0.7] — 2026-09-12

### Added
- **Inline marker `{menulink}`** (`assets/filetree.js`, `assets/filetree.css`): unlike the
  visibility markers, which set the row's leading icon, an inline marker is replaced by
  its icon **exactly where it stands** — in the title, before or after it, or inside the
  comment. Works in FileTree and PageTree alike. The icon is drawn in `currentColor`
  and sized `1em`, so it takes the colour and size of the surrounding text.
- **The glyph 🔗 is the same marker as `{menulink}`** — type the emoji and it is
  replaced by the icon just the same (a trailing U+FE0F variation selector is
  swallowed too).
- Markers are driven by an `INLINE_ICONS` registry (token, `viewBox`, path, label and
  optional `glyph`); the match regex and the glyph lookup are built from it, so another
  inline icon or alias is one registry entry and nothing else.
- Text is still written as text nodes only (`writeText()`), never as HTML — tree content
  cannot inject markup. Folder detection ignores inline markers, so `Partner/ {menulink}`
  is still recognised as a group.

---

## [1.0.6] — 2026-09-12

### Fixed
- **PageTree: a space no longer starts a comment** (`assets/filetree.js`). Page titles
  contain spaces — "Über Mich" was rendered as the page "Über" with the comment "Mich".
  In a page tree the comment now starts only at an explicit `//`, `#` or `/*`; everything
  before it is the title, trailing blanks trimmed. FileTree behaviour is unchanged: there
  the first space after `name.ext` still begins the comment column.

---

## [1.0.4] — 2026-09-12

### Added
- **Page visibility markers in PageTree blocks** (`assets/filetree.js`,
  `assets/filetree.css`): a line may carry `{public}`, `{hidden}`, `{private}`,
  `{registered}` or `{none}` — WBCE's five page states — and the marker sets that
  row's icon, with the token itself stripped from the rendered name/comment
  (case-insensitive, anywhere in the line; right after the name reads best).
  A page **without** a marker renders as `public`, matching the page settings
  default; a group row (root level, or a name ending in `/`) keeps the PageTree
  group icon unless it carries a marker of its own, so a whole section can be
  marked private. The icon also gets the state as its `title` tooltip.
  Markers are recognised in **page** trees only — in a FileTree `{private}` stays
  literal text.
- The icons carry the same artwork and colours as the page settings dropdowns —
  copied from `include/wbeSelect/icons/<state>.svg` and inlined as data URIs
  (Iconify wrapper attributes dropped, only `viewBox` + `path` + `fill` kept),
  like every other icon in this stylesheet. Inlined deliberately rather than
  referenced: `filetree.css`/`filetree.js` are meant to be vendorable (see
  `modules/MarkdownWbce/layout/`), a relative path into another component's asset
  folder would break silently when either copy moves, and `background-image`
  URLs bypass AssetQueue's cache busting. If those icons are ever restyled,
  re-copy them into the stylesheet.

---

## [1.0.3] — 2026-09-12

### Added
- **Live preview for FileTree / PageTree inside the editor** — both nodes now have a
  node view (`WbceTreeNV` in `assets/tiptap.bundle.js`) instead of rendering as a bare
  `<pre>`: the rendered tree is shown while the caret is elsewhere, the editable source
  as soon as the selection enters the block (or while it is still empty). Clicking the
  preview puts the caret at the start of the source. Both children stay in the DOM —
  ProseMirror keeps owning its `contentDOM`, only visibility is swapped — and the stored
  HTML is unchanged (`<pre class="file-tree">` / `<pre class="page-tree">`).
- **`assets/filetree.js` is now a reusable renderer**: `WbceFileTree.render(text, opts)`
  returns a detached `.file-tree-container` (used by the node views), and
  `WbceFileTree.enhance(root)` does the DOM replacement for the frontend. `enhance()`
  skips anything inside a `.ProseMirror`, since replacing nodes under ProseMirror would
  corrupt its document mapping.
- **PageTree is rendered at all** — previously only `pre.file-tree` was ever turned into
  a visual tree, so a PageTree stayed raw ASCII with a badge everywhere. `enhance()` now
  handles `pre.page-tree` as well, with its own icons (`icon-page`, `icon-pagegroup` in
  `assets/filetree.css`); root-level entries and names ending in `/` count as groups.
- `include.php` loads `filetree.css` / `filetree.js` before the bundle, since the node
  views call the renderer while painting.

### Changed
- `modules/docs_section/view.php` and `modify.php` extend their asset gate from
  `file-tree` to `file-tree || page-tree`, so the frontend renders what the editor shows.

---

## [1.0.2] — 2026-09-12

### Added
- **Link info in the bubble toolbar** (`assets/tiptap.bundle.js`, `assets/editor.css`):
  placing the caret inside an existing link now opens the bubble toolbar (previously
  it only appeared for a non-empty selection) and shows the link's URL plus an
  **“Link öffnen” / “Open link”** button that opens the target in a new tab.
  The URL itself is clickable too; long URLs are truncated with the full value in
  the `title`. With a caret-only selection the bubble shows just the link tools
  (`.ev-bubble.linkonly`); with text selected it behaves exactly as before, with
  the link row appended when the selection carries a link mark.
  The row also carries an edit (pencil) and an unlink button.
  New language keys: `link_open`, `link_label`, `link_edit`, `link_del`, `link_apply`,
  `link_remove` (DE/EN).
- **Link edit panel** replaces `window.prompt()` for setting a link: a small popover
  (`.ev-linkedit`) with a URL field and **Übernehmen / Entfernen**, opened by the
  toolbar link button, the bubble's pencil and `Ctrl+K`. Enter applies, Escape closes,
  a click outside dismisses it; an emptied field removes the link.

### Fixed
- **Floating overlays were rendered below the admin chrome** (`assets/editor.css`):
  `wbce_flat_theme` uses `z-index: 2000` for `#sidebararea` and `3000` for
  `#headerarea`, so every `position: fixed` layer of the editor (bubble toolbar,
  slash/insert menus, colour pop-ups, table tools, date/emoji pickers, export modal)
  was partly hidden behind them. They now sit in a `3100`–`3200` band, keeping their
  previous stacking order among each other.
- **Bubble toolbar could slide under the sidebar**: the horizontal clamp used the
  viewport edge (`8px`); it now clamps to the left edge of the editor mount.

---

## [1.0.1] — 2026-08-01


### Fixed
- **Import modal z-index** — raised `.ev-modal` from `z-index: 120` to `300` so the dialog correctly layers above the sticky toolbar (`z-index: 200`).
- **Sticky toolbar offset — theme-aware** (`include.php`): the JS fallback value for `--ev-sticky-top` is now derived from `DEFAULT_THEME`.  
  `wbce_flat_theme` → `100px` fallback; all other themes → `-8px` (lets the auto-detection of fixed/sticky body children take over without an incorrect hardcoded offset).

### Changed (assets/prose.css)
- **Task list — 4-state frontend rendering** replaces the old single-checkbox style:
  - `todo` — empty white box with gray border
  - `doing` — blue box (`#ddf4ff`) with ▶ icon; text unchanged
  - `done` — green box (`#dafbe1`) with ✓ icon; text struck through, muted (`#636c76`)
  - `cancelled` — light-gray box with ✕ icon; text struck through, softer gray (`#8c959f`)
  - Native `<input type="checkbox">` hidden (`display: none`); state shown via `label > span` and `::before` pseudo-element; `pointer-events: none` throughout so the indicators are read-only on the frontend.

---

## [1.0.0] — 2026-07-22 (initial release)

### Core editor (`assets/tiptap.bundle.js`, `assets/editor.css`)

Built on **TipTap 2.27.2** with the following capabilities:

**Inline formatting**
- Bold, Italic, Underline, Strikethrough, Inline code
- Link (Ctrl+K, with autolink and link-on-paste)
- Text colour and highlight colour via palette popover
- Bubble toolbar on text selection for quick formatting

**Block types**
- Headings H1–H3, Normal text
- Bullet list, Ordered list
- Task list with **4 states**: `todo [ ]` · `doing [▶]` · `done [✓]` · `cancelled [✕]`  
  (click the checkbox in the editor to cycle states; supports nested sub-tasks via drag)
- Blockquote
- Code block with syntax highlighting via **lowlight** (registered languages: `plaintext`, `html`, `xml`, `css`, `php`, `sql`, `twig`, `ini`, `json`)
- Horizontal divider
- Table with floating toolbar (add/remove/move rows & columns, merge cells, cell background colour)
- Callout block
- DateTime chip (inline date+time node, click to edit)
- Toggle / collapsible block
- FileTree (renders a visual file-system tree from plain-text notation)
- PageTree (renders WBCE page hierarchy)
- Image (upload to `upload.php`, paste URL, or pick from elfinder media gallery)

**Slash commands & menus**
- `/` slash menu — filterable list of all block types
- `+` insert menu — same list accessible from the toolbar
- Keyboard shortcuts displayed in slash menu hints

**History**
- Undo / Redo buttons and keyboard shortcuts (Ctrl+Z / Ctrl+Y)

**Import / Export**
- Export as raw HTML or Markdown (copy or download)
- Import modal — paste HTML or Markdown, or drop a `.html` / `.md` file

**Sticky toolbar**
- `position: sticky` with `top: var(--ev-sticky-top, 0px)` so the toolbar stays visible when scrolling
- `--ev-sticky-top` set by JS at DOMContentLoaded by measuring the tallest fixed/sticky direct child of `<body>` (typically the WBCE admin navigation bar)

**Image upload**
- `upload.php` — FTAN-authenticated upload endpoint; returns JSON `{url}` or `{error}`
- Supports elfinder postMessage bridge for media gallery selection

**Emoji picker** — Unicode emoji insertion via toolbar button (☺) and `/emoji` slash command.
 - 11 browsable categories: Smileys, Gestures, Hearts, Symbols, Objects, Nature, Food, Travel, Activities, Arrows, Numbers
 - Keyword search across all categories
 - 7 "Zuletzt verwendet" slots persisted in `localStorage` (`ev-emoji-recent`); updated on every insert
 - Scrollable category area (220 px max-height) with thin scrollbar
 - Follows the existing picker pattern (`place()`, outside-click close, `editor.chain().focus().insertContent()`)


**WBCE integration**
- `include.php` exports `tiptap_instance()` and `show_wysiwyg_editor()` (WBCE WYSIWYG contract)
- Also registers `tiptap_editor_wysiwyg_render()` for the `WysiwygEditor` dispatcher
- elfinder media picker uses `elfinder_postmessage.php` (shared with PlainMDE, not the CKEditor-specific bridge)
- Hidden `<textarea>` kept in sync on every editor change — no manual flush needed for AJAX saves

### Frontend prose styles (`assets/prose.css`)

Scoped to `.wbce-prose` — a wrapper applied by `docs_section` and other modules on the frontend:

- GitHub-inspired typography (headings with border-bottom, paragraphs, inline code, links)
- Syntax highlighting colours for code blocks (via hljs classes — matches the editor theme exactly)
- Code block controls: floating language badge + copy button (appears on hover, clipboard API with `execCommand` fallback)
- Blockquote, HR, table, toggle/details, callout, DateTime chip
- FileTree and PageTree pixel-grid resets (prevents `prose.css` list margins from breaking connector lines)

### Frontend JS (`assets/prose.js`, `assets/filetree.js`)

- `prose.js` — loads highlight.js from cdnjs on demand (only when non-plaintext code blocks exist), injects language badge and copy button
- `filetree.js` — converts `<pre class="file-tree">` blocks into an interactive visual tree:
  - Multi-segment folder paths (`modules/my_lib/`) parsed as one unit
  - Comment requires at least one space before it (space-before-comment rule)
  - Folders rendered **bold** (`tree-name--folder`)
  - Connector lines maintained on a strict 24 px grid
