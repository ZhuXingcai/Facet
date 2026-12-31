// Palette shuffle variants & adaptive pattern tinting for OKLab restyling.
// Every variant rotates palette roles deterministically; restyleDocument runs
// keepWordsReadable afterwards so every text stays above WCAG 4.5:1 / 3:1.

export interface PaletteColors {
  background: string
  text: string
  accents: readonly string[]
}

/** Number of deterministic shuffle states per palette (0 = default, 1–3 = rotated). */
export const SHUFFLE_VARIANT_COUNT = 4

function toLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function fromLinear(value: number): number {
  const c = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
  return Math.round(Math.min(1, Math.max(0, c)) * 255)
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ]
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first)
  const b = relativeLuminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

function mixLinearHex(from: string, to: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(from).map(toLinear)
  const [r2, g2, b2] = hexToRgb(to).map(toLinear)
  const channels = [
    r1 + (r2 - r1) * amount,
    g1 + (g2 - g1) * amount,
    b1 + (b2 - b1) * amount,
  ]
  return `#${channels.map((channel) => fromLinear(channel).toString(16).padStart(2, '0')).join('')}`
}

/** Normalize any shuffle seed into [0, SHUFFLE_VARIANT_COUNT - 1]. */
export function normalizeShuffleSeed(seed: number | undefined): number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) return 0
  const whole = Math.trunc(seed)
  return ((whole % SHUFFLE_VARIANT_COUNT) + SHUFFLE_VARIANT_COUNT) % SHUFFLE_VARIANT_COUNT
}

/**
 * Produce one of 4 high-contrast role permutations for a palette:
 * - 0: original palette
 * - 1: rotated accents + softly tinted background
 * - 2: light/dark inversion (background <-> text)
 * - 3: bold primary-accent background with highest-contrast text
 */
export function shufflePaletteColors(palette: PaletteColors, seed: number | undefined): PaletteColors {
  const variant = normalizeShuffleSeed(seed)
  const accents = palette.accents.length > 0 ? [...palette.accents] : [palette.text]
  if (variant === 0) return palette

  if (variant === 1) {
    const rotated = accents.length > 1 ? [...accents.slice(1), accents[0]] : accents
    const tintedBg = mixLinearHex(palette.background, rotated[0], 0.07)
    return {
      background: tintedBg,
      text: palette.text,
      accents: rotated,
    }
  }

  if (variant === 2) {
    const rotated = accents.length > 1 ? [...accents.slice(1), accents[0]] : accents
    return {
      background: palette.text,
      text: palette.background,
      accents: rotated,
    }
  }

  // Variant 3: accent-forward cover surface with guaranteed readable ink candidate.
  const boldBg = accents[0]
  const candidates = [palette.background, palette.text, '#ffffff', '#111111']
  const bestText = candidates.reduce((best, candidate) =>
    contrastRatio(candidate, boldBg) > contrastRatio(best, boldBg) ? candidate : best,
  )
  const restAccents = [
    ...accents.slice(1),
    palette.background,
    palette.text,
  ].filter((color) => color.toLowerCase() !== boldBg.toLowerCase())
  return {
    background: boldBg,
    text: bestText,
    accents: restAccents.length > 0 ? restAccents.slice(0, 2) : [bestText],
  }
}

/**
 * Compute a subtle, legible pattern motif colour for a restyled page background
 * so patterned/textured slides never wash out or glare after a palette swap.
 */
export function adaptivePatternColor(baseHex: string): string {
  const isLight = relativeLuminance(baseHex) > 0.35
  return mixLinearHex(baseHex, isLight ? '#000000' : '#ffffff', isLight ? 0.14 : 0.18)
}
