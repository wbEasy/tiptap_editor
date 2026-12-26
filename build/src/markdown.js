import { captionMarkdown } from './image/caption.js'

/* =========================================================
   Markdown serializer
========================================================= */
export function docToMarkdown(doc) { return mdBlocks(doc.content || []).replace(/\n{3,}/g, '\n\n').trim() + '\n' }

export function mdBlocks(arr)      { return arr.map(mdBlock).join('') }

export function mdBlock(n) {
  switch (n.type) {
    case "paragraph":
      return mdInline(n.content) + "\n\n";
    case "heading":
      return "#".repeat(n.attrs.level) + " " + mdInline(n.content) + "\n\n";
    case "blockquote":
      return blockLines(n.content).map((l) => "> " + l).join("\n") + "\n\n";
    case "callout":
      return blockLines(n.content).map((l, i) => "> " + (i === 0 ? "💡 " : "") + l).join("\n") + "\n\n";
    case "linkCard":
      return "[" + (n.attrs.title || n.attrs.url) + "](" + n.attrs.url + ")\n\n";
    case "horizontalRule":
      return "---\n\n";
    case "codeBlock": {
      let lang = n.attrs && n.attrs.language || "";
      return "```" + (lang === "plaintext" ? "" : lang) + "\n" + textOf(n) + "\n```\n\n";
    }
    case "fileTree":
      return "```fileTree\n" + textOf(n) + "\n```\n\n";
    case "pageTree":
      return "```pageTree\n" + textOf(n) + "\n```\n\n";
    case "image": {
      let attrs = n.attrs || {};
      let image = "![](" + (attrs.src || "") + ")";
      let markdown = attrs.href ? "[" + image + "](" + attrs.href + ")" : image;
      if (attrs.caption) {
        markdown += "\n\n" + captionMarkdown(attrs.caption);
      }
      return markdown + "\n\n";
    }
    case "gallery":
      return (n.attrs.items || []).map((it) =>
        "![" + (it.alt || it.text || "").replace(/[[\]]/g, "\\$&") + "](" + it.src + (it.text ? ' "' + it.text.replace(/"/g, '\\"') + '"' : "") + ")\n\n").join("");
    case "toggle": {
      let sum = n.content && n.content[0] && n.content[0].content ? mdInline(n.content[0].content) : "";
      let body = n.content && n.content[1] ? mdBlocks(n.content[1].content || []).trim() : "";
      return `<details>
<summary>` + sum + `</summary>

` + body + `

</details>

`;
    }
    case "bulletList":
      return listMd(n, false, "") + "\n";
    case "orderedList":
      return listMd(n, true, "") + "\n";
    case "taskList":
      return taskMd(n, "") + "\n";
    case "table":
      return tableMd(n) + "\n";
    default:
      return n.content ? mdBlocks(n.content) : "";
  }
}

export function listMd(node, ordered, indent) {
  let out = ''
  ;(node.content || []).forEach((li, i) => {
    const marker = ordered ? (i + 1) + '.' : '-'; let first = '', rest = ''
    ;(li.content || []).forEach((ch, ci) => {
      if (ch.type === 'paragraph')       { const t = mdInline(ch.content); if (ci === 0) first = t; else rest += '\n' + indent + '  ' + t }
      else if (ch.type === 'bulletList') rest += '\n' + listMd(ch, false, indent + '  ')
      else if (ch.type === 'orderedList') rest += '\n' + listMd(ch, true, indent + '  ')
    })
    out += indent + marker + ' ' + first + rest + '\n'
  })
  return out
}

export function taskMd(node, indent) {
  const MAP = { todo: '[ ]', doing: '[>]', done: '[x]', cancelled: '[-]' }
  return (node.content || []).map(li => {
    const st = (li.attrs && li.attrs.state) || ((li.attrs && li.attrs.checked) ? 'done' : 'todo')
    const p  = (li.content || []).find(c => c.type === 'paragraph')
    return indent + '- ' + (MAP[st] || '[ ]') + ' ' + (p ? mdInline(p.content) : '')
  }).join('\n') + '\n'
}

export function tableMd(node) {
  const rows = (node.content || []).map(tr => (tr.content || []).map(cell => {
    let inl = []; (cell.content || []).forEach(b => { if (b.content) inl = inl.concat(b.content) })
    return mdInline(inl).replace(/\|/g, '\\|')
  }))
  if (!rows.length) return ''
  const head = rows[0]
  let out = '| ' + head.join(' | ') + ' |\n| ' + head.map(() => '---').join(' | ') + ' |\n'
  rows.slice(1).forEach(r => out += '| ' + r.join(' | ') + ' |\n')
  return out
}

export function textOf(n)        { return (n.content || []).map(c => c.text || '').join('') }

export function blockLines(cont) { return (cont || []).map(b => b.content ? mdInline(b.content) : '').filter(x => x !== '') }

export function mdInline(nodes)  { return (nodes || []).map(mdInlineNode).join('') }

export function mdInlineNode(n) {
  if (n.type === 'hardBreak') return '  \n'
  if (n.type !== 'text') return ''
  let t = n.text || ''; const m = n.marks || []
  const has = x => m.some(k => k.type === x), mk = x => m.find(k => k.type === x)
  if (has('code'))      return '`' + t + '`'
  if (has('italic'))    t = '*' + t + '*'
  if (has('bold'))      t = '**' + t + '**'
  if (has('strike'))    t = '~~' + t + '~~'
  if (has('highlight')) { const c = mk('highlight').attrs.color; t = c ? '<mark style="background:' + c + '">' + t + '</mark>' : '==' + t + '==' }
  if (has('underline')) t = '<u>' + t + '</u>'
  if (has('textStyle') && mk('textStyle').attrs.color) t = '<span style="color:' + mk('textStyle').attrs.color + '">' + t + '</span>'
  if (has('link'))      t = '[' + t + '](' + mk('link').attrs.href + ')'
  return t
}
