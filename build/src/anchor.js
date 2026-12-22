// Anchors: an id on headings, paragraphs and other blocks, used as a #link target.
import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'

export const ANCHOR_TYPES = ["heading", "paragraph", "blockquote", "callout", "toggle", "codeBlock", "table"];

export function anchorTarget(state) {
  let selection = state.selection;
  if (selection.node && ANCHOR_TYPES.includes(selection.node.type.name)) return { pos: selection.from, node: selection.node };
  let $from = selection.$from;
  for (let depth = $from.depth; depth > 0; depth--) {
    let node = $from.node(depth);
    if (ANCHOR_TYPES.includes(node.type.name)) return { pos: $from.before(depth), node: node };
  }
  return null;
}

export const AnchorId = Extension.create({ name: "anchorId", addGlobalAttributes() {
  return [{ types: ANCHOR_TYPES, attributes: { id: { default: null, keepOnSplit: false, parseHTML: (element) => {
    let id = element.getAttribute("id");
    return id && /^[A-Za-z][A-Za-z0-9_-]*$/.test(id) ? id : null;
  }, renderHTML: (attrs) => attrs.id ? { id: attrs.id } : {} } } }];
}, addCommands() {
  return { setAnchorId: (id) => ({ tr: tr, dispatch: dispatch, state: state }) => {
    let target = anchorTarget(state);
    return target ? (dispatch && tr.setNodeMarkup(target.pos, void 0, { ...target.node.attrs, id: id || null }), true) : false;
  } };
}, addProseMirrorPlugins() {
  return [new Plugin({ key: new PluginKey("anchorIdUnique"), appendTransaction: (transactions, oldState, newState) => {
    if (!transactions.some((tr) => tr.docChanged)) return null;
    let seen = new Set();
    let duplicates = [];
    newState.doc.descendants((node, pos) => {
      let id = node.attrs && node.attrs.id;
      if (id && ANCHOR_TYPES.includes(node.type.name)) {
        if (seen.has(id)) {
          duplicates.push(pos);
        } else {
          seen.add(id);
        }
      }
    });
    if (!duplicates.length) return null;
    let tr = newState.tr;
    duplicates.forEach((pos) => {
      let node = newState.doc.nodeAt(pos);
      tr.setNodeMarkup(pos, void 0, { ...node.attrs, id: null });
    });
    return tr;
  } })];
} });

export function anchorSlug(text) {
  let slug = (text || "").toLowerCase().replace(/\u00e4/g, "ae").replace(/\u00f6/g, "oe").replace(/\u00fc/g, "ue").replace(/\u00df/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return slug ? /^[a-z]/.test(slug) ? slug : "s-" + slug : "anchor";
}
