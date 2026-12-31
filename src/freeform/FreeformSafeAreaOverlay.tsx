import { memo } from 'react'
import { t, useLang } from '../i18n'
import '../ui/freeform-v65-audit.css'

interface FreeformSafeAreaOverlayProps {
  width: number
  height: number
  renderScale: number
}

/**
 * Non-exporting visual guide (`freeform-ui-only`) showing social card safe
 * margins and, on vertical cards (e.g. RedNote 3:4 / 9:16), the bottom 12%
 * app UI occlusion band.
 */
export const FreeformSafeAreaOverlay = memo(function FreeformSafeAreaOverlay({
  width,
  height,
  renderScale,
}: FreeformSafeAreaOverlayProps) {
  useLang()
  const safeX = Math.round(width * 0.065)
  const safeTop = Math.round(height * 0.06)
  const isVertical = height > width
  const bottomBlocked = isVertical ? Math.round(height * 0.12) : Math.round(height * 0.06)
  const invScale = renderScale > 0 ? 1 / renderScale : 1

  return (
    <div
      className="freeform-ui-only v65-safe-area"
      data-testid="freeform-safe-area-overlay"
      aria-hidden="true"
    >
      <div
        className="v65-safe-frame"
        style={{
          left: safeX,
          top: safeTop,
          right: safeX,
          bottom: bottomBlocked,
          borderWidth: Math.max(1, invScale),
        }}
      />
      {isVertical && (
        <div
          className="v65-safe-bottom-band"
          style={{ height: bottomBlocked }}
        >
          <span
            className="v65-safe-label"
            style={{ fontSize: Math.max(11, Math.round(11 * invScale)) }}
          >
            {t('底部防遮挡区')}
          </span>
        </div>
      )}
    </div>
  )
})
