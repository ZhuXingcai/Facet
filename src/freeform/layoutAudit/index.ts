// Single source of truth for DingCard's 22-point layout audit, shared by
// MCP `check_document` and the in-browser one-click layout audit panel.

import { walkScene } from '../sceneTree'
import type { FreeformDocument, FreeformSceneNode, ScenePath } from '../types'
import { runDocumentChecks } from './documentChecks'
import { runMeasuredChecks } from './measuredChecks'
import { contrastRatio, posterTextOnlySlides, templateMarks } from './templateMarks'
import {
  buildAuditFixActions,
  emWidth,
  LAYOUT_ISSUE_KINDS,
  type AuditIssueEmitter,
  type InspectedSlide,
  type LayoutIssue,
} from './types'

export {
  buildAuditFixActions,
  contrastRatio,
  emWidth,
  LAYOUT_ISSUE_KINDS,
  posterTextOnlySlides,
  templateMarks,
}
export type { AuditRect, InspectedSlide, LayoutIssue, LayoutIssueKind } from './types'

export function layoutIssues(
  document: FreeformDocument,
  inspected: readonly InspectedSlide[],
): LayoutIssue[] {
  const template = templateMarks()
  const issues: LayoutIssue[] = []

  document.slides.forEach((slide, index) => {
    const page = index + 1
    const measured = inspected.find((entry) => entry.slideId === slide.id)
    const nodes = new Map<string, { node: FreeformSceneNode; path: ScenePath }>()
    walkScene(slide.nodes, (node, path) => {
      nodes.set(node.id, { node, path: [...path] })
    })

    const emit: AuditIssueEmitter = (kind, nodeId, message, extra = {}) => {
      const entry = nodeId ? nodes.get(nodeId) : undefined
      issues.push({
        page,
        slideId: slide.id,
        kind,
        nodeId,
        node: entry?.node.name ?? null,
        path: entry?.path ?? null,
        message,
        ...extra,
      })
    }

    runDocumentChecks(slide, nodes, template, emit)
    if (measured) runMeasuredChecks(slide, nodes, measured, template, emit)
  })

  return issues
}
