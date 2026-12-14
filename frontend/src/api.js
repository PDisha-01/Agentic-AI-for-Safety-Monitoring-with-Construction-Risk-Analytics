const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

export const API_BASE =
  configuredBaseUrl ||
  (typeof window !== 'undefined' && ['5173', '5174'].includes(window.location.port)
    ? '/api'
    : 'http://127.0.0.1:8000')

export const MISSING_PROD_API_URL =
  !configuredBaseUrl &&
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname)
