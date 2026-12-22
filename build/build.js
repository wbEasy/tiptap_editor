// Builds ../assets/tiptap.bundle.js from src/:   npm install && npm run build
// To keep node_modules out of the web root, install elsewhere and point NODE_PATH there.
const path = require('path')
const esbuild = require('esbuild')

const banner = `/**
 * WBCE TipTap Editor — tiptap.bundle.js
 * Built editor: the module's own code plus TipTap 2, ProseMirror, linkifyjs, lowlight,
 * highlight.js grammars and Tabler Icons. Licenses of the bundled parts: see LICENSE.md.
 * Generated from build/src/ - change the sources there, not this file.
 *
 * @package      tiptap_editor
 * @author       Christian M. Stefan  (https://www.wbEasy.de)
 * @copyright    2026 Christian M. Stefan
 * @license      GNU GPL2 (see LICENSE.md)
 * @link         https://github.com/wbEasy/tiptap_editor
 */`

esbuild.build({
  entryPoints: [path.join(__dirname, 'src/index.js')],
  outfile: path.join(__dirname, '../assets/tiptap.bundle.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
  banner: { js: banner },
  logLevel: 'info',
}).catch(() => process.exit(1))
