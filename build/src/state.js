// Texts and language of the last init(), for code that has no access to it (node views).
export let uiLang = 'en'
export let uiStrings = null

export function rememberUi(strings, lang) {
  uiStrings = strings
  uiLang = lang
}
