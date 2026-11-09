class CalculatorParser {
  private position = 0

  constructor(private readonly expression: string) {}

  parse(): number {
    const value = this.parseExpression()
    this.skipSpaces()
    if (this.position !== this.expression.length) throw new Error('عبارت نامعتبر است.')
    if (!Number.isFinite(value)) throw new Error('نتیجه‌ی محاسبه معتبر نیست.')
    return value
  }

  private parseExpression(): number {
    let value = this.parseTerm()
    while (true) {
      this.skipSpaces()
      const operator = this.expression[this.position]
      if (operator !== '+' && operator !== '-') return value
      this.position += 1
      const right = this.parseTerm()
      value = operator === '+' ? value + right : value - right
    }
  }

  private parseTerm(): number {
    let value = this.parseUnary()
    while (true) {
      this.skipSpaces()
      const operator = this.expression[this.position]
      if (operator !== '*' && operator !== '/' && operator !== '×' && operator !== '÷') {
        return value
      }
      this.position += 1
      const right = this.parseUnary()
      if ((operator === '/' || operator === '÷') && right === 0) {
        throw new Error('تقسیم بر صفر امکان‌پذیر نیست.')
      }
      value =
        operator === '*' || operator === '×'
          ? value * right
          : value / right
    }
  }

  private parseUnary(): number {
    this.skipSpaces()
    const sign = this.expression[this.position]
    if (sign === '+' || sign === '-') {
      this.position += 1
      const value = this.parseUnary()
      return sign === '-' ? -value : value
    }

    let value = this.parsePrimary()
    while (true) {
      this.skipSpaces()
      if (this.expression[this.position] !== '%') return value
      this.position += 1
      value /= 100
    }
  }

  private parsePrimary(): number {
    this.skipSpaces()
    if (this.expression[this.position] === '(') {
      this.position += 1
      const value = this.parseExpression()
      this.skipSpaces()
      if (this.expression[this.position] !== ')') throw new Error('پرانتزها کامل نیستند.')
      this.position += 1
      return value
    }

    const remaining = this.expression.slice(this.position)
    const match = remaining.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)
    if (!match) throw new Error('عدد یا عملگر نامعتبر است.')
    this.position += match[0].length
    return Number(match[0])
  }

  private skipSpaces(): void {
    while (/\s/.test(this.expression[this.position] ?? '')) this.position += 1
  }
}

const persianDigits = '۰۱۲۳۴۵۶۷۸۹'
const arabicDigits = '٠١٢٣٤٥٦٧٨٩'

export function normalizeCalculatorExpression(expression: string): string {
  return expression
    .replace(/[۰-۹]/g, (digit) => String(persianDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
    .replace(/[٫،]/g, '.')
    .replace(/,/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[＋]/g, '+')
    .replace(/[٪]/g, '%')
}

export function evaluateCalculatorExpression(expression: string): number {
  const normalized = normalizeCalculatorExpression(expression).trim()
  if (!normalized) throw new Error('ابتدا یک عبارت وارد کنید.')
  return new CalculatorParser(normalized).parse()
}

export function formatCalculatorNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error('نتیجه‌ی محاسبه معتبر نیست.')
  const rounded = Number(value.toPrecision(12))
  return Object.is(rounded, -0)
    ? '0'
    : rounded.toLocaleString('en-US', { useGrouping: true, maximumSignificantDigits: 12 })
}

export function formatCalculatorExpression(expression: string): string {
  return expression.replace(/(?:\d+\.?\d*|\.\d+)/g, (number) => {
    const [integer, fraction] = number.split('.')
    const groupedInteger = (integer || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return fraction === undefined ? groupedInteger : `${groupedInteger}.${fraction}`
  })
}
