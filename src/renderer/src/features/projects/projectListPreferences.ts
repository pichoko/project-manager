// Project-list view and column preferences are local to the renderer, not project data.
export type ProjectView = 'table' | 'board' | 'calendar'
export type ProjectOrder = 'default' | 'oldest' | 'newest'
export type OptionalProjectColumn = 'ownerName' | 'projectName' | 'city' | 'initialArea' | 'status' | 'description'
export type RowDensity = 'comfortable' | 'compact'
export type UndoableField = 'statusId' | 'stageId'

export interface UndoableChange {
  projectId: string
  projectLabel: string
  field: UndoableField
  previousId: string
}

export const PROJECT_LIST_PREFERENCE_KEYS = {
  search: 'manageOS.projects.search',
  status: 'manageOS.projects.status',
  attention: 'manageOS.projects.attention',
  view: 'manageOS.projects.view',
  order: 'manageOS.projects.order',
  columns: 'manageOS.projects.columns',
  rowDensity: 'manageOS.projects.row-density',
  groupBy: 'manageOS.projects.groupBy'
} as const

export const OPTIONAL_PROJECT_COLUMNS: Array<{ id: OptionalProjectColumn; label: string }> = [
  { id: 'ownerName', label: 'مالک' },
  { id: 'projectName', label: 'کسر سهمیه‌کننده' },
  { id: 'city', label: 'شهر' },
  { id: 'initialArea', label: 'متراژ' },
  { id: 'status', label: 'وضعیت' },
  { id: 'description', label: 'توضیحات' }
]

const DEFAULT_PROJECT_COLUMNS: OptionalProjectColumn[] = OPTIONAL_PROJECT_COLUMNS.map((column) => column.id)

export const COMPACT_PROJECT_COLUMNS: OptionalProjectColumn[] = ['ownerName', 'projectName', 'initialArea']

export function getSavedProjectColumns(): OptionalProjectColumn[] {
  try {
    const stored = JSON.parse(localStorage.getItem(PROJECT_LIST_PREFERENCE_KEYS.columns) ?? 'null') as unknown
    if (!Array.isArray(stored)) {
      localStorage.setItem('manageOS.projects.columns-version', '3')
      return DEFAULT_PROJECT_COLUMNS
    }

    const columns = [...new Set(stored.filter((id): id is OptionalProjectColumn =>
      OPTIONAL_PROJECT_COLUMNS.some((column) => column.id === id)
    ))]
    // Version 3 added the description column without discarding the user's existing choices.
    if (localStorage.getItem('manageOS.projects.columns-version') !== '3') {
      if (!columns.includes('description')) columns.push('description')
      localStorage.setItem('manageOS.projects.columns-version', '3')
    }
    return columns
  } catch {
    return DEFAULT_PROJECT_COLUMNS
  }
}

export function getSavedProjectView(): ProjectView {
  const value = localStorage.getItem(PROJECT_LIST_PREFERENCE_KEYS.view)
  return value === 'board' || value === 'calendar' ? value : 'table'
}

export function getSavedProjectOrder(): ProjectOrder {
  const value = localStorage.getItem(PROJECT_LIST_PREFERENCE_KEYS.order)
  return value === 'oldest' || value === 'newest' ? value : 'default'
}

export function getSavedRowDensity(): RowDensity {
  return localStorage.getItem(PROJECT_LIST_PREFERENCE_KEYS.rowDensity) === 'compact'
    ? 'compact'
    : 'comfortable'
}

export function getSavedProjectGroupBy(): 'status' | 'stage' {
  return localStorage.getItem(PROJECT_LIST_PREFERENCE_KEYS.groupBy) === 'stage' ? 'stage' : 'status'
}
