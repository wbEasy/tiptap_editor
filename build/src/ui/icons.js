

export const DRAG_DOTS = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>'

/* =========================================================
   Slash command list
========================================================= */
export function ti(p) { // tabler icon wrapper
  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`
}

export const TI = {
  anchor: ti('<path d="M12 9v12m-8 -8a8 8 0 0 0 16 0m1 0h-2m-14 0h-2"/><path d="M9 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/>'),
  h1: ti('<path d="M19 18v-8l-2 2"/><path d="M4 6v12"/><path d="M12 6v12"/><path d="M11 18h2"/><path d="M3 18h2"/><path d="M4 12h8"/><path d="M3 6h2"/><path d="M11 6h2"/>'),
  h2: ti('<path d="M17 12a2 2 0 1 1 4 0c0 .591-.417 1.318-.816 1.858l-3.184 4.143 4 0"/><path d="M4 6v12"/><path d="M12 6v12"/><path d="M11 18h2"/><path d="M3 18h2"/><path d="M4 12h8"/><path d="M3 6h2"/><path d="M11 6h2"/>'),
  h3: ti('<path d="M19 14a2 2 0 1 0-2-2"/><path d="M17 16a2 2 0 1 0 2-2"/><path d="M4 6v12"/><path d="M12 6v12"/><path d="M11 18h2"/><path d="M3 18h2"/><path d="M4 12h8"/><path d="M3 6h2"/><path d="M11 6h2"/>'),
  text: ti('<path d="M13 4v16"/><path d="M17 4v16"/><path d="M19 4h-9.5a4.5 4.5 0 0 0 0 9h3.5"/>'),
  task: ti('<rect x="3" y="3" width="7" height="7" rx="1"/><polyline points="5,6.5 6.5,8 9,5"/><line x1="14" y1="7" x2="20" y2="7"/><rect x="3" y="14" width="7" height="7" rx="1"/><line x1="14" y1="17" x2="20" y2="17"/>'),
  bullet: ti('<path d="M9 6l11 0"/><path d="M9 12l11 0"/><path d="M9 18l11 0"/><path d="M5 6l0 .01"/><path d="M5 12l0 .01"/><path d="M5 18l0 .01"/>'),
  number: ti('<path d="M11 6h9"/><path d="M11 12h9"/><path d="M12 18h8"/><path d="M4 16a2 2 0 1 1 4 0c0 .591-.5 1-1 1.5l-3 2.5h4"/><path d="M6 10v-6l-2 2"/>'),
  quote: ti('<path d="M6 15h15"/><path d="M21 19h-15"/><path d="M15 11h6"/><path d="M21 7h-6"/><path d="M9 9h1a1 1 0 1 1-1 1v-2.5a2 2 0 0 1 2-2"/><path d="M3 9h1a1 1 0 1 1-1 1v-2.5a2 2 0 0 1 2-2"/>'),
  code: ti('<rect x="1.5" y="3.5" width="21" height="17" rx="2.5"/><g stroke-width="1.6"><polyline points="7.8,9 4.8,12 7.8,15"/><polyline points="16.2,9 19.2,12 16.2,15"/><line x1="13.2" y1="8" x2="10.8" y2="16"/></g>'),
  filetree: ti('<path d="M15 3v4a1 1 0 0 0 1 1h4"/><path d="M18 17h-7a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h4l5 5v7a2 2 0 0 1-2 2"/><path d="M16 17v2a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h2"/>'),
  pagetree: ti('<path fill="currentColor" stroke="none" d="M10.115,2.56C10.667,2.56 11.115,3.008 11.115,3.56L11.115,7.047C11.115,7.599 10.667,8.047 10.115,8.047L8.115,8.047L8.115,10L12.769,10L12.769,9.257C12.769,8.705 13.217,8.257 13.769,8.257L19.769,8.257C20.321,8.257 20.769,8.705 20.769,9.257L20.769,12.743C20.769,13.295 20.321,13.743 19.769,13.743L13.769,13.743C13.217,13.743 12.769,13.295 12.769,12.743L12.769,12L8.115,12L8.115,16.974L12.769,16.974L12.769,16.23C12.769,15.678 13.217,15.23 13.769,15.23L19.769,15.23C20.321,15.23 20.769,15.678 20.769,16.23L20.769,19.717C20.769,20.269 20.321,20.717 19.769,20.717L13.769,20.717C13.217,20.717 12.769,20.269 12.769,19.717L12.769,18.974L7.115,18.974C6.563,18.974 6.115,18.526 6.115,17.974L6.115,8.047L4.115,8.047C3.563,8.047 3.115,7.599 3.115,7.047L3.115,3.56C3.115,3.008 3.563,2.56 4.115,2.56L10.115,2.56ZM18.769,16.974L14.769,16.974L14.769,18.974L18.769,18.974L18.769,16.974ZM18.769,10L14.769,10L14.769,12L18.769,12L18.769,10ZM9.185,4.325L5.046,4.325L5.046,6.211L9.185,6.211L9.185,4.325Z"/>'),
  toggle: ti('<path d="M7 7l5 5-5 5"/><path d="M13 7l5 5-5 5"/>'),
  image: ti('<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-12a3 3 0 0 1-3-3v-12"/><path d="M3 16l5-5c.928-.893 2.072-.893 3 0l5 5"/><path d="M14 14l1-1c.928-.893 2.072-.893 3 0l3 3"/>'),
  gallery: ti('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
  divider: ti('<path d="M3 12l0 .01"/><path d="M7 12l10 0"/><path d="M21 12l0 .01"/>'),
  table: ti('<path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2v-14"/><path d="M3 10h18"/><path d="M10 3v18"/>'),
  callout: ti('<path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636-2.87l-8.106-13.536a1.914 1.914 0 0 0-3.274 0"/><path d="M12 9h.01"/><path d="M11 12h1v4h1"/>'),
  highlight: ti('<path d="M3 19h4l10.5-10.5a2.828 2.828 0 1 0-4-4l-10.5 10.5v4"/><path d="M12.5 5.5l4 4"/><path d="M4.5 13.5l4 4"/><path d="M21 15v4h-8l4-4h4"/>'),
  palette: ti('<path d="M12 21a9 9 0 0 1 0-18c4.97 0 9 3.582 9 8c0 1.06-.474 2.078-1.318 2.828c-.844.75-1.989 1.172-3.182 1.172h-2.5a2 2 0 0 0-1 3.75a1.3 1.3 0 0 1-1 2.25"/><path d="M7.5 10.5a1 1 0 1 0 2 0a1 1 0 0 0-2 0"/><path d="M11.5 7.5a1 1 0 1 0 2 0a1 1 0 0 0-2 0"/><path d="M15.5 10.5a1 1 0 1 0 2 0a1 1 0 0 0-2 0"/>'),
  link: ti('<path d="M9 15l6-6"/><path d="M11 6l.463-.536a5 5 0 0 1 7.071 7.072l-.534.464"/><path d="M13 18l-.397.534a5.068 5.068 0 0 1-7.127 0a4.972 4.972 0 0 1 0-7.071l.524-.463"/>'),
  calClock: ti('<path d="M10.5 21h-4.5a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M4 11h10"/><path d="M14 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0"/><path d="M18 16.5v1.5l.5.5"/>'),
  emoji: ti('<circle cx="12" cy="12" r="9"/><path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0"/>'),
};

/* table-tools icons (20×20) */
export function tts(p) { return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>` }

