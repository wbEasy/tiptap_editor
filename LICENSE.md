# Licenses

## This module

The TipTap Editor module for WBCE CMS is released under the **GNU General Public
License, Version 2**, the same license as WBCE CMS itself. The full text comes with WBCE CMS and is available at
https://www.gnu.org/licenses/old-licenses/gpl-2.0.html. That covers everything written for this module: the
editor interface and its node views, the stylesheets `editor.css`, `prose.css` and
`filetree.css`, the scripts `prose.js` and `filetree.js`, the PHP files, and the changes
and additions made to the editor bundle, among them the code highlighting rules for
JavaScript and for HTT, the LayoutParser template format.

## Components that ship with the module

The module contains a handful of third-party libraries. They keep their own licenses,
all of which are compatible with the GPL v2. The copyright and permission notices
required by those licenses are kept in the files themselves where the authors put
them, and the license texts are available at the addresses given below.

**TipTap 2** by überdosis is the editor framework. It is compiled into
`assets/tiptap.bundle.js` together with its extensions and is released under the MIT
license: https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md

**ProseMirror** by Marijn Haverbeke and contributors is the document model and editing
engine TipTap is built on. The parts TipTap uses (model, view, state, transform,
commands, history, tables, drop cursor, gap cursor and others) are compiled into the same
bundle. ProseMirror is released under the MIT license:
https://github.com/ProseMirror/prosemirror/blob/master/LICENSE

**linkifyjs**, also part of the bundle, recognises links in typed and pasted text for
the link extension. It is released under the MIT license:
https://github.com/Hypercontext/linkifyjs/blob/main/LICENSE

**lowlight** by Titus Wormer connects highlight.js to the editor, and **highlight.js**
by Ivan Sagalaev and contributors supplies the highlighting rules for the languages
offered in the code block (HTML, CSS, PHP, Twig, JSON, SQL and INI). Both are in the
bundle. lowlight is released under the MIT license, highlight.js under the BSD 3-Clause
license:
https://github.com/wooorm/lowlight/blob/main/license
https://github.com/highlightjs/highlight.js/blob/main/LICENSE

**marked** by Christopher Jeffrey and contributors (`assets/marked.min.js`, version
15.0.12) turns Markdown into HTML for the import dialog. It is released under the MIT
license, and its notice is in the first lines of the file:
https://github.com/markedjs/marked/blob/master/LICENSE.md

**DOMPurify** by Cure53 and contributors (`assets/dompurify.min.js`, version 3.4.11)
cleans pasted and imported HTML. It is available under either the Apache License 2.0 or
the Mozilla Public License 2.0. This module uses it under the MPL 2.0, which can be
combined with GPL v2 code, and the notice is in the first line of the file:
https://github.com/cure53/DOMPurify/blob/main/LICENSE

**Tabler Icons** by Paweł Kuna and contributors are the source of all icons in the
toolbar and the menus. They are inlined as SVG in `assets/tiptap.bundle.js` and in the
module's own interface code. Tabler Icons are released under the MIT license:
https://github.com/tabler/tabler-icons/blob/main/LICENSE

The MIT and BSD licenses allow use, modification and redistribution, including inside
GPL software, as long as the copyright and permission notice is passed on. That is
what this file and the notices inside the libraries' own files are for.

## Components used when present, not shipped

Some features borrow from other parts of the installation and are not part of this
module. The link dialog (`LinkWidget`) and the select widget (`wbeSelect`) belong to the
WBCE CMS core and fall under the core's license, which is the GPL v2 as well. On the
public page, `prose.js` takes highlight.js from the `MarkdownWbce` module when that
module is installed, which is the same BSD 3-Clause library as above. Nothing is loaded
from an external server.
