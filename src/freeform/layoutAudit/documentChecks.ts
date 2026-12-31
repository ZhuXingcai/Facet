// Document-level and design-quality checks (no DOM measurements required).

import { chartLabelFont } from '../charts'
import { progressGeometry } from '../progress'
import { walkScene } from '../sceneTree'
import { tableGeometry } from '../tables'
import { timelineGeometry } from '../timeline'
import type { FreeformSceneNode, FreeformSlide, ScenePath } from '../types'
import {
  contrastRatio,
  decorationKey,
  namesOfTemplateNodes,
  short,
  solidColor,
  type TemplateMarks,
} from './templateMarks'
import {
  ALIGNMENT_ISSUES_PER_PAGE,
  EDGE_NEAR,
  emWidth,
  HEADING_RATIO,
  MAX_FONTS,
  MAX_TEXT_COLORS,
  OPAQUE,
  ORNAMENT_AREA_RATIO,
  QRCODE_MIN_SCAN,
  SNAP_MAX,
  SNAP_MIN,
  TINY_TEXT,
  type AuditIssueEmitter,
  type AuditNodeMap,
} from './types'

type LeafNode = Exclude<FreeformSceneNode, { type: 'group' }>

export function runDocumentChecks(
  slide: FreeformSlide,
  nodes: AuditNodeMap,
  template: TemplateMarks,
  issue: AuditIssueEmitter,
): void {
  const knownSamples = template.samples

  for (const { node } of nodes.values()) {
    if (node.type === 'path' && !node.hidden && node.fill.type === 'transparent' && node.strokeWidth === 0) {
      issue('empty-path', node.id, '图形既没有填充也没有描边，看不见：给 fill 一个颜色，或把 strokeWidth 设成大于 0。')
    }
    if (node.type !== 'text' || node.hidden) continue
    const large = node.fontSize >= 48 || (node.fontWeight === 'bold' && node.fontSize >= 40)
    for (const span of node.spans ?? []) {
      const words = span.color ?? solidColor(node.textFill)
      if (!span.highlight || !words) continue
      const ratio = contrastRatio(words, span.highlight)
      if (ratio !== null && ratio < (large ? 3 : 4.5)) {
        issue('low-contrast', node.id, `高亮的「${short(node.text.slice(span.start, span.end))}」字色和高亮色太接近（对比度 ${ratio.toFixed(1)}:1），看不清：换一个和字色反差大的高亮色，或改这几个字的颜色。`)
        break
      }
    }
    if (!node.text.trim()) issue('empty-text', node.id, '文字是空的：填上内容或删掉这个文本框。')
    else if (knownSamples.get(node.text.trim())?.has(node.name)) {
      issue('sample-text', node.id, `还是模板里的示例文字「${short(node.text)}」：换成自己的内容或删掉。`)
    }
  }

  walkScene(slide.nodes, (node) => {
    if (node.type === 'qrcode') {
      if (Math.min(node.width, node.height) < QRCODE_MIN_SCAN) {
        issue('tiny-qrcode', node.id, `二维码只有 ${Math.round(node.width)}×${Math.round(node.height)}px，手机很难扫：至少 ${QRCODE_MIN_SCAN}×${QRCODE_MIN_SCAN}，或把导出倍率开到 2。`)
      }
      const contrast = contrastRatio(node.dark, node.light)
      if (contrast !== null && contrast < 3) {
        issue('low-contrast-qrcode', node.id, `码点色和背景色太接近（对比度 ${contrast.toFixed(1)}:1），扫码不稳：把 dark 和 light 拉开（如 #18181b 和 #ffffff）。`)
      }
    }
    if (node.type === 'progress' && node.label !== undefined) {
      const geometry = progressGeometry(node.width, node.height, node.progressKind, node.value, { label: true })
      if (geometry.label) {
        const labelWidth = emWidth(node.label) * geometry.label.fontSize
        if (labelWidth > node.width) {
          issue('progress-label-overflow', node.id, `标签「${node.label}」比元素宽（约 ${Math.round(labelWidth)}px > ${Math.round(node.width)}px）：缩短标签，或把元素加宽。`)
        }
      }
    }
  })

  const groundUnder = (node: FreeformSceneNode): string | null => {
    const index = slide.nodes.indexOf(node)
    const centre = { x: node.x + ('width' in node ? node.width : 0) / 2, y: node.y + ('height' in node ? node.height : 0) / 2 }
    for (let below = (index === -1 ? 0 : index) - 1; below >= 0; below -= 1) {
      const under = slide.nodes[below]
      if (under.hidden || under.type === 'group' || under.type === 'text' || under.type === 'line') continue
      if (centre.x < under.x || centre.y < under.y || centre.x > under.x + under.width || centre.y > under.y + under.height) continue
      if ((under.opacity ?? 1) < OPAQUE) continue
      if (under.type === 'shape' || under.type === 'path') {
        if (under.fill.type === 'transparent') continue
        return solidColor(under.fill)
      }
      return null
    }
    const background = slide.background
    if (background.type === 'solid' || background.type === 'pattern') return background.color
    if (background.type === 'linear-gradient') return 'stops' in background ? background.stops[0].color : background.from
    if (background.type === 'radial-gradient') return background.stops[0].color
    return background.type === 'transparent' ? '#ffffff' : null
  }

  const dataWords = (node: FreeformSceneNode, what: string, size: number, color: string, needed = 4.5) => {
    if (size < TINY_TEXT) {
      issue('tiny-text', node.id, `「${node.name}」的${what}只有 ${Math.round(size)}px，手机上看不清：把「${node.name}」放大，或减少它装的内容。`)
    }
    const ground = groundUnder(node)
    const contrast = ground ? contrastRatio(color, ground) : null
    if (contrast !== null && contrast < needed) {
      issue('low-contrast', node.id, `「${node.name}」的${what}（${color}）和底色 ${ground} 对比只有 ${contrast.toFixed(1)}:1：用 node/update-style 把 ink 设成${(contrastRatio(ground!, '#ffffff') ?? 0) > (contrastRatio(ground!, '#000000') ?? 0) ? '浅色（如 #f4f4f5）' : '深色（如 #27272a）'}。`)
    }
  }

  walkScene(slide.nodes, (node) => {
    if (node.hidden) return
    if (node.type === 'table') {
      const geometry = tableGeometry(node.width, node.height, node.rows, node.cols, node.cells, { headerRow: node.headerRow, striped: node.striped, colWidths: node.colWidths, fontSize: node.fontSize })
      dataWords(node, '格子文字', geometry.fontSize, node.ink ?? '#3f3f46')
      if (geometry.clipped.length > 0) {
        const where = geometry.clipped.slice(0, 3).map((index) => `第 ${Math.floor(index / node.cols) + 1} 行第 ${index % node.cols + 1} 列`).join('、')
        issue('data-clipped', node.id, `「${node.name}」${where}${geometry.clipped.length > 3 ? ` 等 ${geometry.clipped.length} 格` : ''}放不下，被省略号截掉了：把表格放大、删短这些格，或减少行列。`)
      }
    } else if (node.type === 'timeline') {
      const geometry = timelineGeometry(node.width, node.height, node.items, { horizontal: node.horizontal })
      dataWords(node, '条目文字', geometry.fontSize, node.ink ?? '#3f3f46')
      const cut = geometry.entries.flatMap((entry, index) => entry.textLines.some((line) => line.text.endsWith('…')) ? [index + 1] : [])
      if (cut.length > 0) {
        issue('data-clipped', node.id, `「${node.name}」第 ${cut.join('、')} 条放不下，被省略号截掉了：把时间线放大、删短这些条目，或减少条目。`)
      }
    } else if (node.type === 'chart') {
      if (node.chartKind !== 'ring') {
        const kind = node.chartKind === 'radar' ? 'radar' : node.chartKind === 'line' ? 'line' : 'bar'
        dataWords(node, '类目文字', chartLabelFont(node.height, node.width, node.labels, kind), node.ink ?? '#3f3f46')
      }
    } else if (node.type === 'progress' && node.label !== undefined) {
      const geometry = progressGeometry(node.width, node.height, node.progressKind, node.value, { label: true })
      if (geometry.label) dataWords(node, '目标名', geometry.label.fontSize, node.ink ?? '#3f3f46')
    }
  })

  const boxes: Array<{ node: LeafNode; index: number; box: { x: number; y: number; width: number; height: number } }> = []
  slide.nodes.forEach((node, index) => {
    if (node.type === 'group' || node.hidden) return
    if (Math.round(node.rotation) % 360 !== 0) return
    boxes.push({ node, index, box: { x: node.x, y: node.y, width: node.width, height: node.height } })
  })
  const alignmentTargets = boxes.filter(({ box }) => box.width >= 24 && box.height >= 24)
  const ownTexts = boxes
    .map((entry) => entry.node)
    .filter((node) => node.type === 'text' && node.text.trim() !== '' && !template.decoration.has(decorationKey(node)))
    .filter((node): node is Extract<FreeformSceneNode, { type: 'text' }> => node.type === 'text')

  for (const { node, box } of boxes) {
    if (box.width * box.height > 0.4 * slide.width * slide.height) continue
    const distances: Array<[string, number]> = [
      ['左', box.x],
      ['上', box.y],
      ['右', slide.width - box.x - box.width],
      ['下', slide.height - box.y - box.height],
    ]
    for (const [edge, distance] of distances) {
      if (distance > 2 && distance < EDGE_NEAR) {
        issue('edge-margin', node.id, `「${node.name}」离${edge}页边只有 ${Math.round(distance)}px，不上不下看着像失手：要么贴边出血，要么留出 24px 以上的边距。`)
        break
      }
    }
  }

  for (const node of ownTexts) {
    if (node.fontSize < TINY_TEXT) {
      issue('tiny-text', node.id, `「${short(node.text)}」只有 ${Math.round(node.fontSize)}px，手机上看不清：正文至少 ${TINY_TEXT}px，或把内容删短。`)
    }
  }

  if (ownTexts.length > 0) {
    const fonts = new Set(ownTexts.map((node) => node.fontFamily))
    if (fonts.size > MAX_FONTS) {
      issue('too-many-fonts', null, `这一页用了 ${fonts.size} 种字体（${[...fonts].slice(0, 4).map(short).join('、')}${fonts.size > 4 ? '…' : ''}）：两种以内最好，标题一种、正文一种。`)
    }
    const colours = new Set<string>()
    for (const node of ownTexts) {
      const fill = node.textFill
      if (fill.type === 'solid') colours.add(fill.color.toLowerCase())
      else if (fill.type === 'radial-gradient') fill.stops.forEach((stop: { color: string }) => colours.add(stop.color.toLowerCase()))
      else if (fill.type === 'linear-gradient') {
        if ('stops' in fill) fill.stops.forEach((stop: { color: string }) => colours.add(stop.color.toLowerCase()))
        else {
          colours.add(fill.from.toLowerCase())
          colours.add(fill.to.toLowerCase())
        }
      }
    }
    if (colours.size > MAX_TEXT_COLORS) {
      issue('too-many-colors', null, `这一页的文字用了 ${colours.size} 种颜色：一页 3–4 种以内最好，其余用深浅变化。`)
    }
    if (ownTexts.length >= 3) {
      const sizes = ownTexts.map((node) => node.fontSize).sort((a, b) => b - a)
      const body = sizes.slice(1)
      const median = body[Math.floor(body.length / 2)]
      const heading = Math.max(sizes[0], ...boxes.flatMap(({ node }) => node.type === 'text' && node.text.trim() ? [node.fontSize] : []))
      if (heading < HEADING_RATIO * median) {
        issue('weak-heading', null, `这一页最大的字只有 ${Math.round(heading)}px，和正文（约 ${Math.round(median)}px）拉不开：标题放大到 1.4 倍以上，或正文缩小。`)
      }
    }
  }

  checkMisalignment(alignmentTargets, issue)
}

