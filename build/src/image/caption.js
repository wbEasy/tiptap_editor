// Image captions: the small HTML subset (bold, italic, code, line breaks) they may
// contain, as DOM node and as Markdown, plus the pen icon of the image node view.
export function cleanCaption(html) {
  if (!html) return "";
  let body = new DOMParser().parseFromString("<body>" + html + "</body>", "text/html").body;
  let out = "";
  (function walk(parent) {
    parent.childNodes.forEach((child) => {
      if (child.nodeType === 3) out += child.nodeValue.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      else if (child.nodeType === 1) {
        let tag = child.tagName.toLowerCase();
        if (tag === "br") out += "<br>";
        else if (tag === "strong" || tag === "b") {
          out += "<strong>";
          walk(child);
          out += "</strong>";
        } else if (tag === "em" || tag === "i") {
          out += "<em>";
          walk(child);
          out += "</em>";
        } else if (tag === "code") {
          out += "<code>";
          walk(child);
          out += "</code>";
        } else {
          if (/^(div|p)$/.test(tag) && out && !/<br>$/.test(out)) {
            out += "<br>";
          }
          walk(child);
        }
      }
    });
  })(body);
  return out.replace(/\u00a0/g, " ").replace(/\u200b/g, "").replace(/(<br>)+$/, "").replace(/<(strong|em|code)><\/\1>/g, "").trim();
}

export function captionNode(html) {
  let figcaption = document.createElement("figcaption");
  figcaption.innerHTML = cleanCaption(html);
  return figcaption;
}

export function captionMarkdown(html) {
  return cleanCaption(html).replace(/<\/?strong>/g, "**").replace(/<\/?em>/g, "*").replace(/<\/?code>/g, "`").replace(/<br>/g, "  \n").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

export const PEN_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/></svg>';

export function toggleCaptionCode(box) {
  let selection = window.getSelection();
  if (!selection.rangeCount || !box.contains(selection.anchorNode)) return;
  let range = selection.getRangeAt(0);
  let anchor = selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement;
  let code = anchor && anchor.closest("code");
  if (code && box.contains(code)) {
    let plain = document.createTextNode(code.textContent);
    code.replaceWith(plain);
    let all = document.createRange();
    all.selectNodeContents(plain);
    selection.removeAllRanges();
    selection.addRange(all);
    return;
  }
  if (range.collapsed) return;
  let text = selection.toString();
  if (!text) return;
  document.execCommand("insertHTML", false, "<code>" + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</code>");
}
