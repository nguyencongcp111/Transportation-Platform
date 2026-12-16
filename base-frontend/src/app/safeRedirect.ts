/** Only same-origin paths ("/x"), never "//host", "/\host" or absolute URLs (open redirect). */
export function safeRedirect(target: string | null, fallback: string): string {
  if (!target || !target.startsWith('/')) return fallback
  if (target.startsWith('//') || target.startsWith('/\\')) return fallback
  return target
}
