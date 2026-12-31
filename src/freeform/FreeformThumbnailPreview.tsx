import { memo } from 'react'
import { t, useLang } from '../i18n'
import { FreeformSlidePreview } from './FreeformSlidePreview'
import type { FreeformSlide } from './types'
import '../ui/freeform-v65-audit.css'

interface FreeformThumbnailPreviewProps {
  slide: FreeformSlide
  onClose: () => void
}

const FEED_CARD_WIDTH = 176
const MAX_FEED_CARD_HEIGHT = 264

/**
 * Floating 1/4 mobile-feed readability preview reusing FreeformSlidePreview
 * directly so creators can verify cover legibility at thumbnail scale.
 */
export const FreeformThumbnailPreview = memo(function FreeformThumbnailPreview({
  slide,
  onClose,
}: FreeformThumbnailPreviewProps) {
  useLang()
  const ratio = slide.width > 0 ? slide.height / slide.width : 1
  const rawHeight = Math.round(FEED_CARD_WIDTH * ratio)
  const frameHeight = Math.min(MAX_FEED_CARD_HEIGHT, Math.max(96, rawHeight))
  const frameWidth = rawHeight > MAX_FEED_CARD_HEIGHT
    ? Math.max(96, Math.round(MAX_FEED_CARD_HEIGHT / ratio))
    : FEED_CARD_WIDTH

  return (
    <aside
      className="v65-thumb-float"
      data-testid="freeform-thumb-preview"
      aria-label={t('1/4 瀑布流预览')}
    >
      <div className="v65-thumb-head">
        <span className="v65-thumb-tag">1/4 · {slide.width}×{slide.height}</span>
        <button
          type="button"
          className="v65-icon-btn"
          aria-label={t('关闭面板')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="v65-thumb-stage">
        <FreeformSlidePreview
          slide={slide}
          frameWidth={frameWidth}
          frameHeight={frameHeight}
        />
      </div>
    </aside>
  )
})
