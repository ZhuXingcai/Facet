// Measured layout checks (operating on 1:1 DOM/SVG/Canvas measurements).

import type { FreeformSceneNode, FreeformSlide } from '../types'
import {
  colourKey,
  contrastRatio,
  coversBelow,
  decorationKey,
  enclosing,
  intersection,
  paintedShare,
  paintsAt,
  solidColor,
  viewBoxNumber,
  type TemplateMarks,
} from './templateMarks'
import {
  BACKDROP_SHARE,
  CENTRED_BAND,
  EMPTY_BAND,
  EMPTY_FRAME_COVERED,
  EMPTY_FRAME_SHARE,
  OPAQUE,
  ORNAMENT_SHARE,
  SIDE_ORNAMENT_SHARE,
  type AuditIssueEmitter,
  type AuditNodeMap,
  type AuditRect,
  type InspectedSlide,
} from './types'

type LeafNode = Exclude<FreeformSceneNode, { type: 'group' }>

export function runMeasuredChecks(
  slide: FreeformSlide,
  nodes: AuditNodeMap,
  measured: InspectedSlide,
  template: TemplateMarks,
  issue: AuditIssueEmitter,
): void {
  const masks = new Map<string, string>()
  for (const drawn of measured.paths ?? []) {
    const entry = nodes.get(drawn.nodeId)
    const turned = entry?.path.some((id) => (nodes.get(id)?.node.rotation ?? 0) % 360 !== 0)
    if (drawn.mask && entry && !turned) masks.set(drawn.nodeId, drawn.mask)
  }

  if (measured.imageError) issue('image-failed', null, `${measured.imageError}：检查图片地址是否能打开。`)

  for (const drawn of measured.paths ?? []) {
    const node = nodes.get(drawn.nodeId)?.node
    if (!node || node.type !== 'path') continue
    const { bounds } = drawn
    const overflow = Math.max(-bounds.x, -bounds.y, bounds.x + bounds.width - node.width, bounds.y + bounds.height - node.height)
    if (overflow <= Math.max(2, Math.max(node.width, node.height) * 0.05)) continue
    const sx = node.width / node.viewBox.width
    const sy = node.height / node.viewBox.height
    const fitted = {
      x: viewBoxNumber(node.viewBox.x + bounds.x / sx),
      y: viewBoxNumber(node.viewBox.y + bounds.y / sy),
      width: viewBoxNumber(Math.max(bounds.width / sx, 0.01)),
      height: viewBoxNumber(Math.max(bounds.height / sy, 0.01)),
    }
    issue('path-overflow', node.id, `图形画到了自己的框外（超出约 ${Math.round(overflow)}px）：viewBox 没有包住 d 用到的坐标。`
      + `把 viewBox 改成 { x: ${fitted.x}, y: ${fitted.y}, width: ${fitted.width}, height: ${fitted.height} } 正好包住图形，`
      + '再按需要调整节点盒的宽高比；或者改 d 让坐标落在原 viewBox 里。')
  }

  const order = measured.nodes.map((entry) => entry.nodeId)
  const rectOf = new Map(measured.nodes.map((entry) => [entry.nodeId, entry.rect]))
  const texts = measured.texts.filter((text) => nodes.get(text.nodeId)?.node.type === 'text')

  for (const text of texts) {
    const node = nodes.get(text.nodeId)!.node
    if (node.type !== 'text') continue
    if (template.decoration.has(decorationKey(node))) continue
    if (text.overflowY > 2 || text.overflowX > 2) {
      const amount = Math.round(Math.max(text.overflowY, text.overflowX))
      issue('text-overflow', node.id, text.fitFontSize
        ? `文字放不下，多出 ${amount}px 被裁掉了：字号改成 ${text.fitFontSize} 就能放下，或者删短一些。`
        : `文字放不下，多出 ${amount}px 被裁掉了：删短一些或把文本框加大。`,
      text.fitFontSize ? { fitFontSize: text.fitFontSize } : {})
    }
    const area = text.area
    if (!area) continue
    if (area.x < -2 || area.y < -2 || area.x + area.width > slide.width + 2 || area.y + area.height > slide.height + 2) {
      issue('off-page', node.id, '文字跑出了页面边缘：把它移回页面里。')
    }
  }

  for (const [firstIndex, first] of texts.entries()) {
    for (const second of texts.slice(firstIndex + 1)) {
      if (!first.area || !second.area) continue
      if (intersection(first.area, second.area) > 24) {
        const other = nodes.get(second.nodeId)!.node
        issue('text-overlap', first.nodeId, `和「${other.name}」的文字叠在一起了：挪开其中一个，或者删短。`)
      }
    }
  }

  for (const text of texts) {
    if (!text.area) continue
    const textAt = order.indexOf(text.nodeId)
    const textArea = text.area.width * text.area.height
    for (const above of order.slice(textAt + 1)) {
      const entry = nodes.get(above)
      if (!entry || entry.node.type === 'text' || entry.node.type === 'group') continue
      const node = entry.node
      if ((node.opacity ?? 1) < OPAQUE) continue
      if (!coversBelow(node)) continue
      const rect = rectOf.get(above)
      const mask = masks.get(above)
      const covered = rect && textArea > 0 && (mask
        ? paintedShare(mask, rect, text.area) > 0.3
        : intersection(rect, text.area) / textArea > 0.3)
      if (covered) {
        issue('covered-text', text.nodeId, `被上面的「${node.name}」挡住了：把文字移到它上层，或者挪开。`)
        break
      }
    }
  }

  for (const text of texts) {
    const node = nodes.get(text.nodeId)!.node
    if (node.type !== 'text' || !text.area || (node.opacity ?? 1) < OPAQUE) continue
    const color = solidColor(node.textFill)
    if (!color) continue
    const centre = { x: text.area.x + text.area.width / 2, y: text.area.y + text.area.height / 2 }
    const textAt = order.indexOf(text.nodeId)
    let background: string | null | undefined = node.effect?.type === 'background' ? node.effect.color : undefined
    const onLabel = background !== undefined
    for (const below of onLabel ? [] : order.slice(0, textAt).reverse()) {
      const entry = nodes.get(below)
      if (!entry || entry.node.type === 'group' || entry.node.type === 'line' || entry.node.type === 'text') continue
      if (entry.node.type === 'path' && entry.node.fill.type === 'transparent') continue
      const rect = rectOf.get(below)
      if (!rect || centre.x < rect.x || centre.x > rect.x + rect.width || centre.y < rect.y || centre.y > rect.y + rect.height) continue
      const mask = masks.get(below)
      if (mask && !paintsAt(mask, rect, centre.x, centre.y)) continue
      if ((entry.node.opacity ?? 1) < OPAQUE) continue
      background = entry.node.type === 'shape' || entry.node.type === 'path' ? solidColor(entry.node.fill) : null
      break
    }
    const onPicture = background === undefined && slide.background.type === 'image'
    if (background === undefined) {
      background = onPicture
        ? measured.backdrops?.find((entry) => entry.nodeId === node.id)?.color ?? null
        : solidColor(slide.background)
    }
    if (!background || template.colourPairs.has(colourKey(color, background))) continue
    const ratio = contrastRatio(color, background)
    const large = node.fontSize >= 48 || (node.fontWeight === 'bold' && node.fontSize >= 40)
    const needed = large ? 3 : 4.5
    const outlined = node.effect?.type === 'outline' && (contrastRatio(color, node.effect.color) ?? 0) >= needed
    if (ratio !== null && ratio < needed && !outlined) {
      issue('low-contrast', node.id, onLabel
        ? `文字颜色和它的底色块太接近（对比度 ${ratio.toFixed(1)}:1），看不清：换一个和底色块反差大的颜色。`
        : onPicture
          ? `文字压在背景图上，和身后那块颜色太接近（对比度 ${ratio.toFixed(1)}:1），看不清：换一个和照片反差大的颜色，或在文字下面垫一块半透明色块。`
          : `文字颜色和底色太接近（对比度 ${ratio.toFixed(1)}:1），手机上看不清：换深一点或浅一点的颜色。`)
    }
  }

  checkBandsAndFrames(slide, nodes, measured, rectOf, texts, issue)
}

