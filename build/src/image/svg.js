// SVG code from the clipboard (Affinity, Inkscape, an icon site) as an image file.
// It is stored and shown as <img>, where no script of an SVG runs. Cleaning it here
// is for the file itself, which anybody can open directly.

const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'
// what may stand before <svg>: XML declaration, comments, doctype (with entities)
const START = /^(?:\s|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!doctype(?:[^>[]|\[[^\]]*\])*>)*<svg[\s>]/i
const PX = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }

export function isSvgCode(text) {
  return !!text && /<\/svg>\s*$/i.test(text) && START.test(text)
}

// The code as a File named image.svg, or null if it is no SVG a browser can show.
export function svgFile(text) {
  if (!isSvgCode(text)) return null
  const svg = read(text)
  if (!svg) return null
  clean(svg)
  size(svg)
  const code = new XMLSerializer().serializeToString(svg)
  if (!parse(code)) return null
  return new File(['<?xml version="1.0" encoding="UTF-8"?>\n' + code + '\n'], 'image.svg', { type: 'image/svg+xml' })
}

function parse(code) {
  const doc = new DOMParser().parseFromString(code, 'image/svg+xml')
  const root = doc.documentElement
  return !doc.querySelector('parsererror') && root.localName === 'svg' && root.namespaceURI === SVG_NS ? root : null
}

// Code copied from an HTML page may lack the namespaces, without which a file shows nothing
function read(text) {
  const code = text.trim().replace(/<svg(?=[\s>])[^>]*/i, (tag) => {
    const add = (name, uri) => new RegExp('\\s' + name + '\\s*=').test(tag) ? '' : ' ' + name + '="' + uri + '"'
    return '<svg' + add('xmlns', SVG_NS) + (/\sxlink:/.test(text) ? add('xmlns:xlink', XLINK_NS) : '') + tag.slice(4)
  })
  // the HTML parser forgives what XML does not: attributes without quotes, &nbsp;
  return parse(code) || new DOMParser().parseFromString(text, 'text/html').querySelector('svg')
}

function clean(svg) {
  svg.querySelectorAll('script, iframe, object, embed, link, meta, base').forEach((node) => node.remove())
  for (const node of [svg, ...svg.querySelectorAll('*')]) {
    if (/^(?:set|animate)/i.test(node.localName) && /href|^on/i.test(node.getAttribute('attributeName') || '')) {
      node.remove()
      continue
    }
    for (const attr of [...node.attributes]) {
      const value = attr.value.trim()
      const link = attr.localName === 'href' || attr.localName === 'src'
      const own = value.startsWith('#') || (/image$/i.test(node.localName) && /^data:image\//i.test(value))
      // a prefix the HTML parser took for part of the name is not valid XML
      if (/^on/i.test(attr.localName) || (link && !own) || (!attr.namespaceURI && attr.name.includes(':'))) {
        node.removeAttributeNode(attr)
      } else if (/url\(/i.test(value)) {
        attr.value = local(attr.value)
      }
    }
    if (node.localName === 'style') node.textContent = local(node.textContent.replace(/@import[^;]*;?/gi, ''))
  }
}

// CSS without addresses of other servers
function local(css) {
  return css.replace(/url\(\s*(["']?)(?!["']?\s*(?:#|data:))[^)]*\)/gi, 'none')
}

// Without a viewBox a drawing does not scale, without a size the browser guesses one
function size(svg) {
  const box = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number)
  let width = pixels(svg.getAttribute('width')), height = pixels(svg.getAttribute('height'))
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    if (width && height) return
    if (!width && !height) { width = box[2]; height = box[3] }
    width = width || height * box[2] / box[3]
    height = height || width * box[3] / box[2]
  } else if (width && height) {
    svg.setAttribute('viewBox', '0 0 ' + round(width) + ' ' + round(height))
    return
  } else {
    const drawn = measure(svg)
    if (!drawn) return
    const edge = Math.max(drawn.width, drawn.height) * .02       // getBBox() leaves out the strokes
    width = drawn.width + 2 * edge
    height = drawn.height + 2 * edge
    svg.setAttribute('viewBox', [drawn.x - edge, drawn.y - edge, width, height].map(round).join(' '))
  }
  svg.setAttribute('width', round(width))
  svg.setAttribute('height', round(height))
}

function round(n) { return Math.round(n * 1000) / 1000 }

// '414px' => 414; 0 for nothing, percent and units that depend on the page
function pixels(value) {
  const m = /^\s*(\d*\.?\d+)\s*([a-z]*)\s*$/i.exec(value || '')
  return m ? +m[1] * (PX[m[2].toLowerCase()] || 0) : 0
}

// What the drawing covers. In a shadow root: its <style> must not reach the page.
function measure(svg) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-9999px;top:0;width:1000px;height:1000px;visibility:hidden'
  document.body.append(host)
  try {
    const copy = document.importNode(svg, true)
    host.attachShadow({ mode: 'open' }).append(copy)
    const box = copy.getBBox()
    return box.width > 0 && box.height > 0 ? box : null
  } catch {
    return null
  } finally {
    host.remove()
  }
}
