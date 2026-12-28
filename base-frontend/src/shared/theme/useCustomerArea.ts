import { useLayoutEffect } from 'react'
import './customerArea.css'

/** Turns the customer area's look on for the whole document while the calling layout is on screen. */
export function useCustomerArea(): void {
  useLayoutEffect(() => {
    document.documentElement.dataset.area = 'customer'
    return () => {
      delete document.documentElement.dataset.area
    }
  }, [])
}
