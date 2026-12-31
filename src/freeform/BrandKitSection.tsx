import { memo, useState } from 'react'
import { t, useLang } from '../i18n'
import { FREEFORM_FONTS } from '../theme'
import { fontLabel } from './fontChoices'
import {
  brandKitToRestyleRequest,
  createBrandKitFromDeck,
  deleteBrandKit,
  loadBrandKits,
  MAX_BRAND_KITS,
  saveBrandKit,
  type BrandKit,
} from './brandKit'
import type { RestyleRequest } from './restyle'
import { SHUFFLE_VARIANT_COUNT } from './restyleShuffle'
import type { FreeformDocument } from './types'
import '../ui/freeform-v65.css'

interface BrandKitSectionProps {
  document?: FreeformDocument
  activeKey: string | null
  activeSeed: number
  onApply: (key: string, request: RestyleRequest) => void
}

export const BrandKitSection = memo(function BrandKitSection({
  document,
  activeKey,
  activeSeed,
  onApply,
}: BrandKitSectionProps) {
  useLang()
  const [kits, setKits] = useState<BrandKit[]>(() => loadBrandKits())
  const [editing, setEditing] = useState<BrandKit | null>(null)

  function openNew(fromDeck: boolean) {
    const label = `${t('我的品牌')} ${kits.length + 1}`
    if (fromDeck && document) {
      setEditing(createBrandKitFromDeck(document, label))
      return
    }
    setEditing({
      id: `bk-${Date.now().toString(36)}`,
      name: label,
      background: '#f6f3ea',
      text: '#1c1b19',
      accents: ['#d94836', '#1a44e6'],
      headingFont: FREEFORM_FONTS[0].id,
      bodyFont: FREEFORM_FONTS[0].id,
      updatedAt: Date.now(),
    })
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault()
    if (!editing) return
    const next = saveBrandKit(editing)
    setKits(next)
    setEditing(null)
  }

  function handleDelete(id: string) {
    setKits(deleteBrandKit(id))
    if (editing?.id === id) setEditing(null)
  }

  function applyKit(kit: BrandKit) {
    const key = `brand:${kit.id}`
    const nextSeed = activeKey === key ? (activeSeed + 1) % SHUFFLE_VARIANT_COUNT : 0
    onApply(key, brandKitToRestyleRequest(kit, nextSeed))
  }

  return (
    <div className="v65-brand-section" data-testid="brand-kit-section">
      <div className="v65-section-head">
        <span className="freeform-drawer-section">{t('我的品牌')}</span>
        <div className="v65-section-actions">
          {document && kits.length < MAX_BRAND_KITS && (
            <button
              type="button"
              className="v65-mini-pill"
              data-testid="brand-kit-extract"
              title={t('从当前画布提取品牌风格')}
              onClick={() => openNew(true)}
            >
              {t('提取')}
            </button>
          )}
          {kits.length < MAX_BRAND_KITS && (
            <button
              type="button"
              className="v65-mini-pill"
              data-testid="brand-kit-new"
              title={t('新建品牌')}
              onClick={() => openNew(false)}
            >
              +
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form className="v65-brand-editor" data-testid="brand-kit-form" onSubmit={handleSave}>
          <input
            type="text"
            className="text-input v65-brand-name-input"
            aria-label={t('品牌名称')}
            placeholder={t('品牌名称')}
            value={editing.name}
            maxLength={40}
            onChange={(event) => setEditing({ ...editing, name: event.currentTarget.value })}
          />
          <div className="v65-brand-colors">
            <label className="v65-color-chip">
              <input
                type="color"
                aria-label={t('底色')}
                value={editing.background}
                onChange={(event) => setEditing({ ...editing, background: event.currentTarget.value })}
              />
              <span>{t('底色')}</span>
            </label>
            <label className="v65-color-chip">
              <input
                type="color"
                aria-label={t('文字')}
                value={editing.text}
                onChange={(event) => setEditing({ ...editing, text: event.currentTarget.value })}
              />
              <span>{t('文字')}</span>
            </label>
            <label className="v65-color-chip">
              <input
                type="color"
                aria-label={t('主色')}
                value={editing.accents[0]}
                onChange={(event) => setEditing({ ...editing, accents: [event.currentTarget.value, editing.accents[1]] })}
              />
              <span>{t('主色')}</span>
            </label>
            <label className="v65-color-chip">
              <input
                type="color"
                aria-label={t('辅色')}
                value={editing.accents[1]}
                onChange={(event) => setEditing({ ...editing, accents: [editing.accents[0], event.currentTarget.value] })}
              />
              <span>{t('辅色')}</span>
            </label>
          </div>
          <div className="v65-brand-fonts">
            <label className="v65-font-row">
              <span>{t('标题字')}</span>
              <select
                aria-label={t('标题字')}
                value={editing.headingFont}
                onChange={(event) => setEditing({ ...editing, headingFont: event.currentTarget.value })}
              >
                {FREEFORM_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>{t(font.label)}</option>
                ))}
                {!FREEFORM_FONTS.some((font) => font.id === editing.headingFont) && (
                  <option value={editing.headingFont}>{fontLabel(editing.headingFont)}</option>
                )}
              </select>
            </label>
            <label className="v65-font-row">
              <span>{t('正文字')}</span>
              <select
                aria-label={t('正文字')}
                value={editing.bodyFont}
                onChange={(event) => setEditing({ ...editing, bodyFont: event.currentTarget.value })}
              >
                {FREEFORM_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>{t(font.label)}</option>
                ))}
                {!FREEFORM_FONTS.some((font) => font.id === editing.bodyFont) && (
                  <option value={editing.bodyFont}>{fontLabel(editing.bodyFont)}</option>
                )}
              </select>
            </label>
          </div>
          <div className="v65-form-actions">
            <button type="button" className="v65-mini-pill" onClick={() => setEditing(null)}>
              {t('取消')}
            </button>
            <button type="submit" className="v65-mini-pill is-primary" data-testid="brand-kit-save">
              {t('保存品牌')}
            </button>
          </div>
        </form>
      )}

      {kits.length > 0 && (
        <div className="v65-brand-list">
          {kits.map((kit) => {
            const key = `brand:${kit.id}`
            const isActive = activeKey === key
            return (
              <div key={kit.id} className={`v65-brand-card${isActive ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="v65-brand-apply"
                  data-testid={`brand-kit-apply-${kit.id}`}
                  title={t('再点切换配色组合')}
                  onClick={() => applyKit(kit)}
                >
                  <span className="v65-brand-swatches" aria-hidden="true">
                    <i style={{ background: kit.background }} />
                    <i style={{ background: kit.text }} />
                    <i style={{ background: kit.accents[0] }} />
                    <i style={{ background: kit.accents[1] }} />
                  </span>
                  <span className="v65-brand-meta">
                    <span className="v65-brand-title">{kit.name}</span>
                    {isActive && (
                      <span className="v65-shuffle-badge">
                        {activeSeed + 1}/{SHUFFLE_VARIANT_COUNT}
                      </span>
                    )}
                  </span>
                </button>
                <div className="v65-brand-ops">
                  <button
                    type="button"
                    className="v65-icon-btn"
                    aria-label={t('编辑品牌')}
                    title={t('编辑品牌')}
                    onClick={() => setEditing(kit)}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="v65-icon-btn"
                    aria-label={t('删除品牌')}
                    title={t('删除品牌')}
                    onClick={() => handleDelete(kit.id)}
                  >
                    ×
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
})
