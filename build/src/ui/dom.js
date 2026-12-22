

export function enhanceSelect(select) {
  let wbeSelect = window.WbeSelect;
  if (!wbeSelect) return;
  if (select._wsr) {
    let instance = wbeSelect.get(select);
    if (instance) {
      instance.refresh();
    }
    return;
  }
  let tries = 0;
  let init = () => {
    if (select.isConnected) {
      select._wsr = 1;
      try {
        wbeSelect.init(select, { useSearch: false, fixedDropdown: true, openOnFocus: false });
      } catch (e) {
      }
    } else if (tries++ < 80) {
      requestAnimationFrame(init);
    }
  };
  requestAnimationFrame(init);
}

export function formatDatetime(iso) {
  if (!iso) return '—'
  const d = new Date(iso); if (isNaN(d)) return iso
  const p = n => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/* =========================================================
   UI helpers
========================================================= */
export function el(tag, cls, attrs) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (attrs) Object.assign(e, attrs)
  return e
}

export function place(domEl, rect) {
  if (!rect) return
  const mw = domEl.offsetWidth, mh = domEl.offsetHeight
  let left = rect.left, top = rect.bottom + 6
  if (top + mh > innerHeight - 12) top = Math.max(12, rect.top - mh - 6)
  if (left + mw > innerWidth  - 12) left = innerWidth - mw - 12
  domEl.style.left = Math.max(12, left) + 'px'; domEl.style.top = Math.max(12, top) + 'px'
}

export function itemHTML(c, i, active) {
  return '<div class="ev-menu-item' + (i === active ? ' active' : '') + '" data-i="' + i + '">' +
    '<div class="ev-mi-icon">' + c.icon + '</div>' +
    '<div class="ev-mi-title">' + c.title + '</div>' +
    (c.hint ? '<span class="ev-mi-key">' + c.hint + '</span>' : '') + '</div>'
}
