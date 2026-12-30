import { Extension } from '@tiptap/core'
import { NodeSelection, Plugin } from '@tiptap/pm/state'

/* =========================================================
   BlockDrag — the six dots left of a block, to move it
   (list items have dots of their own, see list-drag.js)
========================================================= */
const WIDTH  = 22    // from the left edge of the dots to the block
const HEIGHT = 24    // both as in editor.css (.drag-handle)
const AHEAD  = 72    // the pointer is often left of the block: look for it this far to the right
const LINGER = 500   // ms the dots stay after the pointer has left the editor

// Blocks with dots of their own inside another block; at the top level every block has them
const NESTED = 'li, p:not(:first-child), pre, blockquote, h1, h2, h3, h4, h5, h6'

function blockAt(view, x, y) {
  const root = view.dom, box = root.getBoundingClientRect()
  const probe = Math.min(Math.max(x + AHEAD, box.left + 1), box.right - 2)
  return document.elementsFromPoint(probe, y)
    .find(el => el !== root && root.contains(el) && (el.parentElement === root || el.matches(NESTED)))
    // a narrow block (small image) that ends before the probe
    || [...root.children].find(el => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y })
}

// Position before the innermost node that is drawn by el or around it
function blockPos(view, el) {
  const $pos = view.state.doc.resolve(view.posAtDOM(el, 0))
  const draws = pos => { const dom = view.nodeDOM(pos); return !!dom && dom.contains(el) }
  if ($pos.nodeAfter && draws($pos.pos)) return $pos.pos   // images, rules, galleries: nothing to be inside of
  for (let d = $pos.depth; d > 0; d--) if (draws($pos.before(d))) return $pos.before(d)
  return null
}

// The block at pos, or all selected blocks if it is one of them
function draggedRange(state, pos) {
  const $pos = state.doc.resolve(pos), end = pos + $pos.nodeAfter.nodeSize, sel = state.selection
  if (!sel.empty && !(sel instanceof NodeSelection)) {
    const range = sel.$from.blockRange(sel.$to, node => node === $pos.parent)
    if (range && range.start <= pos && range.end >= end) return { from: range.start, to: range.end }
  }
  return { from: pos, to: end }
}

function dragHandle(view) {
  const host = view.dom.parentElement
  const handle = document.createElement('div')
  handle.className = 'drag-handle hide'
  handle.draggable = true
  host.append(handle)

  let block = null     // the element the dots belong to
  let held = false     // mouse button down on the dots: they stay where they are
  let leaving = 0

  const hide = () => { clearTimeout(leaving); block = null; handle.classList.add('hide') }

  const show = el => {
    if (!el.isConnected) return hide()
    block = el
    const css = getComputedStyle(el), rect = el.getBoundingClientRect()
    const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.2
    // measured instead of assumed: in a transformed dialog "fixed" does not start at the window
    handle.style.left = handle.style.top = '0px'
    const zero = handle.getBoundingClientRect()
    handle.style.left = (rect.left - WIDTH - zero.left) + 'px'
    handle.style.top  = (rect.top + parseFloat(css.paddingTop) + (line - HEIGHT) / 2 - zero.top) + 'px'
    handle.classList.remove('hide')
  }

  const onMove = e => {
    if (held || !view.editable) return
    clearTimeout(leaving)
    if (e.target === handle) return
    if (e.buttons) return hide()                         // text is being selected
    const el = blockAt(view, e.clientX, e.clientY)
    if (!el) return                                      // between two blocks: the dots stay
    if (el.matches('li, ul, ol') || el.closest('.not-draggable')) return hide()
    show(el)
  }
  const onLeave  = () => { if (!held) { clearTimeout(leaving); leaving = setTimeout(hide, LINGER) } }
  const onScroll = () => { if (block && !held) show(block) }
  const onKey    = () => { if (!held) hide() }
  const onDown   = e => { if (e.button === 0) { held = true; clearTimeout(leaving) } }
  const release  = () => { held = false }

  const onDragStart = e => {
    const pos = block && block.isConnected && e.dataTransfer ? blockPos(view, block) : null
    if (pos == null) { e.preventDefault(); return release() }
    view.focus()
    const { from, to } = draggedRange(view.state, pos)
    const single = from + view.state.doc.nodeAt(from).nodeSize === to ? NodeSelection.create(view.state.doc, from) : null
    if (single && NodeSelection.isSelectable(single.node)) view.dispatch(view.state.tr.setSelection(single))
    const slice = view.state.doc.slice(from, to)
    const { dom, text } = view.serializeForClipboard(slice)
    e.dataTransfer.clearData()
    e.dataTransfer.setData('text/html', dom.innerHTML)
    e.dataTransfer.setData('text/plain', text)
    e.dataTransfer.effectAllowed = 'copyMove'
    e.dataTransfer.setDragImage(block, 0, 0)
    // On a drop ProseMirror takes the block out with node.replace(). Without "node" it deletes the
    // selection, which the browser may have changed by then: the block was copied instead of moved.
    view.dragging = { slice, move: true, node: single || { replace: tr => tr.deleteRange(from, to) } }
  }
  const onDrag = () => { if (block) hide() }              // not in dragstart: Chrome would cancel the drag
  const onDragEnd = () => {
    const dragging = view.dragging
    release(); hide()
    setTimeout(() => { if (view.dragging === dragging) view.dragging = null }, 50)
  }

  host.addEventListener('mousemove', onMove)
  host.addEventListener('mouseleave', onLeave)
  view.dom.addEventListener('keydown', onKey)
  window.addEventListener('scroll', onScroll, { capture: true, passive: true })
  document.addEventListener('mouseup', release, true)
  handle.addEventListener('mousedown', onDown)
  handle.addEventListener('dragstart', onDragStart)
  handle.addEventListener('drag', onDrag)
  handle.addEventListener('dragend', onDragEnd)

  return {
    update() { if (block && !held) show(block) },
    destroy() {
      hide()
      host.removeEventListener('mousemove', onMove)
      host.removeEventListener('mouseleave', onLeave)
      view.dom.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener('mouseup', release, true)
      handle.remove()
    },
  }
}

export const BlockDrag = Extension.create({
  name: 'blockDrag',
  addProseMirrorPlugins() { return [new Plugin({ view: dragHandle })] },
})
