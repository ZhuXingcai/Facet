import { describe, expect, it } from 'vitest'

import { describeFreeformAction } from '../actionLabels'
import {
  BRAND_KITS_STORAGE_KEY,
  brandKitToRestyleRequest,
  createBrandKitFromDeck,
  deleteBrandKit,
  loadBrandKits,
  MAX_BRAND_KITS,
  saveBrandKit,
  type StorageLike,
} from '../brandKit'
import { reduceFreeformDocument } from '../document'
import { PALETTES, restyleDocument, restyleRequestProblem } from '../restyle'
import { adaptivePatternColor, SHUFFLE_VARIANT_COUNT, shufflePaletteColors } from '../restyleShuffle'
import { normalizeFreeformDocument } from '../sceneDocument'
import { TEMPLATE_REGISTRY } from '../../templates/registry'
import type { FreeformDocument, FreeformSceneNode } from '../types'

function memoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, value) },
  }
}

function template(id: string): FreeformDocument {
  const found = TEMPLATE_REGISTRY.find((candidate) => candidate.id === id)
  if (!found?.createFreeform) throw new Error(`no freeform template ${id}`)
  return found.createFreeform()
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((first, second) => second - first)
  return (x + 0.05) / (y + 0.05)
}

describe('OKLab palette Shuffle', () => {
  it('produces 4 distinct colour permutations and wraps back to default', () => {
    const paper = PALETTES.find((palette) => palette.id === 'paper')!
    const variants = Array.from({ length: SHUFFLE_VARIANT_COUNT }, (_, seed) => shufflePaletteColors(paper, seed))
    expect(variants[0]).toBe(paper)
    expect(variants[2].background).toBe(paper.text)
    expect(variants[2].text).toBe(paper.background)
    expect(variants[3].background).toBe(paper.accents[0])
    expect(new Set(variants.map((entry) => entry.background)).size).toBe(SHUFFLE_VARIANT_COUNT)
    expect(shufflePaletteColors(paper, SHUFFLE_VARIANT_COUNT)).toBe(paper)
  })

  it('keeps every solid text WCAG-readable across all 4 shuffle seeds', () => {
    const doc = template('editorial-freeform')
    for (const palette of PALETTES.slice(0, 5)) {
      for (let seed = 0; seed < SHUFFLE_VARIANT_COUNT; seed += 1) {
        const next = restyleDocument(doc, { palette: palette.id, shuffleSeed: seed })
        expect(normalizeFreeformDocument(next)).not.toBeNull()
        for (const slide of next.slides) {
          slide.nodes.forEach((node, index) => {
            if (node.type !== 'text' || node.textFill.type !== 'solid' || (node.opacity ?? 1) < 0.7) return
            const centre = { x: node.x + node.width / 2, y: node.y + node.height / 2 }
            const under = slide.nodes.slice(0, index).reverse().find((candidate: FreeformSceneNode) => (
              (candidate.type === 'shape' || candidate.type === 'image' || (candidate.type === 'path' && candidate.fill.type !== 'transparent'))
              && !candidate.hidden && (candidate.opacity ?? 1) >= 0.7
              && centre.x >= candidate.x && centre.x <= candidate.x + candidate.width
              && centre.y >= candidate.y && centre.y <= candidate.y + candidate.height
            ))
            const label = node.effect?.type === 'background' ? { type: 'solid' as const, color: node.effect.color } : null
            const fill = label ?? (under?.type === 'shape' || under?.type === 'path' ? under.fill : under ? null : slide.background)
            if (!fill || fill.type !== 'solid') return
            const needed = node.fontSize >= 48 || (node.fontWeight === 'bold' && node.fontSize >= 40) ? 3 : 4.5
            expect(contrast(node.textFill.color, fill.color), `${palette.id}#${seed}/${node.name}`).toBeGreaterThanOrEqual(needed)
          })
        }
      }
    }
  })

  it('adapts patterned page motif colour on palette restyle while keeping exact swaps untouched', () => {
    const base = template('editorial-freeform')
    const patterned: FreeformDocument = {
      ...base,
      slides: base.slides.map((slide, index) => (
        index === 0
          ? { ...slide, background: { type: 'pattern', color: '#f6f3ea', patternColor: '#d9d4c7', pattern: 'dots', size: 20 } }
          : slide
      )),
    }
    const dark = restyleDocument(patterned, { palette: 'night-flight' })
    const bg = dark.slides[0].background
    expect(bg.type).toBe('pattern')
    if (bg.type === 'pattern') {
      expect(bg.color).toBe('#0f172a')
      expect(bg.patternColor).toBe(adaptivePatternColor('#0f172a'))
      expect(luminance(bg.patternColor)).toBeGreaterThan(luminance(bg.color))
    }
    // Exact colour replacement keeps unmentioned patternColor intact.
    const exact = restyleDocument(patterned, { colors: { '#f6f3ea': '#ffffff' } })
    const exactBg = exact.slides[0].background
    if (exactBg.type === 'pattern') expect(exactBg.patternColor).toBe('#d9d4c7')
  })

  it('validates shuffleSeed and customPalette/customFontSet and exposes history labels', () => {
    expect(restyleRequestProblem({ palette: 'paper', shuffleSeed: -1 })).toContain('shuffleSeed')
    expect(restyleRequestProblem({ customPalette: { background: 'red', text: '#111111', accents: [] } })).toContain('#RRGGBB')
    expect(restyleRequestProblem({ customFontSet: { heading: ' ', body: 'PingFang SC' } })).toContain('字体名')
    expect(describeFreeformAction({ type: 'document/restyle', palette: 'paper', shuffleSeed: 2 })).toBe('轮换配色')
    expect(describeFreeformAction({
      type: 'document/restyle',
      customPalette: { background: '#ffffff', text: '#111111', accents: ['#ff3b30'] },
    })).toBe('套用品牌风格')
  })
})

