import {
  createTariffRule,
  createTariffVersion,
  deleteTariffRule,
  getActiveTariffVersion,
  listTariffRules,
  listTariffVersions,
  setActiveTariffVersion,
  updateTariffRule,
  type CreateTariffRuleInput,
  type CreateTariffVersionInput
} from '../database/repositories/tariff'

export type { CreateTariffRuleInput, CreateTariffVersionInput }

export function listVersions() {
  return listTariffVersions()
}

export function setActiveVersion(id: string): void {
  setActiveTariffVersion(id)
}

export function createVersion(input: CreateTariffVersionInput): string {
  return createTariffVersion(input)
}

export function listRules(tariffVersionId: string) {
  return listTariffRules(tariffVersionId)
}

export function createRule(input: CreateTariffRuleInput): string {
  return createTariffRule(input)
}

export function updateRule(id: string, input: Partial<CreateTariffRuleInput>): void {
  updateTariffRule(id, input)
}

export function removeRule(id: string): void {
  deleteTariffRule(id)
}

export interface TariffCalculationInput {
  discipline: string
  floorCount?: number
  area: number
  tariffVersionId?: string
  basis?: TariffCalculationBasis
}

export type TariffCalculationBasis = 'both' | 'floors' | 'area'

export interface TariffCalculationResult {
  ok: true
  unitRate: number
  amount: number
  ruleDescription: string
  tariffYear: number
  tariffVersionId: string
}

export interface TariffCalculationError {
  ok: false
  message: string
}

/**
 * طبق Blueprint بخش ۱۸ (Tariff Engine): مبلغ پیشنهادی = متراژ × تعرفه واحد.
 * اگه tariffVersionId صریحاً داده نشه، از نسخه‌ی پیش‌فرض (isActive) استفاده می‌شه؛ ولی
 * کاربر همیشه می‌تونه هر سالی رو صریحاً انتخاب کنه (طبق درخواست: چند سال هم‌زمان توی
 * سیستم بمونن و هرکدوم برای پروژه‌ی خودش استفاده بشه).
 */
export function calculateTariff(
  input: TariffCalculationInput
): TariffCalculationResult | TariffCalculationError {
  const basis = input.basis ?? 'both'
  if (!['both', 'floors', 'area'].includes(basis)) {
    return { ok: false, message: 'مبنای محاسبه‌ی تعرفه معتبر نیست.' }
  }

  const version = input.tariffVersionId
    ? listTariffVersions().find((v) => v.id === input.tariffVersionId)
    : getActiveTariffVersion()

  if (!version) {
    return { ok: false, message: 'هیچ نسخه‌ی تعرفه‌ای در تنظیمات ثبت نشده است.' }
  }

  if (!Number.isFinite(input.area) || input.area <= 0) {
    return { ok: false, message: 'برای محاسبه‌ی مبلغ برآورد، متراژ معتبر پروژه لازم است.' }
  }
  if (basis !== 'area' && (!Number.isSafeInteger(input.floorCount) || (input.floorCount ?? 0) < 1)) {
    return { ok: false, message: 'برای مبنای تعداد سقف یا هر دو معیار، تعداد سقف معتبر پروژه لازم است.' }
  }

  const rules = listTariffRules(version.id).filter((r) => r.discipline === input.discipline)
  const floorCount = input.floorCount

  const matchedRules = rules.filter((rule) => {
    const matchesFloors =
      floorCount !== undefined &&
      floorCount >= rule.minFloors &&
      (rule.maxFloors == null || floorCount <= rule.maxFloors)
    const matchesArea = input.area >= rule.minArea && (rule.maxArea == null || input.area <= rule.maxArea)
    return (basis === 'area' || matchesFloors) && (basis === 'floors' || matchesArea)
  })

  if (matchedRules.length === 0) {
    const criterion = basis === 'floors'
      ? `${floorCount} سقف`
      : basis === 'area'
        ? `${input.area} متر مربع`
        : `${floorCount} سقف و ${input.area} متر مربع`
    return {
      ok: false,
      message: `برای مبنای ${criterion} در تعرفه‌ی سال ${version.year} بازه‌ای تعریف نشده است.`
    }
  }

  if (basis !== 'both' && matchedRules.length > 1) {
    const criterion = basis === 'floors' ? 'تعداد سقف' : 'متراژ'
    return {
      ok: false,
      message: `با مبنای ${criterion} چند بازه‌ی تعرفه برای این پروژه منطبق است. بازه‌های تعرفه را طوری اصلاح کنید که بر اساس این مبنا فقط یک قانون باقی بماند.`
    }
  }

  const matched = matchedRules.sort(
      (left, right) =>
        right.minFloors - left.minFloors ||
        (left.maxFloors ?? Number.POSITIVE_INFINITY) - (right.maxFloors ?? Number.POSITIVE_INFINITY)
    )[0]
  const basisDescription = basis === 'floors'
    ? `مبنای تعداد سقف: ${floorCount}`
    : basis === 'area'
      ? `مبنای متراژ: ${input.area} متر`
      : `${floorCount} سقف، ${input.area} متر`

  return {
    ok: true,
    unitRate: matched.unitRate,
    amount: Math.round(input.area * matched.unitRate),
    ruleDescription: `تعرفه ${version.year} (${basisDescription})؛ مبلغ بر اساس ${input.area} متر × ${matched.unitRate.toLocaleString('en-US')} تومان`,
    tariffYear: version.year,
    tariffVersionId: version.id
  }
}
