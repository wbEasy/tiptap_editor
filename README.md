# TipTap Editor

A self-hosted [TipTap 2](https://tiptap.dev/) WYSIWYG editor for WBCE CMS. Everything
ships in the module — no CDN for the editor itself, no build step to install it.

---

It implements WBCE's `wysiwyg` module contract, so once it is selected under
**Settings → WYSIWYG editor** it takes over every place the core calls
`show_wysiwyg_editor()`. But modules can also ask for it by name to implement 
it for specific text areas only.

The editor and its libraries are in this module. It builds on what WBCE 1.7.0 brings
along (see below); in particular the published page borrows highlight.js from
`modules/MarkdownWbce` rather than carrying a second copy of it (see "Rendering the
output on the site").

## Requirements

- **WBCE CMS 1.7.0.** As long as 1.7.0 is not released, use the current state of its
  branch `1.7.0` — galleries need the media library of that state.
- **PHP 8.1** or newer with the extension `fileinfo`.
- GD with WebP support, to convert pasted images and to make the images of galleries;
  without it they are kept in the format of the upload.
- `modules/MarkdownWbce` (ships with WBCE).

## Installation

1. Download `tiptap_editor.zip` from the
   [latest release](https://github.com/wbEasy/tiptap_editor/releases/latest).
2. In the backend, install it as a module under **Add-ons**.
3. Select **TipTap Editor** under **Settings → WYSIWYG editor**.

An update is installed the same way, over the older version.

## What it is good at

**Blog posts and articles with code and screenshots.** Paste a screenshot straight
from the clipboard and it is uploaded and placed inline (`upload.php` → `media/pasted/`).
Code blocks have a language picker, and the same block is highlighted in the editor
and on the published page, with a copy button. A callout box sets off the
asides such posts are full of.

**Documentation and manuals.** FileTree and PageTree blocks turn an ASCII tree into a
rendered tree with icons — directory layouts, site structures. Toggles hide the long
details, tables and four-state task lists (todo / doing / done / cancelled)
cover the rest, and Markdown import/export moves content
in from a repository and back out again. This is why `docs_section` builds on this
editor.

**Writing without hunting for buttons.** Type `/` and keep typing to filter the insert
menu — `/tab` reaches the table. Selecting text raises a small toolbar at the selection;
putting the caret inside a link shows the URL with "open" and "edit". `Ctrl+K` sets a
link, `Ctrl+B/I/U` do the obvious.

## What it is not

- **Not a layout builder.** One column of prose, no free positioning, no grids 
- **No multi-user editing.** One person per document; nothing is merged or synced live.
- **No version history of its own.** 
- **Not an image tool.** A pasted image is only converted to WebP, and the resize handle
  writes a `width` attribute. Sizes and thumbnails are made for galleries only.
- **Note, not Markdown-as-you-type.** Markdown is supported as *import and export*;
  typing `## ` in the editor does not turn into a heading. 


## Anchors

The anchor button (⚓ next to the link button, or `/anchor` in the insert menu) gives the
block at the caret an `id`, so a link such as `#installation` — or `[pagelink:9]#installation`
from another page — jumps straight to it. The popover suggests a name made from the text
(umlauts transliterated), checks it (letters, digits, `-` and `_`, starting with a letter) and
refuses a name already used in the same text. Copy link puts `#name` on the clipboard.
Headings 1–3, paragraphs, quotes, callouts, toggles, code blocks and tables can carry an anchor;
the editor shows the name as a small `# name` badge (not stored). A copied block that brings
an id already in use loses it. On the site, `prose.css` sets `scroll-margin-top` for every
`id` inside `.wbce-prose` — set `--wbce-anchor-offset` to the height of a sticky header.

## FileTree and PageTree

Two block types render an ASCII tree as a real tree. In the editor they show the
rendered result while the caret is elsewhere and the raw source as soon as you click
into them; on the site `filetree.js` does the same rendering. Indentation comes from
the connector characters (`│ ├ └ ─`). A PageTree may simply be indented with spaces or
tabs instead; its lines are then drawn from that.

```fileTree
WBCE_ROOT/
├── config.php        ← DB credentials
└── framework/
    └── Database.php  ← PDO wrapper
```

A **FileTree** picks its icons from the file extension: source and text files get a page
in the colour of their language; SQL, Markdown, `.htaccess`, archives, images and fonts
have icons of their own, and every pixel image format its own colour; anything else, names
without an extension included, is a plain file. A folder is a name ending in `/`, or a
line with entries below it, so give an empty folder its slash. A folder with entries below
it is drawn open, else closed. The first space after a file name starts the comment
column.

A **PageTree** uses page icons and understands WBCE's page states. Because page titles
contain spaces, a comment there starts only at `//`, `#` or `/*`.

| Marker                                                    | Tree | Effect                                      |
| --------------------------------------------------------- | ---- | ------------------------------------------- |
| `{public}` `{hidden}` `{private}` `{registered}` `{none}` | page | sets the row icon to that visibility state  |
| `{menulink}` or the glyph 🔗                               | both | inserts a link icon exactly where it stands |
| `{DE}` `{EN}` … (upper case)                            | both | shows that flag at the end of the row       |

Every row is a page and shows its visibility, `public` without a marker. A row with
subpages, or with a name ending in `/`, is set in bold. Pages on the top level are
written without indentation and have no connector lines.
Markers never appear as text.

`assets/filetree.js` is the shared renderer — `modules/MarkdownWbce` vendors it so that
a tree looks identical in this editor, in the Markdown reader and on the page.

## Images

Pasting or dropping an image posts it to `upload.php`, which requires a valid session,
a FTAN token and the user's *media upload* right, accepts JPEG/PNG/GIF/WebP/SVG only (checked by MIME type, not by
extension), and stores it under `media/pasted/YYYY-MM/` with a random file name. The
response is the public URL.

PNG and JPEG are converted to WebP (quality 82, with the core's `claviska/SimpleImage`);
GIF, SVG and WebP are stored as they come, and so is anything that cannot be converted.
Images that arrive inside pasted HTML as `data:` URIs are uploaded the same way. If an
upload fails, the editor says why and inserts nothing — it never falls back to
embedding the picture in the text.

SVG code from the clipboard, as Affinity copies it or an icon site shows it, becomes an
image as well: in the text and in galleries, and before a PNG of the same drawing. The
editor removes scripts and addresses of other servers from it and adds what a file needs
to be shown and to scale: `xmlns`, size and `viewBox`. In code, and with Ctrl+Shift+V, it
stays text.

The server cleans every SVG again, files as well as pasted code, with the core's
`MediaSvg`: script, embedded HTML and event attributes are removed. An SVG that cannot be
read is refused.

The image menu and the image dialog pick files through the core's `include/MediaPicker`.
Without it, or without a file manager, their media entries are left out.

### The image dialog: source, size, alt, title and caption

The pencil button on an image (or Ctrl+Alt+I) opens a dialog for the source (typed or picked from the
media library), width and height, the alternative text, the title and a caption with bold/italic/code.
The lock next to the size keeps the picture's proportions (only `width` is stored then). Unlock it for
a ratio of your own: the image gets `width`, `height` and an `aspect-ratio` style. A caption turns the image into
`<figure class="ev-figure"><img …><figcaption>…</figcaption></figure>`; without one it stays a plain `<img>`.

## Galleries

`/gallery` inserts an empty gallery. Drop images on it, or choose them from the computer
or the media library, or paste them: with the button (needs https or localhost) or with
Ctrl+V while the gallery has the focus. The user needs the right to upload media, else the
entry is missing.

Every image has three versions in `media/tiptap/sid_<section_id>/`:

| File                  | What it is                                                       |
| --------------------- | ---------------------------------------------------------------- |
| `name__original.ext`  | the upload, at most 2000 × 2000 px, never overwritten            |
| `name.ext`            | the image of the page and the lightbox, at most 1600 × 1600 px   |
| `name_thmb.ext`       | the square thumbnail, 400 × 400 px                               |

The format is AVIF, WebP or that of the upload, whatever the server can do first. SVG and
animated images stay as they are, one file that cannot be edited. Files of the media library
are copied, never changed. Both edit buttons start from the original. A changed image keeps
its file name, so a published page shows it at once, before the text is saved. Renaming
renames all three versions. Images that nothing uses any more are removed after a day at the
earliest.

The gallery says itself how it looks: `data-layout` (`grid`, `lead`, `rows`, `masonry`),
`data-cols` (2 to 5) and `data-caption` (`hover`, `below`, `none`). `rows` and `masonry` show
the whole images, `grid` the thumbnails. The images open in the core's `include/litebox`;
without it the links lead to the image file. A template adapts the styles in
`gallery_overrides.css` (see below for where), for example `.ev-gallery { --gap: 4px; }`.

## Link previews

A web link can be shown in four ways. A small menu appears at the link or card (hover,
click, tap, or `Ctrl+Alt+U` / `Enter` from the keyboard) and switches between them; every
switch can be undone.

| Mode        | Looks like                                                      |
| ----------- | --------------------------------------------------------------- |
| Large card  | picture, title, description, domain — a video plays in place    |
| Compact card| thumbnail on the left, title, domain                            |
| Page title  | a normal link with the page's title as its text                 |
| Address     | a normal link showing the address                               |

An address pasted alone into an empty line becomes a large card (in lists and tables it
stays a link). A link inside running text offers *page title* and *address* only. If the
page cannot be read, the address simply stays. Internal links (`[pagelink:ID]`) are not
affected.

A card is stored as `<div class="ev-link ev-link--large" data-url="…" …>` around an
ordinary link, a text link as `<a data-link-mode="…" …>`. Everything read from the page
is kept in `data-` attributes, so switching loads nothing again.

A post on X (Twitter) becomes a text card — author and text, from X's oEmbed service; X
hands out no pictures there, and a profile or search address stays a link.

**What the server does** (`unfurl.php`): logged-in users only; `http`/`https` on port 80
or 443; the host must resolve to public addresses only, the connection is pinned to the
checked address, every redirect is checked again; time and size are limited; at most 30
requests a minute. Needs PHP's `curl` extension. Preview images are copied to
`media/unfurl/` (WebP), so the published page loads nothing from other servers — this
needs the *media upload* right; without it the card has no picture. A YouTube video is
requested from `youtube-nocookie.com` only after the visitor clicks play.

## What gets stored

Plain HTML — `<h2>`, `<pre><code class="language-php">`, `<pre class="file-tree">`,
`<div class="ev-callout">` and so on. No proprietary JSON document format, so the content
stays readable, searchable and portable even without this module. Imported HTML and
Markdown are run through DOMPurify before they enter the document.

## Implementation

Three entry points, all defined in `include.php`:

```php
// 1. WBCE's standard contract — whatever editor is configured
show_wysiwyg_editor($name, $id, $content, $width, $height);

// 2. TipTap specifically, regardless of the configured default
tiptap_instance($name, $id, $content, $width, $height);

// 3. Through the WysiwygEditor dispatcher, with a fallback chain
echo WysiwygEditor::render($id, $content, [
    'name'   => 'content',
    'editor' => 'tiptap_editor>tinymce_wbce',
]);
```

| Parameter  | Meaning                                                             |
| ---------- | ------------------------------------------------------------------- |
| `$name`    | Form field name — becomes the hidden `<textarea name="…">`          |
| `$id`      | Unique id; non-alphanumerics are replaced                           |
| `$content` | Initial HTML (already `htmlspecialchars()`-escaped is fine)         |
| `$width`   | CSS width of the wrapper, default `100%`                            |
| `$height`  | Minimum editor height, default `400px`                              |
| `$toolbar` | Accepted for contract compatibility, ignored — the toolbar is fixed |

The editor mirrors its content into the hidden `<textarea>` on every change, so a
normal form submit works unchanged and an AJAX save can simply read the form field —
there is no flush step to call first. The interface language follows `LANGUAGE`.

### Languages

Every text the editor shows comes from `languages/<CODE>.php` (`EN.php` and `DE.php`
are bundled), as one array, `$MOD_TIPTAP`. The language of the page or backend is used;
keys a language file leaves out fall back to English, and a language with no file at all
simply shows English. To add a language, copy `EN.php` to e.g. `FR.php`, translate the
values, and put `$module_name` and `$module_description` at the top of the file — WBCE
reads those for the module list (see `DE.php`; `EN.php` takes them from `info.php`).
Nothing in the editor bundle needs to change. `include.php` hands the texts to the editor
(`WbceTiptap.init({ …, strings: {…} })`); a page that calls `init()` itself without
`strings` gets the built-in English texts.

## Rendering the output on the site

### What TipTap builds: nothing to do

Callouts, toggles, task lists, figures with caption, date chips, file and page trees,
code blocks and link cards need their own styles and scripts. The editor marks them with
`data-wbce-tiptap="<kind>"`. Before a page is sent, the core
(`WysiwygEditor::frontendAssets()`, called by `index.php`) asks every installed editor
what the page needs; TipTap looks for that attribute and loads only what was found
(`frontend_assets.php`). So it works in any module — WYSIWYG, News, Blog, a Droplet —
and stays right after the site switches to another editor. A page without these
constructs loads nothing.

Limits: the module must stay installed, and output that does not go through `index.php`
(an AJAX fragment, say) has to call `WysiwygEditor::frontendAssets($html)` itself. Content
saved before this release carries the attribute only after it is saved again.

### Typography: the wrapper

Headings, paragraphs, tables and the like are the template's job. To give them the
module's GitHub-like look, call `tiptap_frontend_assets()` (from `include.php`) and put
the content into `<div class="wbce-prose">`. That loads `content.css`, `prose.css` and
the scripts; pass `true` when the content holds a file or page tree.

### Restyling it per template

A template can replace any frontend file with its own copy in
`templates/<template>/modules/tiptap_editor/`: `content.css`, `prose.css`, `unfurl.css`,
`filetree.css`, and the scripts `prose.js`, `filetree.js`, `unfurl-front.js`. For a
stylesheet, `<name>_overrides.css` there is loaded after the active one and only adds to
it — usually the better choice, as updates of the module then keep arriving. Link cards
also follow `--wbce-card-bg`, `--wbce-card-border`, `--wbce-card-text` and
`--wbce-card-muted`.

### Code colours, light and dark

The colours of code blocks are in `assets/code-colorize.css`, for the editor and the
published page. A template picks what it wants in the folder above:

| File there                 | Result                                                   |
| -------------------------- | -------------------------------------------------------- |
| none                       | light (CodeMirror's "wbce-day" colours)                  |
| `code-colorize-dark`       | dark ("wbce-night"), file and page trees included        |
| `code-colorize-classic`    | the colours used up to 1.4.0                             |
| `code-colorize-custom.css` | your own values, loaded last                             |

The first two are switches: an empty file is enough, and `.txt` or `.css` at the end is
accepted too (a `.css` with content replaces the module's scheme). With both, dark wins.
`code-colorize-custom.css` works alone or on top of a scheme and only needs what differs:

```css
:root {
  --wbce-code-bg: #fffdf5;       /* a warmer light box */
  --wbce-code-comment: #8a6d3b;
}
```

A dark box needs dark-scheme colours for every token too, or the text becomes unreadable —
so do not change `--wbce-code-bg` to a dark value alone; use the `code-colorize-dark`
switch. The header of `assets/code-colorize-dark.css` shows how to follow the visitor's
system setting or a theme switch instead. The classic colours are fixed values: there the
variables change only box, badge and button. The editor takes the files of the edited
page's template. Code inside a line of text is not affected by any of the files.

With the dark scheme, file and page trees take the box, text, comment and badge colours of
the code blocks, so a custom `--wbce-code-bg` reaches them too. Lines and the icon of
files without a language colour have their own variables, `--wbce-tree-line` and
`--wbce-tree-icon-neutral`. Without the scheme, the
trees stay light; `--wbce-tree-*` in your custom file recolours them on their own.

## Files

| Path                        | What it is                                              |
| --------------------------- | ------------------------------------------------------- |
| `include.php`               | The three entry points, asset loading, editor bootstrap |
| `info.php` / `precheck.php` | Version and the requirements the installer checks       |
| `resolve_link.php`          | The address behind a link token, for "Open link"        |
| `texts.php`                 | Loads the texts from `languages/` (English first)       |
| `languages/*.php`           | All interface texts and error messages, one file per language |
| `upload.php`                | Paste/drop image endpoint                               |
| `unfurl.php` / `unfurl_lib.php` | Link preview endpoint and its guarded page reader   |
| `gallery.php` / `GalleryFiles.php` | Gallery endpoint; the three versions of every image |
| `assets/gallery.js` / `gallery-editor.css` | Galleries in the editor                   |
| `assets/gallery.css` / `gallery-front.js` | Galleries on the published page            |
| `frontend_assets.php`       | Finds TipTap's constructs on a page and queues what they need |
| `assets/unfurl.js` / `.css` | Link previews in the editor; card styles                |
| `assets/unfurl-front.js`    | Plays a video card on the published page                |
| `assets/tiptap.bundle.js`   | The editor itself — built from `build/src/`             |
| `build/`                    | Source of the bundle and the script that builds it      |
| `assets/editor.css`         | Editor chrome (toolbar, menus, bubble, node views)      |
| `assets/content.css`        | Styles of what TipTap builds, no wrapper needed         |
| `assets/prose.css` / `.js`  | Typography in `.wbce-prose`; highlighting, copy button  |
| `assets/code-colorize.css`  | Code colours, editor and page; light                    |
| `assets/code-colorize-dark.css` / `-classic.css` | Schemes a template switches on     |
| `assets/code-tokens.js`     | Marks names and operators that highlight.js leaves plain |
| `assets/marker.js`          | Writes `data-wbce-tiptap` onto the constructs           |
| `assets/filetree.css`/`.js` | Tree renderer, shared with MarkdownWbce                 |
| `assets/marked.min.js`      | Markdown → HTML for the import dialog                   |
| `assets/dompurify.min.js`   | Sanitising imported content                             |

The editor addresses its assets with their change time (`?1700000000`), so browsers
fetch a changed file by themselves.

## Building the editor

`assets/tiptap.bundle.js` is generated: change the files in `build/src/`, never the
bundle. It takes Node.js 18 or newer.

```bash
cd build
npm install
npm run build
```

To keep `node_modules` out of the web root, install the packages elsewhere and point the
`NODE_PATH` variable at that folder when running `node build.js`.

| In `build/src/`   | What is in it                                                        |
| ----------------- | -------------------------------------------------------------------- |
| `index.js`        | The public API, `window.WbceTiptap`                                  |
| `editor.js`       | `init()`: toolbar, menus, popovers, image handling, import, export   |
| `nodes/`          | Toggle, callout, task list, code and tree blocks, tables, dragging   |
| `highlight/`      | Languages of the code blocks, the HTT and JavaScript grammars        |
| `image/`, `link/`, `ui/` | Captions, sizes, link and interface helpers, icons, emoji     |
| `commands.js`     | The entries of the slash and insert menus                            |
| `anchor.js`, `table-tools.js` | Anchors; moving and colouring table rows and columns     |
| `markdown.js`, `clean-html.js` | Markdown export; cleaning imported HTML                 |
| `i18n.js`         | English fallback texts; the translations are in `languages/`         |

Add-ons such as `assets/unfurl.js` do not need a build: they plug in through
`WbceTiptap.api` and `WbceTiptap.extensions`.

## Author

Idea and implementation: **Christian M. Stefan** (https://www.wbEasy.de/) — conceived
and built for WBCE CMS on top of TipTap, to give documentation and developer-blog prose
an editor that fits how such texts are actually written, rather than a classic HTML
toolbar editor.

## License

This module is released under the **GNU General Public License, Version 2** — the
same license as WBCE CMS itself. The libraries it ships are under their own,
GPL-compatible licenses:

| Component                        | License              | Text                                                          |
| -------------------------------- | -------------------- | ------------------------------------------------------------- |
| This module                      | GNU/GPL v2           | https://www.gnu.org/licenses/old-licenses/gpl-2.0.html        |
| TipTap 2 (`tiptap.bundle.js`)    | MIT                  | https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md     |
| marked (`marked.min.js`)         | MIT                  | https://github.com/markedjs/marked/blob/master/LICENSE.md     |
| DOMPurify (`dompurify.min.js`)   | Apache-2.0 / MPL-2.0 | https://github.com/cure53/DOMPurify/blob/main/LICENSE         |
| highlight.js (from MarkdownWbce) | BSD-3-Clause         | https://github.com/highlightjs/highlight.js/blob/main/LICENSE |
| Tabler Icons (toolbar and menu icons, inlined in `tiptap.bundle.js`) | MIT | https://github.com/tabler/tabler-icons/blob/main/LICENSE |

DOMPurify is dual-licensed; it is used here under its MPL-2.0 arm, which combines with GPLv2 code. 
`LICENSE.md` in this module lists every bundled component with its author and license. The GPL v2 text itself comes with WBCE CMS (see `LICENSE.md` at the root of the distribution).
