import TaskItem from '@tiptap/extension-task-item'

/* ---- Task: 4 states + branch drag ---- */
export const TASK_STATES = ['todo', 'doing', 'done', 'cancelled']

export const TASK_ICON   = { todo: '', doing: '▶', done: '✓', cancelled: '✕' }

export function taskItemPos($p) { for (let d = $p.depth; d > 0; d--) { if ($p.node(d).type.name === 'taskItem') return $p.before(d) } return null }

export function moveTaskBranch(view, srcPos, tgtPos, after) {
  const doc = view.state.doc
  const srcNode = doc.nodeAt(srcPos), tgtNode = doc.nodeAt(tgtPos)
  if (!srcNode || !tgtNode || srcNode.type.name !== 'taskItem' || tgtNode.type.name !== 'taskItem') return false
  const srcEnd = srcPos + srcNode.nodeSize
  if (tgtPos >= srcPos && tgtPos < srcEnd) return false
  const insertPos = after ? tgtPos + tgtNode.nodeSize : tgtPos
  if (insertPos === srcPos) return false
  const tr = view.state.tr
  tr.insert(insertPos, srcNode)
  const $src = doc.resolve(srcPos), parent = $src.parent
  const sole = /(taskList|bulletList|orderedList)/.test(parent.type.name) && parent.childCount === 1
  const delFrom = sole ? $src.before($src.depth) : srcPos
  const delTo   = sole ? $src.after($src.depth)  : srcEnd
  tr.delete(tr.mapping.map(delFrom), tr.mapping.map(delTo))
  if (tr.docChanged) { view.dispatch(tr); return true }
  return false
}

export function moveTaskAsChild(view, srcPos, tgtPos) {
  const doc = view.state.doc
  const srcNode = doc.nodeAt(srcPos), tgtNode = doc.nodeAt(tgtPos)
  if (!srcNode || !tgtNode || srcNode.type.name !== 'taskItem' || tgtNode.type.name !== 'taskItem') return false
  const srcEnd = srcPos + srcNode.nodeSize
  if (tgtPos >= srcPos && tgtPos < srcEnd) return false
  const para = tgtNode.firstChild; if (!para) return false
  const hasNested = tgtNode.childCount > 1 && tgtNode.child(1).type.name === 'taskList'
  const tr = view.state.tr
  if (hasNested) {
    tr.insert(tgtPos + 1 + para.nodeSize + 1, srcNode)
  } else {
    const wrapper = view.state.schema.nodes.taskList.create(null, srcNode)
    tr.insert(tgtPos + 1 + para.nodeSize, wrapper)
  }
  const $src = doc.resolve(srcPos), parent = $src.parent
  const sole = /(taskList|bulletList|orderedList)/.test(parent.type.name) && parent.childCount === 1
  const delFrom = sole ? $src.before($src.depth) : srcPos
  const delTo   = sole ? $src.after($src.depth)  : srcEnd
  tr.delete(tr.mapping.map(delFrom), tr.mapping.map(delTo))
  if (tr.docChanged) { view.dispatch(tr); return true }
  return false
}

