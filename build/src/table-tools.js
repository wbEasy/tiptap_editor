// Moving table rows and columns, cell and row backgrounds.
import { TextSelection } from '@tiptap/pm/state'

/* ---- Table helper functions ---- */
export function moveTableRow(editor, direction) {
  const { state, dispatch } = editor.view
  const $anchor = state.selection.$anchor
  let tableDepth = -1, rowDepth = -1
  for (let d = $anchor.depth; d > 0; d--) {
    const name = $anchor.node(d).type.name
    if (name === 'table'    && tableDepth < 0) tableDepth = d
    if (name === 'tableRow' && rowDepth   < 0) rowDepth   = d
  }
  if (tableDepth < 0 || rowDepth < 0) return
  const tableNode = $anchor.node(tableDepth)
  const tablePos  = $anchor.before(tableDepth)
  const rowPos    = $anchor.before(rowDepth)
  let currentIndex = -1
  tableNode.forEach((_, offset, idx) => { if (tablePos + 1 + offset === rowPos) currentIndex = idx })
  if (currentIndex < 0) return
  const targetIndex = currentIndex + direction
  if (targetIndex < 0 || targetIndex >= tableNode.childCount) return
  const cursorInRow = $anchor.pos - rowPos
  const rows = []; tableNode.forEach(child => rows.push(child))
  ;[rows[currentIndex], rows[targetIndex]] = [rows[targetIndex], rows[currentIndex]]
  let newRowNodeStart = tablePos + 1
  for (let i = 0; i < targetIndex; i++) newRowNodeStart += rows[i].nodeSize
  const newTable = tableNode.type.create(tableNode.attrs, rows, tableNode.marks)
  const tr = state.tr.replaceWith(tablePos, tablePos + tableNode.nodeSize, newTable)
  tr.setSelection(TextSelection.create(tr.doc, newRowNodeStart + cursorInRow))
  dispatch(tr); editor.commands.focus()
}

export function moveTableColumn(editor, direction) {
  const { state, dispatch } = editor.view
  const $anchor = state.selection.$anchor
  let tableDepth = -1, cellDepth = -1
  for (let d = $anchor.depth; d > 0; d--) {
    const name = $anchor.node(d).type.name
    if (name === 'table' && tableDepth < 0) tableDepth = d
    if ((name === 'tableCell' || name === 'tableHeader') && cellDepth < 0) cellDepth = d
  }
  if (tableDepth < 0 || cellDepth < 0) return
  const tableNode = $anchor.node(tableDepth)
  const tablePos  = $anchor.before(tableDepth)
  const rowNode   = $anchor.node(cellDepth - 1)
  const rowPos    = $anchor.before(cellDepth - 1)
  const cellPos   = $anchor.before(cellDepth)
  let colIndex = -1, rowIndex = -1
  rowNode.forEach((_, offset, idx) => { if (rowPos + 1 + offset === cellPos) colIndex = idx })
  tableNode.forEach((_, offset, idx) => { if (tablePos + 1 + offset === rowPos) rowIndex = idx })
  if (colIndex < 0 || rowIndex < 0) return
  const targetCol = colIndex + direction
  const cursorInCell = $anchor.pos - cellPos
  const newRows = []
  let valid = true
  tableNode.forEach(row => {
    if (targetCol < 0 || targetCol >= row.childCount) { valid = false; return }
    const cells = []; row.forEach(c => cells.push(c))
    ;[cells[colIndex], cells[targetCol]] = [cells[targetCol], cells[colIndex]]
    newRows.push(row.type.create(row.attrs, cells, row.marks))
  })
  if (!valid) return
  let newRowNodeStart = tablePos + 1
  for (let i = 0; i < rowIndex; i++) newRowNodeStart += newRows[i].nodeSize
  let cellOffset = 0
  for (let i = 0; i < targetCol; i++) cellOffset += newRows[rowIndex].child(i).nodeSize
  const newCellPos = newRowNodeStart + 1 + cellOffset
  const newTable = tableNode.type.create(tableNode.attrs, newRows, tableNode.marks)
  const tr = state.tr.replaceWith(tablePos, tablePos + tableNode.nodeSize, newTable)
  tr.setSelection(TextSelection.create(tr.doc, newCellPos + cursorInCell))
  dispatch(tr); editor.commands.focus()
}

export function setCellBg(editor, color) {
  const { state, dispatch } = editor.view
  const $a = state.selection.$anchor; let tr = state.tr
  for (let d = $a.depth; d > 0; d--) {
    const n = $a.node(d)
    if (n.type.name === 'tableCell' || n.type.name === 'tableHeader') {
      tr = tr.setNodeMarkup($a.before(d), undefined, { ...n.attrs, backgroundColor: color || null })
      break
    }
  }
  dispatch(tr); editor.commands.focus()
}

export function setRowBg(editor, color) {
  const { state, dispatch } = editor.view
  const $a = state.selection.$anchor; let tr = state.tr
  let rowDepth = -1
  for (let d = $a.depth; d > 0; d--) { if ($a.node(d).type.name === 'tableRow') { rowDepth = d; break } }
  if (rowDepth < 0) return
  const rowNode = $a.node(rowDepth), rowPos = $a.before(rowDepth)
  rowNode.forEach((cell, offset) => {
    if (cell.type.name === 'tableCell' || cell.type.name === 'tableHeader')
      tr = tr.setNodeMarkup(rowPos + 1 + offset, undefined, { ...cell.attrs, backgroundColor: color || null })
  })
  dispatch(tr); editor.commands.focus()
}
