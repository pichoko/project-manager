/// <reference types="vite/client" />

import type { ProjectManagerApi } from './types/api'

export * from './types/domain'
export * from './types/api'

declare global {
  interface Window {
    api: ProjectManagerApi
  }
}
