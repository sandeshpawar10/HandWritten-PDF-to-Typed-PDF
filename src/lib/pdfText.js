// Standard PDF fonts cannot shape scripts such as Devanagari. Use the
// browser's text shaping and font fallback for characters outside WinAnsi.
export function needsBrowserPdf(text) {
  return /[^\t\r\n\u0020-\u00ff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/u.test(text);
}