function checkBandsAndFrames(
  slide: FreeformSlide,
  nodes: AuditNodeMap,
  measured: InspectedSlide,
  rectOf: Map<string, AuditRect>,
  texts: InspectedSlide['texts'],
  issue: AuditIssueEmitter,
): void {
  const pageArea = slide.width * slide.height
  const wordsOf = new Map(texts.map((text) => [text.nodeId, text.area]))
  const unmeasured = [...nodes.values()].some(({ node, path }) => node.type !== 'group'
    && !path.some((id) => nodes.get(id)?.node.hidden) && !rectOf.has(node.id))
  const shown = unmeasured ? [] : measured.nodes.flatMap((entry, z) => {
    const found = nodes.get(entry.nodeId)
    if (!found || found.node.type === 'group' || found.path.some((id) => nodes.get(id)?.node.hidden)) return []
    const node = found.node as LeafNode
    if (node.type === 'text' && !node.text.trim()) return []
    const rect = node.type === 'text' ? wordsOf.get(node.id) ?? null : entry.rect
    return rect && rect.width > 0 && rect.height > 0 ? [{ node, rect, z }] : []
  })
  type Shown = (typeof shown)[number]
  const heldBy = (entry: Shown) => shown.filter((other) => other.z > entry.z
    && other.rect.x >= entry.rect.x - 1 && other.rect.y >= entry.rect.y - 1
    && other.rect.x + other.rect.width <= entry.rect.x + entry.rect.width + 1
    && other.rect.y + other.rect.height <= entry.rect.y + entry.rect.height + 1)
  const holdsAbove = (entry: Shown) => heldBy(entry).length > 0
  const isPicture = (node: LeafNode) => node.type === 'image' || (node.type === 'shape' && node.fill.type === 'image')

  if (!unmeasured && slide.background.type !== 'image') {
    const fills = shown.filter((entry) => {
      const { node, rect } = entry
      if (node.type === 'text' || isPicture(node)) return true
      if (node.type === 'line' || Math.min(rect.width, rect.height) <= 6) return rect.width >= rect.height
      const share = (rect.width * rect.height) / pageArea
      if (share >= BACKDROP_SHARE || share < ORNAMENT_SHARE) return false
      return !((node.type === 'shape' || node.type === 'path') && holdsAbove(entry))
    })
    const margins = shown.flatMap((entry) => {
      const { node, rect } = entry
      if ((node.type !== 'shape' && node.type !== 'path') || isPicture(node)) return []
      const share = (rect.width * rect.height) / pageArea
      const held = heldBy(entry)
      if (share >= BACKDROP_SHARE || share < ORNAMENT_SHARE || held.length === 0) return []
      const top = Math.min(...held.map((other) => other.rect.y))
      const bottom = Math.max(...held.map((other) => other.rect.y + other.rect.height))
      if (Math.abs((top - rect.y) - (rect.y + rect.height - bottom)) > rect.height * 0.2) return []
      return [entry]
    })
    const words = shown.filter((entry) => entry.node.type === 'text').map((entry) => entry.rect)
    const block = words.length > 0 ? enclosing(words) : null
    const unitOf = (entry: Shown) => nodes.get(entry.node.id)!.path[0]
    const units = new Map<string, AuditRect[]>()
    for (const entry of shown) units.set(unitOf(entry), [...(units.get(unitOf(entry)) ?? []), entry.rect])
    const besideWords = (entry: Shown) => {
      if (!block || entry.node.type === 'text' || isPicture(entry.node)) return false
      const unit = enclosing(units.get(unitOf(entry))!)
      return (unit.width * unit.height) / pageArea < SIDE_ORNAMENT_SHARE
        && (unit.x >= block.x + block.width || unit.x + unit.width <= block.x)
    }
    const spanOf = ({ rect }: Shown) => [Math.max(0, rect.y), Math.min(slide.height, rect.y + rect.height)] as const
    const spans = [...fills, ...margins]
      .map(spanOf)
      .filter(([top, bottom]) => bottom > top)
      .sort((a, b) => a[0] - b[0])
    if (spans.length === 0) {
      issue('empty-band', null, '这一页什么都没有：放上内容，或者删掉这一页。')
    } else {
      const head = spans[0][0]
      let gap = { top: 0, bottom: 0 }
      let reach = spans[0][1]
      for (const [top, bottom] of spans.slice(1)) {
        if (top - reach > gap.bottom - gap.top) gap = { top: reach, bottom: top }
        reach = Math.max(reach, bottom)
      }
      const foot = slide.height - reach
      const even = (h: number, f: number) => Math.abs(h - f) <= slide.height * 0.1 && Math.max(h, f) <= slide.height * CENTRED_BAND
      const column = [...fills, ...margins].filter((entry) => !besideWords(entry)).map(spanOf).filter(([top, bottom]) => bottom > top)
      const centred = even(head, foot) || (column.length > 0
        && even(Math.min(...column.map(([top]) => top)), slide.height - Math.max(...column.map(([, bottom]) => bottom))))
      if (!centred) {
        if (head > gap.bottom - gap.top) gap = { top: 0, bottom: head }
        if (foot > gap.bottom - gap.top) gap = { top: reach, bottom: slide.height }
      }
      const share = (gap.bottom - gap.top) / slide.height
      if (share > EMPTY_BAND) {
        const top = Math.round(gap.top)
        const bottom = Math.round(gap.bottom)
        const [where, move] = gap.top <= 0
          ? [`页面最上面 ${bottom}px 都是空的`, '把内容往上挪，或者放大']
          : gap.bottom >= slide.height
            ? [`页面 ${top}px 以下都是空的`, '把上面的内容放大、往下排开']
            : [`页面 ${top}–${bottom}px 这一段是空的`, '把下面的内容往上收，或把上面的内容放大']
        issue('empty-band', null, `${where}（占页高 ${Math.round(share * 100)}%），看着像没排完：${move}，或者在这里放一张图、一个图表。`)
      }
    }
  }

  for (const entry of shown) {
    const { node, rect } = entry
    if (node.type !== 'shape' || (node.shape !== 'rect' && node.shape !== 'ellipse')) continue
    if (node.fill.type !== 'solid' || (node.opacity ?? 1) < OPAQUE || (node.filter?.blur ?? 0) > 0) continue
    const area = rect.width * rect.height
    if (area < EMPTY_FRAME_SHARE * pageArea || area >= BACKDROP_SHARE * pageArea || holdsAbove(entry)) continue
    const covered = shown.reduce((sum, other) => (other.z > entry.z && other.node.type !== 'line' ? sum + intersection(rect, other.rect) : sum), 0)
    if (covered >= EMPTY_FRAME_COVERED * area) continue
    issue('empty-frame', node.id, `「${node.name}」这块色块上什么都没有（占页面 ${Math.round((area / pageArea) * 100)}%），像是留给图片的位置空着：用 node/update-style 把它的 fill 换成图片（{ type: 'image', src, fit: 'cover', framing: { focusX: 0.5, focusY: 0.5, zoom: 1 } }，图可以用 search_images 找），或者在上面放内容，或者删掉它再把版面收紧。`)
  }
}
