/**
 * Only paths of this site ("/x"), never another site (open redirect). The browser's own URL parser decides, because it
 * also reads "//host", "/\host" and "/<tab>/host" as another host.
 */
export function safeRedirect(target: string | null, fallback: string): string {
  if (!target?.startsWith('/')) return fallback
  try {
    const { origin } = window.location
    // The path itself is returned, not the parsed one: parsing "/.//host" gives "//host".
    return new URL(target, origin).origin === origin ? target : fallback
  } catch {
    return fallback
  }
}