describe('Brand Kit storage and application', () => {
  it('saves, loads, updates, deletes and caps brand kits safely', () => {
    const storage = memoryStorage()
    expect(loadBrandKits(storage)).toEqual([])

    const extracted = createBrandKitFromDeck(template('editorial-freeform'), '我的杂志风')
    expect(extracted.background).toBe('#f6f3ea')
    expect(extracted.text).toBe('#1b1a18')

    const afterSave = saveBrandKit(extracted, storage)
    expect(afterSave).toHaveLength(1)
    expect(loadBrandKits(storage)[0].name).toBe('我的杂志风')

    const afterDelete = deleteBrandKit(extracted.id, storage)
    expect(afterDelete).toEqual([])

    // Corrupted JSON falls back gracefully.
    storage.setItem(BRAND_KITS_STORAGE_KEY, '{broken')
    expect(loadBrandKits(storage)).toEqual([])

    // Respects MAX_BRAND_KITS cap.
    for (let i = 0; i < MAX_BRAND_KITS + 3; i += 1) {
      saveBrandKit({ ...extracted, id: `bk-${i}`, name: `Brand ${i}` }, storage)
    }
    expect(loadBrandKits(storage)).toHaveLength(MAX_BRAND_KITS)
  })

  it('applies a saved Brand Kit to a deck via reduceFreeformDocument in one undo step', () => {
    const doc = template('editorial-freeform')
    const kit = {
      id: 'bk-facet',
      name: 'Facet W12',
      background: '#f7f8fa',
      text: '#111318',
      accents: ['#ff3b30', '#1a44e6'] as [string, string],
      headingFont: "'Noto Serif SC', serif",
      bodyFont: "'Noto Sans SC', sans-serif",
      updatedAt: 1,
    }
    const next = reduceFreeformDocument(doc, { type: 'document/restyle', ...brandKitToRestyleRequest(kit) })
    expect(normalizeFreeformDocument(next)).not.toBeNull()
    expect(next.slides[0].background).toEqual({ type: 'solid', color: '#f7f8fa' })

    const shuffled = reduceFreeformDocument(doc, { type: 'document/restyle', ...brandKitToRestyleRequest(kit, 2) })
    expect(normalizeFreeformDocument(shuffled)).not.toBeNull()
    expect(shuffled.slides[0].background).toEqual({ type: 'solid', color: '#111318' })
  })
})
