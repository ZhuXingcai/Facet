// Shared template baseline marks and geometric/colour helpers for layoutAudit.

import { walkScene } from '../sceneTree'
import type { FreeformSceneNode, FreeformSlide } from '../types'
import { FREEFORM_DECK_LAYOUTS, FREEFORM_POSTER_TEXT_ONLY, TEMPLATE_REGISTRY } from '../../templates/registry'
import {
  FREEFORM_POSTER_SLOTS,
  FREEFORM_TEMPLATE_SLOTS,
  posterSampleNames,
  posterTextOnlySlots,
  slotSampleNames,
  type PosterSlots,
  type SlideSlots,
} from '../../templates/slots'
import type { DeckLayoutId, FreeformDeckSeriesId, FreeformPosterSeriesId } from '../../templates/types'
import { OPAQUE, type AuditRect } from './types'

let templateNodeNames: Set<string> | null = null

export function deckLayoutSlides(): Array<{ slide: FreeformSlide; slots: SlideSlots }> {
  return (Object.entries(FREEFORM_DECK_LAYOUTS) as Array<[FreeformDeckSeriesId, Record<DeckLayoutId, () => FreeformSlide>]>)
    .flatMap(([series, layouts]) => (Object.entries(layouts) as Array<[DeckLayoutId, () => FreeformSlide]>).flatMap(([id, create]) => {
      const slots = FREEFORM_TEMPLATE_SLOTS[series].layouts?.[id]
      return slots ? [{ slide: create(), slots }] : []
    }))
}

export function posterTextOnlySlides(): Array<{ series: FreeformPosterSeriesId; slide: FreeformSlide; slots: PosterSlots }> {
  return (Object.entries(FREEFORM_POSTER_TEXT_ONLY) as Array<[FreeformPosterSeriesId, () => FreeformSlide]>)
    .map(([series, create]) => ({ series, slide: create(), slots: posterTextOnlySlots(series) }))
}

export function namesOfTemplateNodes(): Set<string> {
  if (templateNodeNames) return templateNodeNames
  const names = new Set<string>()
  for (const template of TEMPLATE_REGISTRY) {
    if (template.workspace !== 'freeform' || !template.createFreeform) continue
    for (const slide of template.createFreeform().slides) {
      walkScene(slide.nodes, (node) => names.add(node.name))
    }
  }
  for (const slide of deckLayoutSlides()) walkScene(slide.slide.nodes, (node) => names.add(node.name))
  for (const slide of posterTextOnlySlides()) walkScene(slide.slide.nodes, (node) => names.add(node.name))
  templateNodeNames = names
  return names
}

export interface TemplateMarks {
  samples: Map<string, Set<string>>
  decoration: Set<string>
  colourPairs: Set<string>
}

let marks: TemplateMarks | null = null

export const decorationKey = (node: { name: string; text: string; fontSize: number; width: number; height: number }) => (
  `${node.name}|${node.text.replace(/\d/g, '#')}|${node.fontSize}|${node.width}|${node.height}`
)

export const colourKey = (text: string, background: string) => `${text.toLowerCase()}|${background.toLowerCase()}`

export const solidColor = (paint: unknown): string | null => (
  typeof paint === 'object' && paint !== null && (paint as { type?: unknown }).type === 'solid'
    ? String((paint as { color?: unknown }).color ?? '')
    : null
)

