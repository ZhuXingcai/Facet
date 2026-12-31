// Thin re-export of the shared 22-point layout audit core in src/freeform/layoutAudit,
// guaranteeing 100% parity between MCP check_document and the in-browser audit panel.

export {
  buildAuditFixActions,
  contrastRatio,
  emWidth,
  LAYOUT_ISSUE_KINDS,
  layoutIssues,
  posterTextOnlySlides,
  templateMarks,
} from '../../../src/freeform/layoutAudit'

export type {
  AuditRect,
  InspectedSlide,
  LayoutIssue,
  LayoutIssueKind,
} from '../../../src/freeform/layoutAudit'
