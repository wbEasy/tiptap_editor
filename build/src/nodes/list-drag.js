import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { DRAG_DOTS } from '../ui/icons.js'

/* =========================================================
   ListDrag — custom listItem nodeView: explicit marker + DnD
========================================================= */
export function listItemPos($p) {
  for (let d = $p.depth; d > 0; d--) { if ($p.node(d).type.name === 'listItem') return $p.before(d) }
  return null
}

export function moveListItemBranch(view, srcPos, tgtPos, after) {
  const doc = view.state.doc
  const srcNode = doc.nodeAt(srcPos), tgtNode = doc.nodeAt(tgtPos)
  if (!srcNode || !tgtNode || srcNode.type.name !== 'listItem' || tgtNode.type.name !== 'listItem') return false
  const srcEnd = srcPos + srcNode.nodeSize
  if (tgtPos >= srcPos && tgtPos < srcEnd) return false
  const insertPos = after ? tgtPos + tgtNode.nodeSize : tgtPos
  if (insertPos === srcPos) return false
  const tr = view.state.tr
  tr.insert(insertPos, srcNode)
  const $src = doc.resolve(srcPos), parent = $src.parent
  const sole = /(bulletList|orderedList)/.test(parent.type.name) && parent.childCount === 1
  const delFrom = sole ? $src.before($src.depth) : srcPos
  const delTo   = sole ? $src.after($src.depth)  : srcEnd
  tr.delete(tr.mapping.map(delFrom), tr.mapping.map(delTo))
  if (tr.docChanged) { view.dispatch(tr); return true }
  return false
}

export function moveListItemAsChild(view, srcPos, tgtPos) {
  const doc = view.state.doc
  const srcNode = doc.nodeAt(srcPos), tgtNode = doc.nodeAt(tgtPos)
  if (!srcNode || !tgtNode || srcNode.type.name !== 'listItem' || tgtNode.type.name !== 'listItem') return false
  const srcEnd = srcPos + srcNode.nodeSize
  if (tgtPos >= srcPos && tgtPos < srcEnd) return false
  const para = tgtNode.firstChild; if (!para) return false
  const $tgt = doc.resolve(tgtPos), tgtParentType = $tgt.parent.type
  const hasNested = tgtNode.childCount > 1 && /List/.test(tgtNode.child(1).type.name)
  const tr = view.state.tr
  if (hasNested) { tr.insert(tgtPos + 1 + para.nodeSize + 1, srcNode) }
  else { tr.insert(tgtPos + 1 + para.nodeSize, tgtParentType.create(null, srcNode)) }
  const $src = doc.resolve(srcPos), parent = $src.parent
  const sole = /(bulletList|orderedList)/.test(parent.type.name) && parent.childCount === 1
  const delFrom = sole ? $src.before($src.depth) : srcPos
  const delTo   = sole ? $src.after($src.depth)  : srcEnd
  tr.delete(tr.mapping.map(delFrom), tr.mapping.map(delTo))
  if (tr.docChanged) { view.dispatch(tr); return true }
  return false
}

export const ListDrag = Extension.create({
  name: 'listDrag',
  addProseMirrorPlugins() {
    return [new Plugin({ props: { nodeViews: {
      listItem: (node, view, getPos) => {
        const li = document.createElement('li'); li.className = 'ev-list-li'
        const drag = document.createElement('span')
        drag.className = 'ev-list-drag'; drag.contentEditable = 'false'; drag.innerHTML = DRAG_DOTS
        drag.setAttribute('draggable', 'false')
        drag.addEventListener('dragstart', e => e.preventDefault())
        drag.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation() })
        drag.addEventListener('pointerdown', ev => {
          if (ev.button !== 0) return
          ev.preventDefault(); ev.stopPropagation()
          const srcPos = typeof getPos === 'function' ? getPos() : null; if (srcPos == null) return
          const srcNode = view.state.doc.nodeAt(srcPos); if (!srcNode) return
          const srcEnd = srcPos + srcNode.nodeSize
          const sx = ev.clientX, sy = ev.clientY
          try { drag.setPointerCapture(ev.pointerId) } catch (_) {}
          let cur = null, started = false, ghost = null, line = null
          const begin = () => {
            started = true
            let kids = 0; srcNode.descendants(n => { if (n.type.name === 'listItem') kids++ })
            ghost = document.createElement('div'); ghost.className = 'ev-drag-ghost'
            ghost.innerHTML = '<span class="ev-drag-ghost-text"></span>' + (kids > 0 ? '<span class="ev-drag-ghost-badge">+' + kids + '</span>' : '')
            ghost.firstChild.textContent = (srcNode.textContent || 'Item').slice(0, 60)
            line = document.createElement('div'); line.className = 'ev-drop-line'
            document.body.append(ghost, line); document.body.style.userSelect = 'none'
          }
          const onMove = e => {
            if (!started) { if (Math.hypot(e.clientX - sx, e.clientY - sy) < 4) return; begin() }
            if (ghost) { ghost.style.left = (e.clientX + 14) + 'px'; ghost.style.top = (e.clientY - 8) + 'px' }
            const co = view.posAtCoords({ left: e.clientX, top: e.clientY })
            if (!co) { if (line) line.style.display = 'none'; cur = null; return }
            const tgtPos = listItemPos(view.state.doc.resolve(co.pos))
            if (tgtPos == null || (tgtPos >= srcPos && tgtPos < srcEnd)) { if (line) line.style.display = 'none'; cur = null; return }
            const tliDom = view.nodeDOM(tgtPos)
            const tliEl = tliDom && (tliDom.nodeType === 1 ? tliDom : tliDom.parentElement)
            if (!tliEl) { if (line) line.style.display = 'none'; cur = null; return }
            const hr = tliEl.getBoundingClientRect()
            const rel = (e.clientY - hr.top) / (hr.height || 1)
            let mode, top
            if (rel < 0.25)      { mode = 'before'; top = hr.top }
            else if (rel > 0.75) { mode = 'after';  top = hr.bottom }
            else                 { mode = 'child';  top = hr.bottom }
            cur = { pos: tgtPos, mode }
            line.classList.toggle('child', mode === 'child')
            line.style.display = 'block'; line.style.left = hr.left + 'px'; line.style.width = hr.width + 'px'; line.style.top = top + 'px'
          }
          const finish = () => {
            drag.removeEventListener('pointermove', onMove); drag.removeEventListener('pointerup', onUp); drag.removeEventListener('pointercancel', onUp)
            try { drag.releasePointerCapture(ev.pointerId) } catch (_) {}
            if (ghost) ghost.remove(); if (line) line.remove(); document.body.style.userSelect = ''
          }
          const onUp = () => {
            const c = started ? cur : null; finish()
            if (c) { if (c.mode === 'child') moveListItemAsChild(view, srcPos, c.pos); else moveListItemBranch(view, srcPos, c.pos, c.mode === 'after') }
          }
          drag.addEventListener('pointermove', onMove); drag.addEventListener('pointerup', onUp); drag.addEventListener('pointercancel', onUp)
        })
        const marker = document.createElement('span')
        marker.className = 'ev-list-marker'; marker.contentEditable = 'false'
        const content = document.createElement('div')
        li.append(drag, marker, content)
        return { dom: li, contentDOM: content,
          update(u) { return u.type.name === 'listItem' },
          ignoreMutation(m) { return m.type === 'attributes' || drag === m.target || drag.contains(m.target) || marker === m.target }
        }
      }
    } } })]
  }
})