export function makeTask() {
  return TaskItem.extend({
    addAttributes() {
      return {
        checked: { default: false, keepOnSplit: false, parseHTML: el => el.getAttribute('data-checked') === 'true', renderHTML: a => ({ 'data-checked': a.checked ? 'true' : 'false' }) },
        state:   { default: 'todo', keepOnSplit: false, parseHTML: el => el.getAttribute('data-state') || (el.getAttribute('data-checked') === 'true' ? 'done' : 'todo'), renderHTML: a => ({ 'data-state': a.state }) },
      }
    },
    addNodeView() {
      return ({ node, getPos, editor }) => {
        const view    = editor.view
        const li      = document.createElement('li'); li.setAttribute('data-type', 'taskItem')
        const drag    = document.createElement('span'); drag.className = 'ev-task-drag'; drag.contentEditable = 'false'
        drag.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="5" r="1" fill="currentColor"/><circle cx="15" cy="5" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="19" r="1" fill="currentColor"/><circle cx="15" cy="19" r="1" fill="currentColor"/></svg>'
        drag.setAttribute('draggable', 'false')
        const box     = document.createElement('span'); box.className = 'ev-check'; box.contentEditable = 'false'
        const content = document.createElement('div')
        const paint   = s => { s = s || 'todo'; li.dataset.state = s; box.dataset.state = s; box.textContent = TASK_ICON[s] || '' }
        paint(node.attrs.state)
        box.addEventListener('mousedown', ev => {
          ev.preventDefault(); ev.stopPropagation()
          const pos = typeof getPos === 'function' ? getPos() : null; if (pos == null) return
          const cur = (view.state.doc.nodeAt(pos) || { attrs: {} }).attrs.state || 'todo'
          const next = TASK_STATES[(TASK_STATES.indexOf(cur) + 1) % TASK_STATES.length]
          editor.chain().focus().command(({ tr }) => { tr.setNodeAttribute(pos, 'state', next); tr.setNodeAttribute(pos, 'checked', next === 'done'); return true }).run()
        })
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
            let kids = 0; srcNode.descendants(n => { if (n.type.name === 'taskItem') kids++ })
            ghost = document.createElement('div'); ghost.className = 'ev-drag-ghost'
            ghost.innerHTML = '<span class="ev-drag-ghost-text"></span>' + (kids > 0 ? '<span class="ev-drag-ghost-badge">+' + kids + '</span>' : '')
            ghost.firstChild.textContent = (srcNode.textContent || 'Task').slice(0, 60)
            line = document.createElement('div'); line.className = 'ev-drop-line'
            document.body.append(ghost, line); document.body.style.userSelect = 'none'
          }
          const onMove = e => {
            if (!started) { if (Math.hypot(e.clientX - sx, e.clientY - sy) < 4) return; begin() }
            if (ghost) { ghost.style.left = (e.clientX + 14) + 'px'; ghost.style.top = (e.clientY - 8) + 'px' }
            const co = view.posAtCoords({ left: e.clientX, top: e.clientY })
            if (!co) { line.style.display = 'none'; cur = null; return }
            const tgtPos = taskItemPos(view.state.doc.resolve(co.pos))
            if (tgtPos == null || (tgtPos >= srcPos && tgtPos < srcEnd)) { line.style.display = 'none'; cur = null; return }
            const tli = view.nodeDOM(tgtPos); if (!tli || !tli.querySelector) { line.style.display = 'none'; cur = null; return }
            const inner = tli.querySelector(':scope > div')
            const head  = (inner && inner.firstElementChild) || tli
            const hr = head.getBoundingClientRect(), lr = tli.getBoundingClientRect()
            const rel = (e.clientY - hr.top) / (hr.height || 1)
            let mode, left, width, top
            if (rel < 0.25)      { mode = 'before'; left = hr.left; width = hr.width; top = hr.top }
            else if (rel > 0.75) { mode = 'after';  left = hr.left; width = hr.width; top = lr.bottom }
            else                  { mode = 'child';  left = hr.left + 22; width = Math.max(48, hr.width - 22); top = hr.bottom }
            cur = { pos: tgtPos, mode }
            line.classList.toggle('child', mode === 'child')
            line.style.display = 'block'; line.style.left = left + 'px'; line.style.width = width + 'px'; line.style.top = top + 'px'
          }
          const finish = () => {
            drag.removeEventListener('pointermove', onMove)
            drag.removeEventListener('pointerup', onUp)
            drag.removeEventListener('pointercancel', onCancel)
            try { drag.releasePointerCapture(ev.pointerId) } catch (_) {}
            if (ghost) ghost.remove(); if (line) line.remove(); document.body.style.userSelect = ''
          }
          const onUp     = () => { const c = started ? cur : null; finish(); if (c) { if (c.mode === 'child') moveTaskAsChild(view, srcPos, c.pos); else moveTaskBranch(view, srcPos, c.pos, c.mode === 'after') } }
          const onCancel = () => { finish() }
          drag.addEventListener('pointermove', onMove)
          drag.addEventListener('pointerup',   onUp)
          drag.addEventListener('pointercancel', onCancel)
        })
        li.append(drag, box, content)
        return {
          dom: li, contentDOM: content,
          update(u) { if (u.type.name !== node.type.name) return false; paint(u.attrs.state); return true },
          ignoreMutation(m) { return m.type === 'attributes' || drag === m.target || box === m.target || box.contains(m.target) }
        }
      }
    },
  })
}
