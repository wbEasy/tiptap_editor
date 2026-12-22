// The highlighter used in code blocks: registered languages, their labels and badge colours.
import { createLowlight } from 'lowlight'
import plaintext from 'highlight.js/lib/languages/plaintext'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import php from 'highlight.js/lib/languages/php'
import sql from 'highlight.js/lib/languages/sql'
import twig from 'highlight.js/lib/languages/twig'
import ini from 'highlight.js/lib/languages/ini'
import json from 'highlight.js/lib/languages/json'
import { httGrammar } from './htt.js'
import { javascriptGrammar } from './javascript.js'

/* =========================================================
   lowlight
========================================================= */
export const lowlight = createLowlight()
lowlight.register({
  plaintext,
  htt: httGrammar,
  js: javascriptGrammar,
  javascript: javascriptGrammar,
  html: xml,
  xml,
  css,
  php,
  sql,
  twig,
  ini,
  json,
});

export const LANGS = [
  ["plaintext", "Plain Text"],
  ["css", "CSS"],
  ["js", "JS"],
  ["php", "PHP"],
  ["html", "HTML"],
  ["twig", "Twig"],
  ["htt", "HTT"],
  ["json", "JSON"],
  ["sql", "SQL"],
  ["ini", "INI"],
];

export const LANG_COLORS = {
  plaintext: "#EBEBEB",
  php: "#8684B8",
  css: "#59C142",
  html: "#30A3D8",
  sql: "#A3A3A3",
  twig: "#FF6756",
  htt: "#D83E30",
  js: "#F7CF38",
  json: "#F38900",
  ini: "#CBCBCB",
};
