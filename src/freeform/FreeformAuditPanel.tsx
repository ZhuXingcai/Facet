import { memo } from 'react'
import { t, useLang } from '../i18n'
import { FreeformPageBackground } from './FreeformPageBackground'
import { FreeformSceneNodeView } from './FreeformSceneNodeView'
import { slideBackgroundToCss } from './paint'
import type { LayoutIssue, LayoutIssueKind } from './layoutAudit'
import type { LayoutAuditSession } from './useLayoutAudit'
import type { FreeformSlide, ScenePath } from './types'
import '../ui/freeform-v65-audit.css'

const ISSUE_KIND_LABELS: Record<LayoutIssueKind, string> = {
  'text-overflow': '文字溢出',
  'text-overlap': '文字重叠',
  'covered-text': '文字被遮挡',
  'off-page': '超出画布',
  'low-contrast': '对比度不足',
  'sample-text': '示例字残留',
  'empty-text': '空文本框',
  'image-failed': '图片加载失败',
  'path-overflow': '矢量越界',
  'empty-path': '不可见矢量',
  'tiny-qrcode': '二维码过小',
  'low-contrast-qrcode': '二维码低对比',
  'progress-label-overflow': '进度标签超宽',
  'data-clipped': '图表表格截断',
  misalignment: '边缘未对齐',
  'edge-margin': '贴边过近',
  'tiny-text': '字号过小',
  'too-many-fonts': '字体过多',
  'too-many-colors': '文字色过多',
  'weak-heading': '标题层级弱',
  'empty-band': '大片留白断层',
  'empty-frame': '空图框占位',
}

const noop = () => undefined

interface FreeformAuditPanelProps {
  open: boolean
  session: LayoutAuditSession
  onClose: () => void
  onSelectIssue: (slideId: string, path: ScenePath | null) => void
  onAutoFix: () => void
}

/** Offscreen 1:1 presentation host mounted only while an audit pass is running. */
export const FreeformAuditHost = memo(function FreeformAuditHost({
  slide,
  artboardRef,
}: {
  slide: FreeformSlide | null
  artboardRef: React.RefObject<HTMLDivElement>
}) {
  if (!slide) return null
  return (
    <div className="v65-audit-offscreen" aria-hidden="true">
      <div
        ref={artboardRef}
        className="freeform-slide-preview-artboard"
        style={{
          width: slide.width,
          height: slide.height,
          background: slideBackgroundToCss(slide.background),
          transform: 'none',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <FreeformPageBackground slide={slide} presentationOnly />
        <FreeformSceneNodeView
          nodes={slide.nodes}
          slideId={slide.id}
          presentationOnly
          activeParentPath={['__audit__']}
          selectedPaths={[]}
          onNodePointerDown={noop}
          onNodeDoubleClick={noop}
          onTextChange={noop}
          onTextFocus={noop}
        />
      </div>
    </div>
  )
})

export const FreeformAuditPanel = memo(function FreeformAuditPanel({
  open,
  session,
  onClose,
  onSelectIssue,
  onAutoFix,
}: FreeformAuditPanelProps) {
  useLang()
  if (!open) return null

  const { running, progress, report, stale, error } = session
  const fixCount = report?.fixActions.length ?? 0
  const allClean = report !== null && report.issues.length === 0 && !stale

  return (
    <aside
      className="v65-audit-panel"
      data-testid="freeform-audit-panel"
      aria-label={t('排版体检')}
    >
      <div className="v65-audit-head">
        <div className="v65-audit-title-group">
          <strong>{t('排版体检')}</strong>
          {report && (
            <span className={`v65-audit-score${allClean ? ' is-pass' : ' is-warn'}`}>
              {report.passedKinds}/{report.totalKinds}
            </span>
          )}
        </div>
        <div className="v65-audit-actions">
          {fixCount > 0 && !running && !stale && (
            <button
              type="button"
              className="v65-mini-pill is-primary"
              data-testid="freeform-audit-fix"
              onClick={onAutoFix}
            >
              {t('一键修复 ({n})', { n: fixCount })}
            </button>
          )}
          <button
            type="button"
            className="v65-mini-pill"
            data-testid="freeform-audit-rerun"
            disabled={running}
            onClick={() => session.runAudit()}
          >
            {running ? t('体检中…') : t('重新体检')}
          </button>
          <button
            type="button"
            className="v65-icon-btn"
            aria-label={t('关闭面板')}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </div>

      {running && progress && (
        <div className="v65-audit-status">
          {t('正在实测第 {current}/{total} 页…', { current: progress.current, total: progress.total })}
        </div>
      )}

      {error && <div className="v65-audit-warn">{error}</div>}

      {stale && !running && (
        <div className="v65-audit-warn">{t('画布已更新，请重新体检以获取最新结果')}</div>
      )}

      {report && report.corsSkippedSlides > 0 && (
        <div className="v65-audit-warn">
          {t('{n} 页含跨域外链背景图，浏览器无法采样底色对比度', { n: report.corsSkippedSlides })}
        </div>
      )}

      {allClean && !running && (
        <div className="v65-audit-pass" data-testid="freeform-audit-pass">
          {t('22 项排版体检全部通过')}
        </div>
      )}

      {report && report.issues.length > 0 && (
        <ul className="v65-audit-list">
          {report.issues.map((issue: LayoutIssue, index: number) => (
            <li key={`${issue.slideId}-${issue.kind}-${issue.nodeId ?? index}-${index}`}>
              <button
                type="button"
                className="v65-audit-item"
                onClick={() => onSelectIssue(issue.slideId, issue.path)}
              >
                <span className="v65-audit-item-meta">
                  <span className="v65-audit-page">P{issue.page}</span>
                  <span className="v65-audit-kind">{t(ISSUE_KIND_LABELS[issue.kind])}</span>
                  {issue.node && <span className="v65-audit-node">{issue.node}</span>}
                </span>
                <span className="v65-audit-msg">{issue.message}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
})
