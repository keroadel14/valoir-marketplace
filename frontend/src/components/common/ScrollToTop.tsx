import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Opens every new page at the top.
 *
 * The router keeps the window where it was, so tapping a product near the bottom of a long list (most noticeable on
 * phones) used to open the product page scrolled down to its footer. On every new page this jumps straight to the top
 * before the page is painted.
 *
 * - Back/forward (POP) is left alone so the browser can return you to where you were in the list.
 * - Links with a #section keep scrolling to that section.
 * - Only the path counts: changing filters or the search (?q=…) on the same page does not move you.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()

  // Read the navigation type without making it a trigger: only a new path (or #section) should move the page.
  const typeRef = useRef(navigationType)
  typeRef.current = navigationType

  useLayoutEffect(() => {
    if (typeRef.current === 'POP' || hash) return
    // 'instant' overrides the smooth scrolling set on <html>, so the page does not visibly slide up.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])

  return null
}