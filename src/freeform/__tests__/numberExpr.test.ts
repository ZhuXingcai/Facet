import { describe, expect, it } from 'vitest'

import { evaluateNumberExpression, stepNumberValue } from '../numberExpr'
import { deepSelectLeafTarget } from '../sceneSelection'
import type { FreeformSceneNode } from '../types'

describe('evaluateNumberExpression', () => {
  it('evaluates standard arithmetic expressions with precedence and parentheses', () => {
    expect(evaluateNumberExpression('1080/2', 100)).toBe(540)
    expect(evaluateNumberExpression('100 + 24 * 2', 0)).toBe(148)
    expect(evaluateNumberExpression('(1080 - 120) / 2', 0)).toBe(480)
    expect(evaluateNumberExpression('12.5 × 2', 0)).toBe(25)
    expect(evaluateNumberExpression('90 ÷ 3', 0)).toBe(30)
  })

  it('supports relative leading operators while keeping plain negatives literal', () => {
    expect(evaluateNumberExpression('+24', 100)).toBe(124)
    expect(evaluateNumberExpression('- 16', 100)).toBe(84)
    expect(evaluateNumberExpression('*1.5', 200)).toBe(300)
    expect(evaluateNumberExpression('/2', 1080)).toBe(540)
    expect(evaluateNumberExpression('-45', 100)).toBe(-45)
  })

  it('rejects division by zero, invalid syntax, and unsafe characters', () => {
    expect(evaluateNumberExpression('10 / 0', 10)).toBeNull()
    expect(evaluateNumberExpression('', 10)).toBeNull()
    expect(evaluateNumberExpression('alert(1)', 10)).toBeNull()
    expect(evaluateNumberExpression('(10 + 2', 10)).toBeNull()
  })

  it('steps and clamps numbers accurately', () => {
    expect(stepNumberValue(100, 10, 0, 500)).toBe(110)
    expect(stepNumberValue(5, -10, 0, 500)).toBe(0)
    expect(stepNumberValue(495, 10, 0, 500)).toBe(500)
  })
})

describe('deepSelectLeafTarget (Cmd/Ctrl+click deep select)', () => {
  const leaf: FreeformSceneNode = {
    id: 'leaf-1',
    name: 'Title',
    type: 'text',
    locked: false,
    hidden: false,
    x: 0,
    y: 0,
    width: 200,
    height: 60,
    rotation: 0,
    scale: 1,
    text: 'Hi',
    fontSize: 24,
    fontFamily: 'PingFang SC',
    textFill: { type: 'solid', color: '#111111' },
    align: 'left',
    fontWeight: 'normal',
  }
  const tree: FreeformSceneNode[] = [
    {
      id: 'outer',
      name: 'Outer',
      type: 'group',
      locked: false,
      hidden: false,
      x: 10,
      y: 20,
      rotation: 0,
      scale: 1,
      children: [
        {
          id: 'inner',
          name: 'Inner',
          type: 'group',
          locked: false,
          hidden: false,
          x: 0,
          y: 0,
          rotation: 0,
          scale: 1,
          children: [leaf],
        },
      ],
    },
  ]

  it('resolves a nested leaf into its immediate parent group scope and single leaf selection', () => {
    expect(deepSelectLeafTarget(tree, ['outer', 'inner', 'leaf-1'])).toEqual({
      activeGroupPath: ['outer', 'inner'],
      selectionId: 'leaf-1',
    })
  })

  it('returns null for missing or hidden targets', () => {
    expect(deepSelectLeafTarget(tree, ['outer', 'missing'])).toBeNull()
    expect(deepSelectLeafTarget(tree, [])).toBeNull()
  })
})
