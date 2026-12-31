import { describe, expect, it } from 'vitest'

import { reduceFreeformDocument } from '../document'
import { buildAuditFixActions, LAYOUT_ISSUE_KINDS, layoutIssues } from '../layoutAudit'
import { TEMPLATE_REGISTRY } from '../../templates/registry'

describe('shared 22-point layoutAudit SSOT core', () => {
  it('exposes all 22 issue kinds identically to MCP check_document', () => {
    expect(LAYOUT_ISSUE_KINDS).toHaveLength(22)
    expect(new Set(LAYOUT_ISSUE_KINDS).size).toBe(22)
  })

  it('builds single-undo FreeformActions for text-overflow and misalignment issues', () => {
    const template = TEMPLATE_REGISTRY.find((entry) => entry.id === 'editorial-freeform')!
    const base = template.createFreeform!()
    const baseSlide = base.slides[0]
    const textNode = baseSlide.nodes.find((node) => node.type === 'text')!
    const doc = reduceFreeformDocument(base, {
      type: 'node/update-content',
      slideId: baseSlide.id,
      updates: [{ path: [textNode.id], patch: { text: '这是一段比模板框更长的用户自定义标题文案' } }],
    })
    const slide = doc.slides[0]
    const issues = layoutIssues(doc, [{
      slideId: slide.id,
      nodes: slide.nodes.map((node) => ({
        nodeId: node.id,
        rect: { x: node.x, y: node.y, width: 'width' in node ? node.width : 100, height: 'height' in node ? node.height : 100 },
      })),
      texts: [{
        nodeId: textNode.id,
        overflowY: 28,
        overflowX: 0,
        fitFontSize: 28,
        area: { x: textNode.x, y: textNode.y, width: 200, height: 80 },
      }],
      imageError: null,
    }])

    const overflow = issues.find((issue) => issue.kind === 'text-overflow' && issue.nodeId === textNode.id)
    expect(overflow?.fitFontSize).toBe(28)

    const actions = buildAuditFixActions(issues)
    expect(actions.length).toBeGreaterThan(0)
    const fixed = actions.reduce((current, action) => reduceFreeformDocument(current, action), doc)
    const updated = fixed.slides[0].nodes.find((node) => node.id === textNode.id)
    expect(updated?.type === 'text' ? updated.fontSize : null).toBe(28)
  })
})
