// Pure-vector SVG micro-textures for freeform pages (v45) and Markdown cards.
// Every tile is encoded with encodeURIComponent so data:image/svg+xml renders
// crisply in browsers, html-to-image toCanvas exports, and headless Chromium
// without bitmap bloat or unescaped '#' breaks.

import { adaptivePatternColor } from './restyleShuffle'

export const VECTOR_TEXTURE_PATTERNS = [
  'paper-grain',
  'dot-matrix',
  'fine-grid',
  'notebook',
  'dark-grid',
] as const

export type VectorTexturePattern = (typeof VECTOR_TEXTURE_PATTERNS)[number]

export const MARKDOWN_TEXTURES = ['none', ...VECTOR_TEXTURE_PATTERNS] as const
export type MarkdownTexture = (typeof MARKDOWN_TEXTURES)[number]

export const VECTOR_TEXTURE_LABELS: Record<VectorTexturePattern, string> = {
  'paper-grain': '宣纸',
  'dot-matrix': '细点阵',
  'fine-grid': '细网格',
  notebook: '手账线',
  'dark-grid': '坐标格',
}

export function isVectorTexturePattern(value: unknown): value is VectorTexturePattern {
  return typeof value === 'string' && (VECTOR_TEXTURE_PATTERNS as readonly string[]).includes(value)
}

export function isMarkdownTexture(value: unknown): value is MarkdownTexture {
  return typeof value === 'string' && (MARKDOWN_TEXTURES as readonly string[]).includes(value)
}

function encodeSvgDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// Deterministic organic grain coordinates on a 64x64 seamless tile: zero filter
// ambiguity across browsers and crisp at any DPI or html-to-image snapshot.
const GRAIN_SPECKS: ReadonlyArray<readonly [number, number, number, number]> = [
  [5, 7, 0.9, 0.36], [19, 4, 0.7, 0.28], [34, 9, 1.1, 0.32], [52, 6, 0.8, 0.26],
  [12, 18, 0.8, 0.3], [27, 22, 1.0, 0.38], [44, 16, 0.7, 0.25], [59, 21, 0.9, 0.34],
  [7, 33, 1.0, 0.3], [22, 37, 0.7, 0.26], [39, 31, 0.9, 0.35], [55, 36, 0.8, 0.28],
  [15, 48, 0.9, 0.34], [31, 52, 0.8, 0.27], [47, 46, 1.1, 0.32], [61, 53, 0.7, 0.25],
  [4, 59, 0.8, 0.3], [25, 61, 0.9, 0.28], [41, 58, 0.7, 0.32], [56, 62, 0.8, 0.26],
]

const GRAIN_FIBERS: ReadonlyArray<readonly [string, number]> = [
  ['M4 14 Q11 12 18 15', 0.22],
  ['M36 24 Q44 26 51 22', 0.2],
  ['M16 42 Q24 40 31 44', 0.22],
  ['M44 55 Q52 53 60 56', 0.18],
]

