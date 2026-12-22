// Helpers for linked images.
export let safeHref = (href) => href && !/^\s*(?:javascript|vbscript|data):/i.test(href) ? href : null;

export let linkParent = (element) => element.parentElement && element.parentElement.tagName === "A" ? element.parentElement : null;
