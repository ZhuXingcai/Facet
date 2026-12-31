// Shared 22-point layout audit contract & auto-fix builder, used identically by
// the MCP check_document tool and the in-browser one-click layout audit panel.

import type { FreeformAction, FreeformSceneNode, ScenePath } from '../types'

/** Every kind of issue check_document and the browser audit report (22 total). */
export const LAYOUT_ISSUE_KINDS = [
  'text-overflow',
  'text-overlap',
  'covered-text',
  'off-page',
  'low-contrast',
  'sample-text',
  'empty-text',
  'image-failed',
  'path-overflow',
  'empty-path',
  'tiny-qrcode',
  'low-contrast-qrcode',
  'progress-label-overflow',
  'data-clipped',
  'misalignment',
  'edge-margin',
  'tiny-text',
  'too-many-fonts',
  'too-many-colors',
  'weak-heading',
  'empty-band',
  'empty-frame',
] as const

export type LayoutIssueKind = typeof LAYOUT_ISSUE_KINDS[number]

export interface AuditRect {
  x: number
  y: number
  width: number
  height: number
}

/** One slide as laid out in a 1:1 presentation artboard. */
export interface InspectedSlide {
  slideId: string
  nodes: Array<{ nodeId: string; rect: AuditRect }>
  texts: Array<{
    nodeId: string
    overflowY: number
    overflowX: number
    fitFontSize: number | null
    area: AuditRect | null
  }>
  paths?: Array<{ nodeId: string; bounds: AuditRect; mask?: string }>
  backdrops?: Array<{ nodeId: string; color: string }>
  imageError: string | null
  /** True when a cross-origin background picture blocked canvas pixel sampling. */
  corsSkippedImages?: boolean
}

export interface LayoutIssue {
  page: number
  slideId: string
  kind: LayoutIssueKind
  nodeId: string | null
  node: string | null
  path: ScenePath | null
  message: string
  fitFontSize?: number
  alignment?: {
    axis: 'x' | 'y'
    anchorId: string
    moves: Array<{ path: ScenePath; nodeId: string; from: number; to: number }>
  }
}

export type AuditIssueEmitter = (
  kind: LayoutIssueKind,
  nodeId: string | null,
  message: string,
  extra?: Partial<LayoutIssue>,
) => void

export type AuditNodeMap = Map<string, { node: FreeformSceneNode; path: ScenePath }>

export const OPAQUE = 0.7
export const QRCODE_MIN_SCAN = 120
export const SNAP_MIN = 4
export const SNAP_MAX = 10
export const EDGE_NEAR = 14
export const TINY_TEXT = 18
export const MAX_FONTS = 3
export const MAX_TEXT_COLORS = 6
export const HEADING_RATIO = 1.25
export const ORNAMENT_AREA_RATIO = 0.2
export const ALIGNMENT_ISSUES_PER_PAGE = 3
export const EMPTY_BAND = 0.25
export const CENTRED_BAND = 0.35
export const SIDE_ORNAMENT_SHARE = 0.05
export const BACKDROP_SHARE = 0.6
export const ORNAMENT_SHARE = 0.003
export const EMPTY_FRAME_SHARE = 0.05
export const EMPTY_FRAME_COVERED = 0.15

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦　-〿—…“”‘’]/
const UPPER = /[A-Z0-9]/

function glyphEm(char: string): number {
  if (WIDE.test(char)) return 1
  if (char === ' ') return 0.3
  if (UPPER.test(char)) return 0.66
  return 0.56
}

/** How wide `text` sets, in ems of its font size (a CJK character is 1 em). */
export function emWidth(text: string): number {
  return [...text].reduce((sum, char) => sum + glyphEm(char), 0)
}

/**
 * Convert auto-fixable issues (`text-overflow` with `fitFontSize`, and
 * `misalignment` snaps) into FreeformActions suitable for a single undo step.
 */
export function buildAuditFixActions(issues: readonly LayoutIssue[]): FreeformAction[] {
  const actions: FreeformAction[] = []
  for (const issue of issues) {
    if (issue.kind === 'text-overflow' && issue.fitFontSize && issue.path) {
      actions.push({
        type: 'node/update-style',
        slideId: issue.slideId,
        updates: [{ path: issue.path, patch: { fontSize: issue.fitFontSize } }],
      })
      continue
    }
    if (issue.kind === 'misalignment' && issue.alignment) {
      for (const move of issue.alignment.moves) {
        const patch = issue.alignment.axis === 'x' ? { x: move.to } : { y: move.to }
        actions.push({
          type: 'node/update-geometry',
          slideId: issue.slideId,
          updates: [{ path: move.path, patch }],
        })
      }
    }
  }
  return actions
}
