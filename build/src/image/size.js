// Keeping an image's aspect ratio while its width changes.
export function applyRatio(img, attrs) {
  if (attrs.width && attrs.height) {
    img.setAttribute("height", attrs.height);
    img.style.aspectRatio = parseInt(attrs.width, 10) + " / " + parseInt(attrs.height, 10);
  } else {
    img.removeAttribute("height");
    img.style.aspectRatio = "";
  }
}

export function scaledHeight(img, newWidth) {
  let width = +img.getAttribute("width");
  let height = +img.getAttribute("height");
  return width && height ? Math.round(newWidth * height / width) : null;
}
