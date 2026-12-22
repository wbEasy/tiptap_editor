// Code blocks with a language picker, and the file tree / page tree blocks with
// their live preview (drawn by window.WbceFileTree).
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import CodeBlockBase from '@tiptap/extension-code-block'
import { mergeAttributes } from '@tiptap/core'
import { LANGS, LANG_COLORS } from '../highlight/languages.js'
import { enhanceSelect } from '../ui/dom.js'

// kind: 'file' or 'page'. Shows the preview until the cursor enters the source.
export function treeNodeView(kind) {
  return ({ node: node, getPos: getPos, editor: editor }) => {
    let className = kind === "page" ? "page-tree" : "file-tree";
    let dom = document.createElement("div");
    dom.className = "ev-treeblock ev-treeblock--" + kind;
    let preview = document.createElement("div");
    preview.className = "ev-tree-preview";
    preview.contentEditable = "false";
    let pre = document.createElement("pre");
    pre.className = className;
    let code = document.createElement("code");
    pre.appendChild(code);
    dom.append(preview, pre);
    let current = node;
    let shown = null;
    function paint() {
      let text = current.textContent || "";
      if (text === shown) return;
      shown = text;
      let tree = null;
      try {
        tree = text.trim() && window.WbceFileTree && window.WbceFileTree.render ? window.WbceFileTree.render(text, { kind: kind }) : null;
      } catch (_) {
      }
      preview.textContent = "";
      if (tree) {
        preview.appendChild(tree);
      } else {
        preview.textContent = text;
      }
      dom.classList.toggle("ev-tree-empty", !text.trim());
    }
    function syncEditing() {
      let pos = null;
      try {
        pos = typeof getPos == "function" ? getPos() : null;
      } catch (_) {
      }
      let inn = false;
      if (pos != null) {
        let { from: from, to: to } = editor.state.selection;
        inn = editor.isFocused && to >= pos && from <= pos + current.nodeSize;
      }
      dom.classList.toggle("editing", inn);
    }
    preview.addEventListener("mousedown", (event) => {
      event.preventDefault();
      let pos = null;
      try {
        pos = typeof getPos == "function" ? getPos() : null;
      } catch (_) {
      }
      if (pos != null) {
        dom.classList.add("editing");
        editor.chain().focus().setTextSelection(pos + 1).run();
      }
    });
    paint();
    syncEditing();
    editor.on("selectionUpdate", syncEditing);
    editor.on("focus", syncEditing);
    editor.on("blur", syncEditing);
    return { dom: dom, contentDOM: code, update(updated) {
      return updated.type.name !== current.type.name ? false : (current = updated, paint(), syncEditing(), true);
    }, selectNode() {
      dom.classList.add("editing");
    }, deselectNode() {
      syncEditing();
    }, ignoreMutation(mutation) {
      return !code.contains(mutation.target);
    }, destroy() {
      editor.off("selectionUpdate", syncEditing);
      editor.off("focus", syncEditing);
      editor.off("blur", syncEditing);
    } };
  };
}

export function makeCodeBlock() {
  return CodeBlockLowlight.extend({ addNodeView() {
    return ({ node: node, getPos: getPos, editor: editor }) => {
      let dom = document.createElement("div");
      dom.className = "ev-codeblock";
      let bar = document.createElement("div");
      bar.className = "ev-codebar";
      bar.contentEditable = "false";
      let select = document.createElement("select");
      select.className = "ev-lang";
      LANGS.forEach(([value, label]) => {
        let option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.setAttribute("data-color", LANG_COLORS[value] || "#CBCBCB");
        select.appendChild(option);
      });
      select.value = node.attrs.language || "plaintext";
      select.addEventListener("mousedown", (event) => event.stopPropagation());
      select.addEventListener("change", () => {
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos != null) {
          editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, "language", select.value));
          editor.commands.focus();
        }
      });
      bar.appendChild(select);
      enhanceSelect(select);
      let pre = document.createElement("pre");
      let code = document.createElement("code");
      pre.appendChild(code);
      dom.append(bar, pre);
      return { dom: dom, contentDOM: code, stopEvent(event) {
        return bar.contains(event.target);
      }, update(updated) {
        if (updated.type.name !== node.type.name) return false;
        let language = updated.attrs.language || "plaintext";
        if (select.value !== language) {
          select.value = language;
          enhanceSelect(select);
        }
        return true;
      }, ignoreMutation(mutation) {
        return !code.contains(mutation.target);
      } };
    };
  } });
}

export const FileTree = CodeBlockBase.extend({ name: "fileTree", priority: 200, addAttributes() {
  return {};
}, addInputRules() {
  return [];
}, addPasteRules() {
  return [];
}, parseHTML() {
  return [{ tag: "pre.file-tree", preserveWhitespace: "full" }];
}, addNodeView() {
  return treeNodeView("file");
}, renderHTML({ HTMLAttributes }) {
  return ["pre", mergeAttributes(HTMLAttributes, { class: "file-tree" }), ["code", 0]];
}, addCommands() {
  return { setFileTree: () => ({ commands }) => commands.setNode(this.name) };
} });

export const PageTree = CodeBlockBase.extend({ name: "pageTree", priority: 200, addAttributes() {
  return {};
}, addInputRules() {
  return [];
}, addPasteRules() {
  return [];
}, parseHTML() {
  return [{ tag: "pre.page-tree", preserveWhitespace: "full" }];
}, addNodeView() {
  return treeNodeView("page");
}, renderHTML({ HTMLAttributes }) {
  return ["pre", mergeAttributes(HTMLAttributes, { class: "page-tree" }), ["code", 0]];
}, addCommands() {
  return { setPageTree: () => ({ commands }) => commands.setNode(this.name) };
} });
