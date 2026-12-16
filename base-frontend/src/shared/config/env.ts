export type AppEnv = {
  apiBaseUrl: string
}

export function readEnv(source: Record<string, string | boolean | undefined>): AppEnv {
  const raw = source.VITE_API_BASE_URL
  const value = typeof raw === 'string' ? raw.trim() : ''

  if (!value) {
    throw new Error('Thiếu biến môi trường VITE_API_BASE_URL (xem .env.example)')
  }

  return {
    apiBaseUrl: value.replace(/\/+$/, ''),
  }
}

export const env: AppEnv = readEnv(import.meta.env)
