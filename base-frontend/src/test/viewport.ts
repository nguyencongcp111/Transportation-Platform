const PHONE = '(max-width: 47.9375em)'

/** From here to the end of the test the window is a phone. The setup file makes it wide again. */
export function asPhone(): void {
  setViewport(true)
}

export function setViewport(phone: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: phone && query === PHONE,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
}