export function templateMarks(): TemplateMarks {
  if (marks) return marks
  const result: TemplateMarks = { samples: new Map(), decoration: new Set(), colourPairs: new Set() }
  for (const template of TEMPLATE_REGISTRY) {
    if (template.workspace !== 'freeform' || !template.createFreeform) continue
    const document = template.createFreeform()
    const deck = template.kind === 'deck' ? FREEFORM_TEMPLATE_SLOTS[template.series as FreeformDeckSeriesId] : undefined
    const poster = template.kind === 'poster' ? FREEFORM_POSTER_SLOTS[template.series as FreeformPosterSeriesId] : undefined
    const pages: string[][] = deck
      ? [deck.cover, deck.section, deck.ending].map((slots) => slotSampleNames(slots, { generic: false }))
      : poster ? [posterSampleNames(poster, { labels: false })] : []
    document.slides.forEach((slide, index) => mark(slide, new Set(pages[index] ?? [])))
  }
  for (const { slide, slots } of deckLayoutSlides()) mark(slide, new Set(slotSampleNames(slots, { generic: false })))
  for (const { slide, slots } of posterTextOnlySlides()) mark(slide, new Set(posterSampleNames(slots, { labels: false })))
  marks = result
  return result

  function mark(slide: FreeformSlide, names: ReadonlySet<string>) {
    slide.nodes.forEach((node, order) => {
      if (node.type !== 'text') return
      if (names.has(node.name) && node.text.trim()) {
        const carriers = result.samples.get(node.text.trim()) ?? new Set<string>()
        carriers.add(node.name)
        result.samples.set(node.text.trim(), carriers)
      }
      else result.decoration.add(decorationKey(node))
      if (node.effect?.type === 'background' || node.effect?.type === 'outline') return
      const colour = solidColor(node.textFill)
      if (!colour) return
      const centre = { x: node.x + node.width / 2, y: node.y + node.height / 2 }
      const under = slide.nodes.slice(0, order).reverse().find((candidate) => (
        (candidate.type === 'shape' || (candidate.type === 'path' && candidate.fill.type !== 'transparent'))
        && (candidate.opacity ?? 1) >= OPAQUE
        && centre.x >= candidate.x && centre.x <= candidate.x + candidate.width
        && centre.y >= candidate.y && centre.y <= candidate.y + candidate.height
      ))
      const background = under?.type === 'shape' || under?.type === 'path' ? solidColor(under.fill) : solidColor(slide.background)
      if (background) result.colourPairs.add(colourKey(colour, background))
    })
  }
}

export function enclosing(rects: readonly AuditRect[]): AuditRect {
  const x = Math.min(...rects.map((rect) => rect.x))
  const y = Math.min(...rects.map((rect) => rect.y))
  const right = Math.max(...rects.map((rect) => rect.x + rect.width))
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x, y, width: right - x, height: bottom - y }
}

export function intersection(a: AuditRect, b: AuditRect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

function hexChannels(color: string): [number, number, number] | null {
  const hex = color.trim().replace(/^#/, '')
  const full = hex.length === 3 || hex.length === 4
    ? hex.slice(0, 3).split('').map((part) => part + part).join('')
    : hex.slice(0, 6)
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return [0, 2, 4].map((offset) => Number.parseInt(full.slice(offset, offset + 2), 16)) as [number, number, number]
}

function luminance([red, green, blue]: [number, number, number]): number {
  const channel = (value: number) => {
    const scaled = value / 255
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
}

export function contrastRatio(first: string, second: string): number | null {
  const a = hexChannels(first)
  const b = hexChannels(second)
  if (!a || !b) return null
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

export function short(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > 16 ? `${flat.slice(0, 16)}…` : flat
}

export function coversBelow(node: FreeformSceneNode): boolean {
  if (node.type !== 'group' && (node.blendMode === 'multiply' || node.blendMode === 'darken')) return false
  if (node.type === 'shape') return node.fill.type !== 'transparent'
  if (node.type === 'path') return node.fill.type !== 'transparent'
  return node.type === 'image'
}

export const viewBoxNumber = (value: number) => Math.round(value * 100) / 100

export function paintsAt(mask: string, rect: AuditRect, x: number, y: number): boolean {
  const grid = Math.round(Math.sqrt(mask.length))
  if (grid === 0 || x < rect.x || y < rect.y || x >= rect.x + rect.width || y >= rect.y + rect.height) return false
  const column = Math.min(grid - 1, Math.floor(((x - rect.x) / rect.width) * grid))
  const row = Math.min(grid - 1, Math.floor(((y - rect.y) / rect.height) * grid))
  return mask[row * grid + column] === '1'
}

export function paintedShare(mask: string, rect: AuditRect, area: AuditRect): number {
  const across = 8
  const down = 4
  let painted = 0
  for (let column = 0; column < across; column += 1) {
    for (let row = 0; row < down; row += 1) {
      if (paintsAt(mask, rect, area.x + ((column + 0.5) * area.width) / across, area.y + ((row + 0.5) * area.height) / down)) painted += 1
    }
  }
  return painted / (across * down)
}
