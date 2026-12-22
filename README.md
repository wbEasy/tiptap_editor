# TipTap Editor

A self-hosted [TipTap 2](https://tiptap.dev/) WYSIWYG editor for WBCE CMS. Everything
ships in the module — no CDN for the editor itself, no build step to install it.

---

It implements WBCE's `wysiwyg` module contract, so once it is selected under
**Settings → WYSIWYG editor** it takes over every place the core calls
`show_wysiwyg_editor()`. But modules can also ask for it by name to implement 
it for specific text areas only.

The one thing it expects from its surroundings is `modules/MarkdownWbce`, which
ships with WBCE: the published page borrows highlight.js from there rather than
carrying a second copy of it (see "Rendering the output on the site"). Everything
else is in this module.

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
- **No image pipeline.** Images are stored exactly as they arrive; the resize handle
  writes a `width` attribute, it does not produce scaled variants.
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
the connector characters (`│ ├ └ ─`).

```fileTree
WBCE_ROOT/
├── config.php        ← DB credentials
└── framework/
    └── Database.php  ← PDO wrapper
```

A **FileTree** picks its icons from the file extension; a name ending in `/` is a
folder. The first space after a file name starts the comment column.

A **PageTree** uses page icons and understands WBCE's page states. Because page titles
contain spaces, a comment there starts only at `//`, `#` or `/*`.

| Marker                                                    | Tree | Effect                                      |
| --------------------------------------------------------- | ---- | ------------------------------------------- |
| `{public}` `{hidden}` `{private}` `{registered}` `{none}` | page | sets the row icon to that visibility state  |
| `{menulink}` or the glyph 🔗                               | both | inserts a link icon exactly where it stands |

A page without a visibility marker renders as `public`; a row that groups others (top
level, or a name ending in `/`) keeps the group icon unless it carries a marker itself.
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

If `modules/elfinder` is installed, the image button opens the elFinder picker through
`ef/elfinder_postmessage.php`; without it, the button falls back to asking for a URL.

### The image dialog: source, size, alt, title and caption

The pencil button on an image (or Ctrl+Alt+I) opens a dialog for the source (typed or picked from the
media library), width and height, the alternative text, the title and a caption with bold/italic/code.
The lock next to the size keeps the picture's proportions (only `width` is stored then). Unlock it for
a ratio of your own: the image gets `width`, `height` and an `aspect-ratio` style. A caption turns the image into
`<figure class="ev-figure"><img …><figcaption>…</figcaption></figure>`; without one it stays a plain `<img>`.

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

The editor styles the *editor*. The published page needs the matching prose stylesheet,
or the article will look different from what the author saw:

```php
$ftBase = WB_URL . '/modules/tiptap_editor/assets/';

I::insertCssFile($ftBase . 'prose.css');
I::insertJsFile($ftBase . 'prose.js', 'BODY BTM-');

if (strpos($output, 'file-tree') !== false || strpos($output, 'page-tree') !== false) {
    I::insertCssFile($ftBase . 'filetree.css');
    I::insertJsFile($ftBase . 'filetree.js', 'BODY BTM-');
}

echo '<div class="wbce-prose">' . $output . '</div>';
```

### Restyling it per template

A template can take over the published look without editing this module. Put the
files in the template, next to its other module overrides:

| File in `templates/<template>/modules/tiptap_editor/` | Effect |
| --- | --- |
| `prose.css` | replaces the module's `assets/prose.css` |
| `prose_overrides.css` | loaded **after** the active `prose.css` (the template's own, or the module's when the template has none) — add or change only what differs |

`<template>` is the template of the page being shown. Both files are optional and
can be combined. Use `tiptap_frontend_assets()` instead of the hard-coded
`I::insertCssFile('…/prose.css')` above and the override rules apply
automatically (it queues the stylesheets and `prose.js`; pass `true` when the content
holds a file or page tree). `tiptap_prose_stylesheets()` returns the resolved list if
you need the URLs yourself. Modules built on DynamicFields get this for free.

The `.wbce-prose` wrapper is required — every rule in `prose.css` is scoped to it.
`prose.js` adds the language badge and copy button to code blocks and applies syntax
highlighting. Nothing is loaded from a CDN: inside the editor highlight.js is part
of `tiptap.bundle.js`, and on the published page `prose.js` takes it from
`modules/MarkdownWbce/layout/vendor/hljs/` — the core module that already
self-hosts that library, so an installation keeps one copy and one version of it.
An already loaded `window.hljs` always wins, so nothing is fetched twice; without
MarkdownWbce the code blocks simply stay uncoloured (badge and copy button do not
depend on it). The token colours come from `prose.css`, not from a highlight.js
theme. See `modules/docs_section/view.php` for the whole thing in context.

## Files

| Path                        | What it is                                              |
| --------------------------- | ------------------------------------------------------- |
| `include.php`               | The three entry points, asset loading, editor bootstrap |
| `texts.php`                 | Loads the texts from `languages/` (English first)       |
| `languages/*.php`           | All interface texts and error messages, one file per language |
| `upload.php`                | Paste/drop image endpoint                               |
| `assets/tiptap.bundle.js`   | The editor itself — the shipped build                   |
| `assets/editor.css`         | Editor chrome (toolbar, menus, bubble, node views)      |
| `assets/prose.css` / `.js`  | Frontend rendering of saved content                     |
| `assets/filetree.css`/`.js` | Tree renderer, shared with MarkdownWbce                 |
| `assets/marked.min.js`      | Markdown → HTML for the import dialog                   |
| `assets/dompurify.min.js`   | Sanitising imported content                             |

`tiptap.bundle.js` is the built bundle; there is no separate source tree in this
repository, so changes are made in the bundle itself. After changing any asset, raise
the `?v=` number in `include.php` — browsers cache these files aggressively.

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
