import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'

/* =========================================================
   Table — cell background colour attribute
========================================================= */
export const bgAttr = {
  backgroundColor: {
    default: null,
    parseHTML: el => el.style.backgroundColor || null,
    renderHTML: a => a.backgroundColor ? { style: `background-color:${a.backgroundColor}` } : {},
  }
}

export const CustomTableCell   = TableCell.extend({   addAttributes() { return { ...this.parent?.(), ...bgAttr } } })

export const CustomTableHeader = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...bgAttr } } })
