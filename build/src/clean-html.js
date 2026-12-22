

/* =========================================================
   HTML cleanup (for drop import)
========================================================= */
export function cleanHtml(raw) {
  const parser = new DOMParser()
  const doc    = parser.parseFromString(raw, 'text/html')
  const body   = doc.body

  // Remove script / style / meta / link tags
  body.querySelectorAll('script,style,meta,link,head').forEach(el => el.remove())

  // Strip MS Office / Word noise attributes
  body.querySelectorAll('*').forEach(el => {
    for (const attr of [...el.attributes]) {
      const n = attr.name.toLowerCase()
      if (n.startsWith('mso-') || n.startsWith('o:') || n === 'class' && /mso/i.test(attr.value)) {
        el.removeAttribute(attr.name)
      }
    }
    // Remove empty spans that only carry formatting noise
    if (el.tagName === 'SPAN' && !el.hasAttributes() && el.textContent === el.innerHTML) {
      el.replaceWith(document.createTextNode(el.textContent))
    }
  })

  return body.innerHTML
}
