import { describe, expect, it } from 'vitest'

import { isMarkdownDocument } from '../../drafts'
import { DEFAULT_PROFILE } from '../../theme'
import {
  isValidLegacyPagePattern,
  isValidPagePattern,
  PAGE_PATTERNS,
  pagePatternFor,
  patternPaintToCssBackground,
} from '../paint'
import { normalizeFreeformDocument } from '../sceneDocument'
import {
  buildVectorTextureTile,
  markdownTextureOverlayStyle,
  VECTOR_TEXTURE_PATTERNS,
} from '../svgTextures'
import { FREEFORM_DOCUMENT_VERSION, type PatternPaint } from '../types'

function docWithPattern(version: number, pattern: string) {
  return {
    documentVersion: version,
    activeSlideId: 's1',
    slides: [{
      id: 's1',
      name: 'P1',
      width: 1080,
      height: 1440,
      background: {
        type: 'pattern',
        color: '#f6f3ea',
        patternColor: '#d2cdc1',
        pattern,
        size: 20,
      },
      nodes: [],
    }],
  }
}

describe('pure-vector SVG micro-textures (v45)', () => {
  it('encodes every SVG data URI without raw # so html-to-image renders cleanly', () => {
    for (const pattern of VECTOR_TEXTURE_PATTERNS) {
      const { uri, tileSize } = buildVectorTextureTile(pattern, '#334155', 20)
      expect(uri.startsWith('url("data:image/svg+xml,')).toBe(true)
      expect(uri).not.toContain('#')
      expect(uri).toContain('%23334155')
      expect(tileSize).toMatch(/^\d+px \d+px$/)

      const paint: PatternPaint = {
        type: 'pattern',
        color: '#f6f3ea',
        patternColor: '#334155',
        pattern,
        size: 20,
      }
      const css = patternPaintToCssBackground(paint)
      expect(css).toContain('data:image/svg+xml,')
      expect(css.endsWith(', #f6f3ea')).toBe(true)
    }
  })

  it('enforces v45 schema boundary: v44 rejects vector textures while v45 accepts them', () => {
    expect(FREEFORM_DOCUMENT_VERSION).toBe(45)
    expect(PAGE_PATTERNS.length).toBe(9)
    for (const pattern of VECTOR_TEXTURE_PATTERNS) {
      expect(isValidPagePattern(pattern)).toBe(true)
      expect(isValidLegacyPagePattern(pattern)).toBe(false)
      expect(normalizeFreeformDocument(docWithPattern(44, pattern))).toBeNull()
      const accepted = normalizeFreeformDocument(docWithPattern(45, pattern))
      expect(accepted?.documentVersion).toBe(45)
      expect(accepted?.slides[0].background).toMatchObject({ type: 'pattern', pattern })
    }
    // Legacy v32-v44 patterns still migrate cleanly to v45.
    const migrated = normalizeFreeformDocument(docWithPattern(44, 'dots'))
    expect(migrated?.documentVersion).toBe(45)
  })

  it('picks a soft adaptive motif colour for vector textures without disturbing legacy defaults', () => {
    const grain = pagePatternFor({ type: 'solid', color: '#f6f3ea' }, 'paper-grain')
    expect(grain.patternColor).not.toBe('#18181b')
    const dots = pagePatternFor({ type: 'solid', color: '#f6f3ea' }, 'dots')
    expect(dots.patternColor).toBe('#18181b')
  })

  it('produces an independent Markdown overlay style and validates optional texture field', () => {
    expect(markdownTextureOverlayStyle('none', '#ffffff')).toBeNull()
    expect(markdownTextureOverlayStyle(undefined, '#ffffff')).toBeNull()
    const style = markdownTextureOverlayStyle('paper-grain', '#f6f3ea')
    expect(style?.backgroundImage).toContain('data:image/svg+xml,')
    expect(style?.backgroundImage).not.toContain('#')

    const baseMd = {
      source: '# hi',
      platformId: 'xiaohongshu',
      themeId: 'editorial',
      fontFamily: 'system-ui',
      profile: DEFAULT_PROFILE,
      radius: 18,
    }
    expect(isMarkdownDocument(baseMd)).toBe(true)
    expect(isMarkdownDocument({ ...baseMd, texture: 'paper-grain' })).toBe(true)
    expect(isMarkdownDocument({ ...baseMd, texture: 'invalid-texture' })).toBe(false)
  })
})
