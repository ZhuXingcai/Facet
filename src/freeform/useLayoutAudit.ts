// In-browser 22-point layout audit runner: mounts one slide per frame inside an
// offscreen 1:1 presentation-only artboard and evaluates it with the exact same
// inspectArtboard + layoutIssues engine used by MCP check_document.

import { useCallback, useEffect, useRef, useState } from 'react'
import { waitForFramedImages } from './imageReadiness'
import {
  buildAuditFixActions,
  LAYOUT_ISSUE_KINDS,
  layoutIssues,
  type InspectedSlide,
  type LayoutIssue,
} from './layoutAudit'
import { inspectArtboard } from '../render/inspectArtboard'
import type { FreeformAction, FreeformDocument, FreeformSlide } from './types'

const IMAGE_WAIT_MS = 2_500

export interface AuditReport {
  issues: LayoutIssue[]
  slideCount: number
  passedKinds: number
  totalKinds: number
  fixActions: FreeformAction[]
  corsSkippedSlides: number
  completedAt: number
  /** Snapshot reference audited; compared with live doc to prevent applying stale fixes. */
  auditedDocument: FreeformDocument
}

export interface LayoutAuditSession {
  running: boolean
  progress: { current: number; total: number } | null
  report: AuditReport | null
  /** True when the canvas changed after the last audit completed. */
  stale: boolean
  error: string | null
  /** Active slide mounted inside the offscreen 1:1 measurement host while running. */
  measuringSlide: FreeformSlide | null
  artboardRef: React.RefObject<HTMLDivElement>
  runAudit: (targetDoc?: FreeformDocument) => void
  cancelAudit: () => void
  clearReport: () => void
}

function nextTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })
}

export function useLayoutAudit(document: FreeformDocument): LayoutAuditSession {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [report, setReport] = useState<AuditReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [measuringSlide, setMeasuringSlide] = useState<FreeformSlide | null>(null)

  const artboardRef = useRef<HTMLDivElement | null>(null)
  const runIdRef = useRef(0)
  const docRef = useRef(document)
  docRef.current = document

  const cancelAudit = useCallback(() => {
    runIdRef.current += 1
    setRunning(false)
    setProgress(null)
    setMeasuringSlide(null)
  }, [])

  const clearReport = useCallback(() => {
    setReport(null)
    setError(null)
  }, [])

  const runAudit = useCallback((targetDoc?: FreeformDocument) => {
    const snap = targetDoc ?? docRef.current
    const runId = ++runIdRef.current
    setRunning(true)
    setError(null)
    setProgress({ current: 0, total: snap.slides.length })

    void (async () => {
      try {
        if (typeof globalThis.document !== 'undefined' && globalThis.document.fonts?.ready) {
          await globalThis.document.fonts.ready
        }
        const inspected: InspectedSlide[] = []
        for (let i = 0; i < snap.slides.length; i += 1) {
          if (runIdRef.current !== runId) return
          const slide = snap.slides[i]
          setMeasuringSlide(slide)
          setProgress({ current: i + 1, total: snap.slides.length })
          await nextTwoFrames()
          if (runIdRef.current !== runId) return
          const artboard = artboardRef.current
          if (!artboard) throw new Error('audit artboard unavailable')
          const imageWait = await waitForFramedImages(artboard, { timeoutMs: IMAGE_WAIT_MS })
          await nextTwoFrames()
          if (runIdRef.current !== runId) return
          const imageError = imageWait.ok
            ? null
            : imageWait.reason === 'timeout'
              ? '图片加载超时'
              : '图片加载失败'
          inspected.push(inspectArtboard(artboard, slide.id, imageError))
        }
        if (runIdRef.current !== runId) return
        const issues = layoutIssues(snap, inspected)
        const failedKinds = new Set(issues.map((item) => item.kind)).size
        const totalKinds = LAYOUT_ISSUE_KINDS.length
        setReport({
          issues,
          slideCount: snap.slides.length,
          passedKinds: Math.max(0, totalKinds - failedKinds),
          totalKinds,
          fixActions: buildAuditFixActions(issues),
          corsSkippedSlides: inspected.filter((entry) => entry.corsSkippedImages).length,
          completedAt: Date.now(),
          auditedDocument: snap,
        })
      } catch (err) {
        if (runIdRef.current !== runId) return
        setError(err instanceof Error ? err.message : '排版体检失败')
      } finally {
        if (runIdRef.current === runId) {
          setRunning(false)
          setMeasuringSlide(null)
          setProgress(null)
        }
      }
    })()
  }, [])

  useEffect(() => () => {
    runIdRef.current += 1
  }, [])

  return {
    running,
    progress,
    report,
    stale: report !== null && report.auditedDocument !== document,
    error,
    measuringSlide,
    artboardRef,
    runAudit,
    cancelAudit,
    clearReport,
  }
}
