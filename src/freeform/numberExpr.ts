// Safe, zero-eval arithmetic expression evaluator for inspector number inputs.
// Supports +, -, *, /, parentheses, and leading-operator relative deltas
// (+24, -16, *2, /2) against the field's current numeric value.

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '(' | ')' }

function tokenize(source: string): Token[] | null {
  const tokens: Token[] = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '(' || ch === ')') {
      tokens.push({ kind: 'op', value: ch })
      i += 1
      continue
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let end = i + 1
      let dots = ch === '.' ? 1 : 0
      while (end < source.length) {
        const next = source[end]
        if (next >= '0' && next <= '9') {
          end += 1
        } else if (next === '.' && dots === 0) {
          dots = 1
          end += 1
        } else {
          break
        }
      }
      const raw = source.slice(i, end)
      if (raw === '.') return null
      const value = Number(raw)
      if (!Number.isFinite(value)) return null
      tokens.push({ kind: 'num', value })
      i = end
      continue
    }
    return null
  }
  return tokens
}

function parseTokens(tokens: readonly Token[]): number | null {
  let cursor = 0

  function peek(): Token | undefined {
    return tokens[cursor]
  }

  function parseExpression(): number | null {
    let left = parseTerm()
    if (left === null) return null
    while (true) {
      const next = peek()
      if (next?.kind !== 'op' || (next.value !== '+' && next.value !== '-')) break
      cursor += 1
      const right = parseTerm()
      if (right === null) return null
      left = next.value === '+' ? left + right : left - right
    }
    return Number.isFinite(left) ? left : null
  }

  function parseTerm(): number | null {
    let left = parseUnary()
    if (left === null) return null
    while (true) {
      const next = peek()
      if (next?.kind !== 'op' || (next.value !== '*' && next.value !== '/')) break
      cursor += 1
      const right = parseUnary()
      if (right === null) return null
      if (next.value === '/' && right === 0) return null
      left = next.value === '*' ? left * right : left / right
    }
    return Number.isFinite(left) ? left : null
  }

  function parseUnary(): number | null {
    const next = peek()
    if (next?.kind === 'op' && (next.value === '+' || next.value === '-')) {
      cursor += 1
      const inner = parseUnary()
      if (inner === null) return null
      return next.value === '-' ? -inner : inner
    }
    return parsePrimary()
  }

  function parsePrimary(): number | null {
    const next = peek()
    if (!next) return null
    if (next.kind === 'num') {
      cursor += 1
      return next.value
    }
    if (next.kind === 'op' && next.value === '(') {
      cursor += 1
      const inner = parseExpression()
      const closing = peek()
      if (inner === null || closing?.kind !== 'op' || closing.value !== ')') return null
      cursor += 1
      return inner
    }
    return null
  }

  const result = parseExpression()
  if (result === null || cursor !== tokens.length || !Number.isFinite(result)) return null
  return result
}

/**
 * Evaluate a numeric or arithmetic string for an inspector field.
 * Relative shorthands like `+24`, `*2`, `/2` apply to `currentValue`;
 * plain signed numbers like `-12` remain literal negative numbers.
 */
export function evaluateNumberExpression(input: string, currentValue: number): number | null {
  const trimmed = input.trim()
  if (trimmed.length === 0 || trimmed.length > 64) return null

  const normalized = trimmed.replace(/×/g, '*').replace(/÷/g, '/')
  // Leading '+', '*', '/' always means relative to current value (e.g. "+24", "*2", "/2").
  // Leading '-' is relative only if followed by space (e.g. "- 16") or if the user wrote "--16";
  // plain "-16" stays a literal negative number so negative offsets/rotations still work naturally.
  const first = normalized[0]
  const expr = (first === '+' || first === '*' || first === '/') && Number.isFinite(currentValue)
    ? `(${currentValue})${normalized}`
    : normalized

  const tokens = tokenize(expr)
  if (!tokens || tokens.length === 0) return null
  const result = parseTokens(tokens)
  if (result === null) return null
  return Number(result.toFixed(4))
}

/** Step a value by `delta` and clamp within optional `[min, max]`. */
export function stepNumberValue(
  current: number,
  delta: number,
  min?: number,
  max?: number,
): number {
  let next = Number((current + delta).toFixed(4))
  if (min !== undefined) next = Math.max(min, next)
  if (max !== undefined) next = Math.min(max, next)
  return next
}
