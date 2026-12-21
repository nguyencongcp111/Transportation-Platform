// The access token lives only in memory: never in localStorage or sessionStorage,
// so a script injected into the page cannot read a long-lived credential from storage.
let accessToken: string | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}
