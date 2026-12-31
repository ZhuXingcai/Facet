// Local Brand Kit persistence and deck extraction: save reusable brand
// palettes and heading/body fonts under an isolated storage key without
// touching existing draft/auth keys.

import { isHexColor } from './paint'
import { deckColors, deckFonts, FONT_SETS, PALETTES, type RestyleRequest } from './restyle'
import type { FreeformDocument } from './types'

export const BRAND_KITS_STORAGE_KEY = 'dingcard.brandKits.v1'
export const MAX_BRAND_KITS = 12

export interface BrandKit {
  id: string
  name: string
  background: string
  text: string
  accents: [string, string]
  headingFont: string
  bodyFont: string
  updatedAt: number
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    /* intentional-ignore: storage unavailable in non-browser or restricted iframe */
    return null
  }
}

function normalizeHex(value: unknown, fallback: string): string {
  return isHexColor(value) ? value.toLowerCase() : fallback
}

function normalizeFont(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200
    ? value.trim()
    : fallback
}

export function normalizeBrandKit(raw: unknown): BrandKit | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (typeof record.id !== 'string' || record.id.trim() === '') return null
  const name = typeof record.name === 'string' && record.name.trim() !== ''
    ? record.name.trim().slice(0, 40)
    : 'Brand'
  const fallbackPalette = PALETTES[0]
  const fallbackFonts = FONT_SETS[0]
  const rawAccents = Array.isArray(record.accents) ? record.accents : []
  const accent0 = normalizeHex(rawAccents[0], fallbackPalette.accents[0])
  const accent1 = normalizeHex(rawAccents[1], fallbackPalette.accents[1] ?? accent0)
  return {
    id: record.id.trim().slice(0, 64),
    name,
    background: normalizeHex(record.background, fallbackPalette.background),
    text: normalizeHex(record.text, fallbackPalette.text),
    accents: [accent0, accent1],
    headingFont: normalizeFont(record.headingFont, fallbackFonts.heading),
    bodyFont: normalizeFont(record.bodyFont, fallbackFonts.body),
    updatedAt: typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : Date.now(),
  }
}

export function loadBrandKits(storage: StorageLike | null = defaultStorage()): BrandKit[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(BRAND_KITS_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const kits: BrandKit[] = []
    const seen = new Set<string>()
    for (const item of parsed) {
      const normalized = normalizeBrandKit(item)
      if (!normalized || seen.has(normalized.id)) continue
      seen.add(normalized.id)
      kits.push(normalized)
      if (kits.length >= MAX_BRAND_KITS) break
    }
    return kits
  } catch {
    /* intentional-ignore: corrupted brand kit JSON falls back to empty list */
    return []
  }
}

function persistBrandKits(kits: readonly BrandKit[], storage: StorageLike | null): BrandKit[] {
  const bounded = kits.slice(0, MAX_BRAND_KITS)
  if (storage) {
    try {
      storage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(bounded))
    } catch {
      /* intentional-ignore: storage quota or privacy mode blocks persistence */
    }
  }
  return bounded
}

export function saveBrandKit(
  kit: BrandKit,
  storage: StorageLike | null = defaultStorage(),
): BrandKit[] {
  const normalized = normalizeBrandKit(kit)
  if (!normalized) return loadBrandKits(storage)
  const existing = loadBrandKits(storage).filter((entry) => entry.id !== normalized.id)
  return persistBrandKits([{ ...normalized, updatedAt: Date.now() }, ...existing], storage)
}

export function deleteBrandKit(
  id: string,
  storage: StorageLike | null = defaultStorage(),
): BrandKit[] {
  const next = loadBrandKits(storage).filter((entry) => entry.id !== id)
  return persistBrandKits(next, storage)
}

function makeBrandKitId(): string {
  return `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

/** Extract a ready-to-save Brand Kit from the active document's actual colours and fonts. */
export function createBrandKitFromDeck(
  document: FreeformDocument,
  name: string,
): BrandKit {
  const fallbackPalette = PALETTES[0]
  const fallbackFonts = FONT_SETS[0]
  const colors = deckColors(document)
  const page = [...colors].sort((a, b) => b.background - a.background)[0]
  const background = page?.color ?? fallbackPalette.background
  const words = colors
    .filter((entry) => entry.color !== background && entry.text > 0)
    .sort((a, b) => b.text - a.text)[0]
    ?? colors.find((entry) => entry.color !== background)
  const text = words?.color ?? fallbackPalette.text
  const accentCandidates = colors
    .filter((entry) => entry.color !== background && entry.color !== text)
    .map((entry) => entry.color)
  const accent0 = accentCandidates[0] ?? fallbackPalette.accents[0]
  const accent1 = accentCandidates[1] ?? fallbackPalette.accents[1] ?? accent0

  const fonts = deckFonts(document)
  const headingFont = fonts[0]?.fontFamily ?? fallbackFonts.heading
  const bodyFont = fonts[1]?.fontFamily ?? fonts[0]?.fontFamily ?? fallbackFonts.body

  return {
    id: makeBrandKitId(),
    name: name.trim().slice(0, 40) || 'Brand',
    background,
    text,
    accents: [accent0, accent1],
    headingFont,
    bodyFont,
    updatedAt: Date.now(),
  }
}

/** Convert a Brand Kit into a single-undo RestyleRequest, with optional shuffle seed. */
export function brandKitToRestyleRequest(kit: BrandKit, shuffleSeed = 0): RestyleRequest {
  return {
    customPalette: {
      background: kit.background,
      text: kit.text,
      accents: [...kit.accents],
    },
    customFontSet: {
      heading: kit.headingFont,
      body: kit.bodyFont,
    },
    ...(shuffleSeed > 0 ? { shuffleSeed } : {}),
  }
}