type AlignmentTarget = { node: LeafNode; index: number; box: { x: number; y: number; width: number; height: number } }
type EdgeKind = 'start' | 'centre' | 'end'

function checkMisalignment(alignmentTargets: readonly AlignmentTarget[], issue: AuditIssueEmitter): void {
  const edgesOf = (entry: AlignmentTarget, axis: 'x' | 'y'): EdgeKind[] => {
    const { node } = entry
    if (node.type !== 'text' || node.vertical) return ['start', 'centre', 'end']
    if (axis === 'x') return node.align === 'center' ? ['centre'] : node.align === 'right' ? ['end'] : ['start']
    return node.verticalAlign === 'middle' ? ['centre'] : node.verticalAlign === 'bottom' ? ['end'] : ['start']
  }
  const edgeAt = (entry: AlignmentTarget, axis: 'x' | 'y', kind: EdgeKind): number => {
    const start = axis === 'x' ? entry.box.x : entry.box.y
    const size = axis === 'x' ? entry.box.width : entry.box.height
    return kind === 'start' ? start : kind === 'centre' ? start + size / 2 : start + size
  }
  const linedUp = (a: AlignmentTarget, b: AlignmentTarget, axis: 'x' | 'y'): boolean => {
    const theirs = edgesOf(b, axis)
    return edgesOf(a, axis).some((kind) => theirs.includes(kind) && Math.abs(edgeAt(a, axis, kind) - edgeAt(b, axis, kind)) < 0.5)
  }
  const inside = (inner: AlignmentTarget['box'], outer: AlignmentTarget['box']): boolean => inner.x >= outer.x - 0.5
    && inner.y >= outer.y - 0.5
    && inner.x + inner.width <= outer.x + outer.width + 0.5
    && inner.y + inner.height <= outer.y + outer.height + 0.5
  const nested = (a: AlignmentTarget, b: AlignmentTarget): boolean => inside(a.box, b.box) || inside(b.box, a.box)
  const EDGE_WORDS: Record<'x' | 'y', Record<EdgeKind, string>> = {
    x: { start: '左边', centre: '中线', end: '右边' },
    y: { start: '上边', centre: '中线', end: '下边' },
  }
  const templateNames = namesOfTemplateNodes()
  for (const axis of ['x', 'y'] as const) {
    let reported = 0
    const moved = new Set<string>()
    for (const kind of ['start', 'centre', 'end'] as const) {
      const clusters: Array<Array<AlignmentTarget & { edge: number }>> = []
      const sorted = alignmentTargets
        .filter((entry) => edgesOf(entry, axis).includes(kind))
        .map((entry) => ({ ...entry, edge: edgeAt(entry, axis, kind) }))
        .sort((a, b) => a.edge - b.edge)
      for (const item of sorted) {
        const last = clusters[clusters.length - 1]
        if (last && item.edge - last[last.length - 1].edge <= SNAP_MAX) last.push(item)
        else clusters.push([item])
      }
      for (const cluster of clusters) {
        if (cluster.length < 2) continue
        const span = cluster[cluster.length - 1].edge - cluster[0].edge
        if (span < SNAP_MIN || reported >= ALIGNMENT_ISSUES_PER_PAGE) continue
        const byArea = (a: AlignmentTarget, b: AlignmentTarget) => b.box.width * b.box.height - a.box.width * a.box.height
        const designed = cluster.filter((item) => templateNames.has(item.node.name))
        const anchor = [...(designed.length > 0 ? designed : cluster)].sort(byArea)[0]
        const anchorArea = anchor.box.width * anchor.box.height
        const clusterWith = cluster.filter((item) => item.node.id === anchor.node.id
          || (item.box.width * item.box.height >= ORNAMENT_AREA_RATIO * anchorArea
            && !(templateNames.has(item.node.name) && templateNames.has(anchor.node.name))
            && !moved.has(item.node.id)
            && !linedUp(item, anchor, axis)
            && !nested(item, anchor)
            && !(designed.length > 0 && !templateNames.has(item.node.name)
              && designed.some((other) => Math.abs(edgeAt(other, axis, kind) - item.edge) < 0.5))))
        const spanWith = clusterWith.length >= 2
          ? clusterWith[clusterWith.length - 1].edge - clusterWith[0].edge
          : 0
        if (spanWith < SNAP_MIN) continue
        const moves = clusterWith
          .filter((item) => item.node.id !== anchor.node.id && Math.abs(item.edge - anchor.edge) >= SNAP_MIN)
          .filter((item) => designed.length === 0 || !templateNames.has(item.node.name))
          .map((item) => {
            const from = axis === 'x' ? item.box.x : item.box.y
            return { path: [item.node.id] as ScenePath, nodeId: item.node.id, from, to: from + anchor.edge - item.edge }
          })
        if (moves.length === 0) continue
        reported += 1
        moves.forEach((move) => moved.add(move.nodeId))
        const away = [...moves].sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))[0]
        const awayNode = cluster.find((item) => item.node.id === away.nodeId)!
        issue('misalignment', anchor.node.id,
          `「${awayNode.node.name}」和「${anchor.node.name}」的${EDGE_WORDS[axis][kind]}差 ${Math.round(Math.abs(away.to - away.from))}px：对齐到一起更整齐。`,
          { alignment: { axis, anchorId: anchor.node.id, moves } })
      }
    }
  }
}
