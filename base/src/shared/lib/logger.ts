type LogFn = (message: string, ...data: unknown[]) => void

export type Logger = {
  debug: LogFn
  info: LogFn
  warn: LogFn
  error: LogFn
}

const noop: LogFn = () => {}

/** Thin console wrapper: debug/info are silenced in production, warn/error always log. */
export function createLogger(isProduction: boolean): Logger {
  return {
    debug: isProduction ? noop : (message, ...data) => console.debug(message, ...data),
    info: isProduction ? noop : (message, ...data) => console.info(message, ...data),
    warn: (message, ...data) => console.warn(message, ...data),
    error: (message, ...data) => console.error(message, ...data),
  }
}

export const logger = createLogger(import.meta.env.PROD)
