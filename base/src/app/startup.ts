import { readEnv } from '@/shared/config/env'

/** Validates configuration before the app renders; returns a readable message or null. */
export function getStartupError(
  source: Record<string, string | boolean | undefined>,
): string | null {
  try {
    readEnv(source)
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}
