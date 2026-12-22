// Callout box with a colour variant.
import { Node, mergeAttributes } from '@tiptap/core'
import { uiStrings } from '../state.js'
import { I18N } from '../i18n.js'
import { enhanceSelect } from '../ui/dom.js'

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,
  addAttributes() {
    return { variant: { default: "green", parseHTML: (element) => {
      let variant = element.getAttribute("data-callout");
      return ["green", "red", "yellow", "blue"].indexOf(variant) > -1 ? variant : "green";
    }, renderHTML: (attrs) => ({ "data-callout": attrs.variant || "green" }) } };
  },
  parseHTML() {
    return [{ tag: "div.ev-callout" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { class: "ev-callout" }), 0];
  },
  addCommands() {
    return { setCallout: () => ({ commands }) => commands.wrapIn(this.name) };
  },
  addNodeView() {
    return ({ node: node, getPos: getPos, editor: editor }) => {
      let dom = document.createElement("div");
      dom.className = "ev-callout";
      dom.setAttribute("data-callout", node.attrs.variant || "green");
      let bar = document.createElement("div");
      bar.className = "ev-callout-bar";
      bar.contentEditable = "false";
      let select = document.createElement("select");
      select.className = "ev-lang ev-callout-pick";
      let strings = uiStrings || I18N.en;
      ["green", "red", "yellow", "blue"].forEach((variant) => {
        let option = document.createElement("option");
        option.value = variant;
        option.textContent = strings["co_" + variant] || variant;
        option.setAttribute("data-color", { green: "#2e9e5b", red: "#e5534b", yellow: "#e0a100", blue: "#3b82f6" }[variant]);
        select.appendChild(option);
      });
      select.value = node.attrs.variant || "green";
      select.addEventListener("mousedown", (event) => event.stopPropagation());
      select.addEventListener("change", () => {
        let pos = typeof getPos == "function" ? getPos() : null;
        if (pos != null) {
          editor.view.dispatch(editor.view.state.tr.setNodeAttribute(pos, "variant", select.value));
          editor.commands.focus();
        }
      });
      bar.appendChild(select);
      enhanceSelect(select);
      let body = document.createElement("div");
      body.className = "ev-callout-body";
      dom.append(bar, body);
      return { dom: dom, contentDOM: body, stopEvent(event) {
        return bar.contains(event.target);
      }, update(updated) {
        if (updated.type.name !== node.type.name) return false;
        let variant = updated.attrs.variant || "green";
        dom.setAttribute("data-callout", variant);
        if (select.value !== variant) {
          select.value = variant;
          enhanceSelect(select);
        }
        return true;
      }, ignoreMutation(mutation) {
        return !body.contains(mutation.target);
      } };
    };
  },
});
