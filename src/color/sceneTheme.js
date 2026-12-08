/**
 * Resolves live ThemeCAD CSS custom properties (including oklch/color-mix)
 * into sRGB hex integers for Three.js scene background, lighting, and cursors.
 */

let ctx2d = null;

/** Convert any browser-supported CSS color string to 24-bit integer 0xrrggbb. */
export function cssColorToHexInt(raw, fallback = 0x151a22) {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return parseInt(h, 16);
  }
  if (typeof document === 'undefined') return fallback;
  if (!ctx2d) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    ctx2d = c.getContext('2d', { willReadFrequently: true });
    if (!ctx2d) return fallback;
  }
  ctx2d.clearRect(0, 0, 1, 1);
  ctx2d.fillStyle = '#000000';
  ctx2d.fillStyle = s;
  ctx2d.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx2d.getImageData(0, 0, 1, 1).data;
  return (r << 16) | (g << 8) | b;
}

/** Read computed scene palette tokens from :root for Three.js rendering. */
export function readScenePalette() {
  const style =
    typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  const get = (prop, fallback) =>
    cssColorToHexInt(style ? style.getPropertyValue(prop) : '', fallback);

  return {
    canvas: get('--color-canvas', 0x131b26),
    sky: get('--color-scene-sky', 0xcce0f9),
    ground: get('--color-scene-ground', 0x483a2c),
    sun: get('--color-scene-sun', 0xfefcf4),
    cursorOk: get('--color-cursor-ok', 0x6cd981),
    cursorWarn: get('--color-cursor-warn', 0xedb333),
    cursorBad: get('--color-cursor-bad', 0xff867f),
    brand: get('--color-brand', 0xebbf4b),
    text: get('--color-text', 0xe2edf8),
  };
}
