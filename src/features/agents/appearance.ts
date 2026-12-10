/**
 * DevOne's current look, read from the page, for Paseo to use (bridge.ts `appearance`). Browser
 * only: it reads computed styles and the page's own @font-face rules.
 */
import type { PaseoAppearance, PaseoFontFace } from '@/features/agents/bridge';

/** Paseo colour → the DevOne theme variable it comes from. */
const COLOR_VARIABLES = {
  background: '--background',
  foreground: '--foreground',
  raised: '--card',
  control: '--card',
  border: '--border',
  accent: '--primary',
  mutedForeground: '--muted-foreground',
  ring: '--ring',
  sidebar: '--sidebar',
  sidebarSelected: '--sidebar-accent'
} as const satisfies Record<keyof PaseoAppearance['colors'], `--${string}`>;

const MAX_FACES = 48;

export function readAppearance(doc: Document = document): PaseoAppearance | null {
  const root = doc.documentElement;
  const style = getComputedStyle(root);
  const colors = {} as PaseoAppearance['colors'];
  for (const [key, variable] of Object.entries(COLOR_VARIABLES)) {
    const hex = toHex(style.getPropertyValue(variable).trim(), doc);
    if (!hex) return null;
    colors[key as keyof PaseoAppearance['colors']] = hex;
  }
  const ui = getComputedStyle(doc.body).fontFamily;
  const mono = monoFontFamily(doc);
  return {
    mode: root.classList.contains('dark') ? 'dark' : 'light',
    colors,
    fonts: { ui, mono, faces: fontFaces(doc, [ui, mono]) }
  };
}

let canvas: HTMLCanvasElement | null = null;

/** Any CSS colour (oklch, hsl, …) as `#rrggbb`, or `#rrggbbaa` when not opaque. */
export function toHex(color: string, doc: Document = document): string | null {
  if (!color) return null;
  canvas ??= doc.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, 1, 1);
  // An unparsable colour leaves the fill style as it was. Two different sentinels tell that
  // apart from a colour that happens to equal one of them.
  const parses = ['#010203', '#040506'].some((sentinel) => {
    context.fillStyle = sentinel;
    context.fillStyle = color;
    return context.fillStyle !== sentinel;
  });
  if (!parses) return null;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return `#${byteHex(r)}${byteHex(g)}${byteHex(b)}${a === 255 ? '' : byteHex(a)}`;
}

function byteHex(value: number): string {
  return value.toString(16).padStart(2, '0');
}

/** The font stack DevOne uses for code. */
function monoFontFamily(doc: Document): string {
  const probe = doc.createElement('code');
  probe.className = 'font-mono';
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  doc.body.append(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family;
}

/**
 * The @font-face rules for the families in these stacks that load a file. next/font serves them
 * from DevOne, so Paseo, on another origin, loads them from here.
 */
function fontFaces(doc: Document, stacks: string[]): PaseoFontFace[] {
  const wanted = new Set(stacks.flatMap(familyNames));
  const faces: PaseoFontFace[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // another origin's stylesheet
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = unquote(rule.style.getPropertyValue('font-family'));
      if (!wanted.has(family)) continue;
      const src = firstUrl(rule.style.getPropertyValue('src'), sheet.href ?? doc.baseURI);
      if (!src) continue;
      const unicodeRange = rule.style.getPropertyValue('unicode-range').trim();
      faces.push({
        family,
        src,
        weight: rule.style.getPropertyValue('font-weight').trim() || 'normal',
        style: rule.style.getPropertyValue('font-style').trim() || 'normal',
        ...(unicodeRange ? { unicodeRange } : {})
      });
      if (faces.length >= MAX_FACES) return faces;
    }
  }
  return faces;
}

function familyNames(stack: string): string[] {
  return stack.split(',').map(unquote).filter(Boolean);
}

function unquote(value: string): string {
  return value.trim().replace(/^["']|["']$/g, '');
}

function firstUrl(src: string, base: string): string | null {
  const match = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(src);
  if (!match) return null;
  try {
    return new URL(match[1], base).href;
  } catch {
    return null;
  }
}