export const TTI = {
  colBefore: tts('<rect x="13" y="3" width="8" height="18" rx="1"/><path d="M13 9h8M13 15h8M3 12h10M9 9v6M8 10l-2 2 2 2"/>'),
  colAfter:  tts('<rect x="3" y="3" width="8" height="18" rx="1"/><path d="M3 9h8M3 15h8M13 12h8M15 9v6M16 10l2 2-2 2"/>'),
  colDel:    tts('<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18M9 9l6 6M15 9l-6 6"/>'),
  colMovL:   tts('<path d="M3 3h7v18H3zM14 3h7v18h-7"/><path d="M12 12H9M11 10l-2 2 2 2"/>'),
  colMovR:   tts('<path d="M3 3h7v18H3zM14 3h7v18h-7"/><path d="M10 12h3M13 10l2 2-2 2"/>'),
  rowBefore: tts('<rect x="3" y="13" width="18" height="8" rx="1"/><path d="M3 17h18M9 13v8M15 13v8M12 3v8M9 7h6M10 5l2-2 2 2"/>'),
  rowAfter:  tts('<rect x="3" y="3" width="18" height="8" rx="1"/><path d="M3 7h18M9 3v8M15 3v8M12 13v8M9 17h6M10 19l2 2 2-2"/>'),
  rowDel:    tts('<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18M3 9l18 6M3 15l18-6"/>'),
  rowMovU:   tts('<rect x="3" y="3" width="18" height="6" rx="1"/><rect x="3" y="15" width="18" height="6" rx="1"/><path d="M9 3v6M15 3v6M9 15v6M15 15v6M12 13V9M10 10l2-2 2 2"/>'),
  rowMovD:   tts('<rect x="3" y="3" width="18" height="6" rx="1"/><rect x="3" y="15" width="18" height="6" rx="1"/><path d="M9 3v6M15 3v6M9 15v6M15 15v6M12 11v4M10 14l2 2 2-2"/>'),
  headerRow: tts('<path d="M3 10h18v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9M9 10v10M15 10v10M3 10V7l3 2.5 3-3.5 3 3.5L15 7v3"/>'),
  mergeCell: tts('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M3 12h18M7 10l2 2-2 2M17 10l-2 2 2 2"/>'),
  tableDel:  tts('<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18M14 9l5 6M14 15l5-6"/>'),
  cellBg:    tts('<rect x="2" y="2" width="10" height="10" rx="1"/><path d="M2 7h10M7 2v10"/><path d="M17 10c0 0-3 4-3 6a3 3 0 0 0 6 0c0-2-3-6-3-6z"/>'),
}
