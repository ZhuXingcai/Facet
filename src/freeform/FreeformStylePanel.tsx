import { memo, useState } from 'react'
import { t, useLang } from '../i18n'
import { BrandKitSection } from './BrandKitSection'
import { fontLabel } from './fontChoices'
import { FONT_SETS, PALETTES, STYLE_LOOKS, type RestyleRequest } from './restyle'
import { SHUFFLE_VARIANT_COUNT } from './restyleShuffle'
import type { FreeformDocument } from './types'
import '../ui/freeform-v65.css'

/**
 * The 风格 drawer puts a whole look on every page at once: a saved Brand Kit,
 * a look (palette and fonts together), a palette, or a font set. Clicking the
 * same look, palette, or brand kit repeatedly shuffles its OKLab colour roles
 * while preserving WCAG text readability. Every choice is one undo step.
 */
export const FreeformStylePanel = memo(function FreeformStylePanel({
  document,
  onRestyle,
}: {
  document?: FreeformDocument
  onRestyle: (request: RestyleRequest) => void
}) {
  useLang()
  const [shuffleState, setShuffleState] = useState<{ key: string | null; seed: number }>({
    key: null,
    seed: 0,
  })

  function pickShuffled(key: string, request: RestyleRequest) {
    const nextSeed = shuffleState.key === key ? (shuffleState.seed + 1) % SHUFFLE_VARIANT_COUNT : 0
    setShuffleState({ key, seed: nextSeed })
    onRestyle(nextSeed > 0 ? { ...request, shuffleSeed: nextSeed } : request)
  }

  function applyBrand(key: string, request: RestyleRequest) {
    setShuffleState({ key, seed: request.shuffleSeed ?? 0 })
    onRestyle(request)
  }

  return (
    <>
      <BrandKitSection
        document={document}
        activeKey={shuffleState.key}
        activeSeed={shuffleState.seed}
        onApply={applyBrand}
      />

      <div className="freeform-drawer-section">{t('搭配')}</div>
      <div className="freeform-looks">
        {STYLE_LOOKS.map((look) => {
          const palette = PALETTES.find((candidate) => candidate.id === look.palette)!
          const fonts = FONT_SETS.find((candidate) => candidate.id === look.fontSet)!
          const key = `look:${look.id}`
          const isActive = shuffleState.key === key
          return (
            <button
              key={look.id}
              type="button"
              className={`freeform-look${isActive ? ' is-shuffled' : ''}`}
              data-testid={`style-look-${look.id}`}
              title={t('再点切换配色组合')}
              onClick={() => pickShuffled(key, { palette: look.palette, fontSet: look.fontSet })}
            >
              <span className="freeform-look-page" style={{ background: palette.background, color: palette.text }} aria-hidden="true">
                <span className="freeform-look-title" style={{ fontFamily: fonts.heading }}>{t('标题')}</span>
                <i className="freeform-look-accent" style={{ background: palette.accents[0] }} />
                <span className="freeform-look-body" style={{ fontFamily: fonts.body }}>{t('正文内容')}</span>
              </span>
              <span className="v65-palette-row">
                <span className="freeform-palette-name">{t(look.name)}</span>
                {isActive && <span className="v65-shuffle-badge">{shuffleState.seed + 1}/{SHUFFLE_VARIANT_COUNT}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="freeform-drawer-section">{t('配色')}</div>
      <div className="freeform-palettes">
        {PALETTES.map((palette) => {
          const key = `palette:${palette.id}`
          const isActive = shuffleState.key === key
          return (
            <button
              key={palette.id}
              type="button"
              className={`freeform-palette${isActive ? ' is-shuffled' : ''}`}
              data-testid={`style-palette-${palette.id}`}
              title={t('再点切换配色组合')}
              onClick={() => pickShuffled(key, { palette: palette.id })}
            >
              <span className="freeform-palette-chip" style={{ background: palette.background, color: palette.text }} aria-hidden="true">
                Aa
                <span className="freeform-palette-accents">
                  {palette.accents.map((accent) => <i key={accent} style={{ background: accent }} />)}
                </span>
              </span>
              <span className="v65-palette-row">
                <span className="freeform-palette-name">{t(palette.name)}</span>
                {isActive && <span className="v65-shuffle-badge">{shuffleState.seed + 1}/{SHUFFLE_VARIANT_COUNT}</span>}
              </span>
            </button>
          )
        })}
      </div>

      <div className="freeform-drawer-section">{t('字体组合')}</div>
      <div className="freeform-font-sets">
        {FONT_SETS.map((set) => (
          <button
            key={set.id}
            type="button"
            className="freeform-font-set"
            data-testid={`style-font-set-${set.id}`}
            onClick={() => onRestyle({ fontSet: set.id })}
          >
            <span className="freeform-font-set-name" style={{ fontFamily: set.heading }}>{t(set.name)}</span>
            <span className="freeform-font-set-body">
              <span style={{ fontFamily: set.heading }}>{fontLabel(set.heading)}</span>
              {set.body !== set.heading && <> + <span style={{ fontFamily: set.body }}>{fontLabel(set.body)}</span></>}
            </span>
          </button>
        ))}
      </div>
    </>
  )
})
