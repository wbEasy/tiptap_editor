// Public API of the bundle: assets/tiptap.bundle.js
import { Extension, Node, Mark, mergeAttributes } from '@tiptap/core'
import { Plugin, PluginKey, NodeSelection, TextSelection } from '@tiptap/pm/state'
import { closeHistory } from '@tiptap/pm/history'
import { init } from './editor.js'
import { lowlight } from './highlight/languages.js'
import { svgFile } from './image/svg.js'

// Add-ons (unfurl.js, marker.js, code-tokens.js, gallery.js) plug in here before init() runs.
window.WbceTiptap = {
  init,
  api: { Extension, Node, Mark, Plugin, PluginKey, NodeSelection, TextSelection, mergeAttributes, closeHistory, lowlight, svgFile },
  extensions: [],
}
