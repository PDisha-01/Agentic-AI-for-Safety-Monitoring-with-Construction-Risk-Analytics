export const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' && ['5173', '5174'].includes(window.location.port)
    ? '/api'
    : 'http://127.0.0.1:8000')