/** Build an encoded SVG data URI tile and repeat size for one vector texture. */
export function buildVectorTextureTile(
  pattern: VectorTexturePattern,
  motifColor: string,
  size: number,
): { uri: string; tileSize: string } {
  const s = Math.max(8, Math.round(size))

  if (pattern === 'paper-grain') {
    const tile = Math.max(48, s * 3)
    const dots = GRAIN_SPECKS.map(
      ([cx, cy, r, op]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${motifColor}" fill-opacity="${op}"/>`,
    ).join('')
    const fibers = GRAIN_FIBERS.map(
      ([d, op]) => `<path d="${d}" fill="none" stroke="${motifColor}" stroke-width="0.6" stroke-opacity="${op}" stroke-linecap="round"/>`,
    ).join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 64 64">${dots}${fibers}</svg>`
    return { uri: encodeSvgDataUri(svg), tileSize: `${tile}px ${tile}px` }
  }

  if (pattern === 'dot-matrix') {
    const r = Math.max(0.8, Math.min(2.2, s * 0.065))
    const half = (s / 2).toFixed(1)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><circle cx="${half}" cy="${half}" r="${r.toFixed(2)}" fill="${motifColor}" fill-opacity="0.72"/></svg>`
    return { uri: encodeSvgDataUri(svg), tileSize: `${s}px ${s}px` }
  }

  if (pattern === 'fine-grid') {
    const major = s * 4
    const subs: string[] = []
    for (let i = 1; i < 4; i += 1) {
      const pos = i * s
      subs.push(`<line x1="${pos}" y1="0" x2="${pos}" y2="${major}" stroke="${motifColor}" stroke-width="0.6" stroke-opacity="0.28"/>`)
      subs.push(`<line x1="0" y1="${pos}" x2="${major}" y2="${pos}" stroke="${motifColor}" stroke-width="0.6" stroke-opacity="0.28"/>`)
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${major}" height="${major}" viewBox="0 0 ${major} ${major}">${subs.join('')}<path d="M${major} 0H0V${major}" fill="none" stroke="${motifColor}" stroke-width="0.9" stroke-opacity="0.62"/></svg>`
    return { uri: encodeSvgDataUri(svg), tileSize: `${major}px ${major}px` }
  }

  if (pattern === 'notebook') {
    const row = Math.max(18, Math.round(s * 1.4))
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="${row}" viewBox="0 0 64 ${row}"><line x1="0" y1="${row - 0.5}" x2="64" y2="${row - 0.5}" stroke="${motifColor}" stroke-width="1" stroke-opacity="0.58"/><circle cx="32" cy="${(row / 2).toFixed(1)}" r="0.6" fill="${motifColor}" fill-opacity="0.16"/></svg>`
    return { uri: encodeSvgDataUri(svg), tileSize: `64px ${row}px` }
  }

  // dark-grid: crisp technical coordinate crosshair matrix.
  const cell = Math.max(16, Math.round(s * 1.5))
  const arm = Math.max(2.5, Math.min(5, cell * 0.14)).toFixed(1)
  const c = (cell / 2).toFixed(1)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${cell}" viewBox="0 0 ${cell} ${cell}"><path d="M${c} ${(cell / 2 - Number(arm)).toFixed(1)}V${(cell / 2 + Number(arm)).toFixed(1)}M${(cell / 2 - Number(arm)).toFixed(1)} ${c}H${(cell / 2 + Number(arm)).toFixed(1)}" stroke="${motifColor}" stroke-width="0.9" stroke-opacity="0.68" stroke-linecap="square"/><path d="M${cell} 0H0V${cell}" fill="none" stroke="${motifColor}" stroke-width="0.5" stroke-opacity="0.22"/></svg>`
  return { uri: encodeSvgDataUri(svg), tileSize: `${cell}px ${cell}px` }
}

/** CSS `background` shorthand combining a pure-vector SVG texture tile over `baseColor`. */
export function svgTextureToCssBackground(
  pattern: VectorTexturePattern,
  baseColor: string,
  motifColor: string,
  size: number,
): string {
  const { uri, tileSize } = buildVectorTextureTile(pattern, motifColor, size)
  return `${uri} 0 0 / ${tileSize} repeat, ${baseColor}`
}

/** CSS background properties for an independent Markdown card texture overlay (never clobbers --card-bg). */
export function markdownTextureOverlayStyle(
  texture: MarkdownTexture | undefined,
  cardBgHex: string,
): { backgroundImage: string; backgroundSize: string; backgroundRepeat: 'repeat' } | null {
  if (!texture || texture === 'none') return null
  const motif = adaptivePatternColor(cardBgHex)
  const { uri, tileSize } = buildVectorTextureTile(texture, motif, 20)
  return {
    backgroundImage: uri,
    backgroundSize: tileSize,
    backgroundRepeat: 'repeat',
  }
}
