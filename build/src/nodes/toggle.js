import { Node, mergeAttributes } from '@tiptap/core'
import { uiStrings } from '../state.js'
import { I18N } from '../i18n.js'

/* ---- Toggle ---- */
export const ToggleSummary = Node.create({
  name: 'toggleSummary', content: 'inline*', defining: true,
  parseHTML() { return [{ tag: 'summary' }] },
  renderHTML({ HTMLAttributes }) { return ['summary', HTMLAttributes, 0] },
  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => {
      const { $from } = editor.state.selection
      if ($from.parent.type.name !== 'toggleSummary') return false
      return editor.commands.setTextSelection($from.after($from.depth) + 2)
    } }
  },
})

export const ToggleContent = Node.create({
  name: 'toggleContent', content: 'block+', defining: true,
  parseHTML() { return [{ tag: 'div.ev-toggle-body' }] },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'ev-toggle-body' }), 0] },
})

export const Toggle = Node.create({
  name: "toggle",
  group: "block",
  content: "toggleSummary toggleContent",
  defining: true,
  isolating: true,
  addAttributes() {
    return {
      open: { default: true, parseHTML: () => true, renderHTML: () => ({}) },
      startOpen: {
        default: false,
        parseHTML: (el) => el.hasAttribute("open"),
        renderHTML: (attrs) => attrs.startOpen ? { open: "open" } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "details" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["details", mergeAttributes(HTMLAttributes, { class: "ev-toggle" }), 0];
  },
  addCommands() {
    return { setToggle: () => ({ commands }) => commands.insertContent({
      type: "toggle",
      attrs: { open: true },
      content: [{ type: "toggleSummary" }, { type: "toggleContent", content: [{ type: "paragraph" }] }],
    }) };
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      let dom = document.createElement("div");
      dom.className = "ev-toggle";
      dom.dataset.open = node.attrs.open ? "true" : "false";
      let arrow = document.createElement("div");
      arrow.className = "ev-toggle-arrow";
      arrow.contentEditable = "false";
      arrow.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos != null) {
          editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, "open", dom.dataset.open !== "true"));
        }
      });
      let content = document.createElement("div");
      content.className = "ev-toggle-content";
      let strings = uiStrings || I18N.en;
      let tools = document.createElement("div");
      tools.className = "ev-toggle-tools";
      tools.contentEditable = "false";
      let openOption = document.createElement("label");
      openOption.className = "ev-toggle-opt";
      openOption.title = strings.toggle_open || "Open when the page loads";
      let openCheckbox = document.createElement("input");
      openCheckbox.type = "checkbox";
      openCheckbox.checked = !!node.attrs.startOpen;
      openOption.appendChild(openCheckbox);
      let removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "ev-toggle-del";
      removeButton.title = strings.toggle_remove || "Remove toggle";
      removeButton.textContent = "✕";
      tools.append(openOption, removeButton);
      let current = node;
      openCheckbox.addEventListener("change", () => {
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos != null) {
          editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, "startOpen", openCheckbox.checked));
        }
      });
      removeButton.addEventListener("click", (event) => {
        event.preventDefault();
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos == null) return;
        let toggle = editor.view.state.doc.nodeAt(pos);
        if (!toggle) return;
        if (toggle.textContent.trim().length > 0 && !confirm(strings.toggle_remove_confirm || "Remove this toggle and its content?")) return;
        editor.view.dispatch(editor.view.state.tr.delete(pos, pos + toggle.nodeSize));
        editor.commands.focus();
      });
      dom.append(arrow, content, tools);
      let alignTools = () => {
        let summary = content.querySelector("summary");
        if (summary) {
          let height = summary.offsetHeight + "px";
          tools.style.height = height;
          arrow.style.top = "0";
          arrow.style.height = height;
        }
      };
      if (typeof ResizeObserver == "function") {
        new ResizeObserver(alignTools).observe(content);
      }
      setTimeout(alignTools, 0);
      return { dom, contentDOM: content, stopEvent(event) {
        return tools.contains(event.target);
      }, update(updated) {
        return updated.type.name !== "toggle" ? false : (current = updated, dom.dataset.open = updated.attrs.open ? "true" : "false", openCheckbox.checked !== !!updated.attrs.startOpen && (openCheckbox.checked = !!updated.attrs.startOpen), true);
      }, ignoreMutation(mutation) {
        return mutation.type === "attributes" || arrow === mutation.target || arrow.contains(mutation.target) || tools === mutation.target || tools.contains(mutation.target);
      } };
    };
  },
});
