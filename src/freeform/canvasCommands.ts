// Freeform canvas command registry fed into the shared CommandPalette (Cmd/Ctrl+K).

import type { PaletteAction } from '../app/CommandPalette'
import { t } from '../i18n'

export type CanvasAlignment = 'left' | 'h-center' | 'right' | 'top' | 'v-center' | 'bottom'
export type CanvasDistribution = 'horizontal' | 'vertical'

export interface CanvasCommandHandlers {
  hasSelection: boolean
  canAlign: boolean
  canDistribute: boolean
  canGroup: boolean
  canUngroup: boolean
  canUndo: boolean
  canRedo: boolean
  align: (alignment: CanvasAlignment) => void
  distribute: (distribution: CanvasDistribution) => void
  group: () => void
  ungroup: () => void
  duplicate: () => void
  undo: () => void
  redo: () => void
  openStyleDrawer: () => void
  openLayersTab: () => void
  exportCurrentSlide: () => void
  toggleSafeArea?: () => void
  safeAreaActive?: boolean
  toggleThumbPreview?: () => void
  thumbPreviewActive?: boolean
  openAudit?: () => void
}

export function buildCanvasCommands(h: CanvasCommandHandlers): PaletteAction[] {
  const commands: PaletteAction[] = []

  if (h.canAlign) {
    commands.push(
      { id: 'ff-align-left', label: t('左对齐'), group: t('排列与对齐'), keywords: 'align left', icon: 'freeform', run: () => h.align('left') },
      { id: 'ff-align-center-x', label: t('水平居中对齐'), group: t('排列与对齐'), keywords: 'align center horizontal', icon: 'freeform', run: () => h.align('h-center') },
      { id: 'ff-align-right', label: t('右对齐'), group: t('排列与对齐'), keywords: 'align right', icon: 'freeform', run: () => h.align('right') },
      { id: 'ff-align-top', label: t('顶部对齐'), group: t('排列与对齐'), keywords: 'align top', icon: 'freeform', run: () => h.align('top') },
      { id: 'ff-align-center-y', label: t('垂直居中对齐'), group: t('排列与对齐'), keywords: 'align middle vertical', icon: 'freeform', run: () => h.align('v-center') },
      { id: 'ff-align-bottom', label: t('底部对齐'), group: t('排列与对齐'), keywords: 'align bottom', icon: 'freeform', run: () => h.align('bottom') },
    )
  }

  if (h.canDistribute) {
    commands.push(
      { id: 'ff-dist-x', label: t('水平等距分布'), group: t('排列与对齐'), keywords: 'distribute horizontal gap', icon: 'freeform', run: () => h.distribute('horizontal') },
      { id: 'ff-dist-y', label: t('垂直等距分布'), group: t('排列与对齐'), keywords: 'distribute vertical gap', icon: 'freeform', run: () => h.distribute('vertical') },
    )
  }

  if (h.canGroup) {
    commands.push({ id: 'ff-group', label: t('编组选中图层'), group: t('图层操作'), hint: '⌘G', keywords: 'group', icon: 'freeform', run: h.group })
  }
  if (h.canUngroup) {
    commands.push({ id: 'ff-ungroup', label: t('取消编组'), group: t('图层操作'), hint: '⇧⌘G', keywords: 'ungroup', icon: 'freeform', run: h.ungroup })
  }
  if (h.hasSelection) {
    commands.push({ id: 'ff-duplicate', label: t('复制选中图层'), group: t('图层操作'), hint: '⌘D', keywords: 'duplicate copy', icon: 'freeform', run: h.duplicate })
  }

  commands.push(
    { id: 'ff-style', label: t('打开风格与品牌面板'), group: t('画布与视图'), keywords: 'style palette brand kit shuffle', icon: 'templates', run: h.openStyleDrawer },
    { id: 'ff-layers', label: t('打开图层树面板'), group: t('画布与视图'), keywords: 'layers tree', icon: 'projects', run: h.openLayersTab },
  )

  if (h.toggleSafeArea) {
    commands.push({
      id: 'ff-safe-area',
      label: h.safeAreaActive ? t('隐藏小红书安全区') : t('显示小红书安全区'),
      group: t('画布与视图'),
      keywords: 'safe area xiaohongshu rednote margin',
      icon: 'freeform',
      run: h.toggleSafeArea,
    })
  }
  if (h.toggleThumbPreview) {
    commands.push({
      id: 'ff-thumb-preview',
      label: h.thumbPreviewActive ? t('关闭 1/4 瀑布流预览') : t('打开 1/4 瀑布流预览'),
      group: t('画布与视图'),
      keywords: 'thumbnail preview quarter feed',
      icon: 'freeform',
      run: h.toggleThumbPreview,
    })
  }
  if (h.openAudit) {
    commands.push({
      id: 'ff-audit',
      label: t('运行 22 项排版体检'),
      group: t('画布与视图'),
      keywords: 'audit check layout issues lint',
      icon: 'freeform',
      run: h.openAudit,
    })
  }

  if (h.canUndo) {
    commands.push({ id: 'ff-undo', label: t('撤销'), group: t('历史与导出'), hint: '⌘Z', keywords: 'undo', icon: 'freeform', run: h.undo })
  }
  if (h.canRedo) {
    commands.push({ id: 'ff-redo', label: t('重做'), group: t('历史与导出'), hint: '⇧⌘Z', keywords: 'redo', icon: 'freeform', run: h.redo })
  }
  commands.push({
    id: 'ff-export-current',
    label: t('导出当前页图片'),
    group: t('历史与导出'),
    keywords: 'export png download',
    icon: 'assets',
    run: h.exportCurrentSlide,
  })

  return commands
}
