export type AppEnv = {
  apiBaseUrl: string
  /** Mock sign-in for development and testing only; off unless explicitly "true". */
  enableMockAuth: boolean
}

export function readEnv(source: Record<string, string | boolean | undefined>): AppEnv {
  const raw = source.VITE_API_BASE_URL
  const value = typeof raw === 'string' ? raw.trim() : ''

  if (!value) {
    throw new Error('Thiếu biến môi trường VITE_API_BASE_URL (xem .env.example)')
  }

  return {
    apiBaseUrl: value.replace(/\/+$/, ''),
    enableMockAuth: source.VITE_ENABLE_MOCK_AUTH === 'true',
  }
}

export const env: AppEnv = readEnv(import.meta.env)
