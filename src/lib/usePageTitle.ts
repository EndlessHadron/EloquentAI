import { useEffect } from 'react'

/**
 * Sets the tab title when a page mounts. Paths that match no page keep the working title
 * from index.html, as on the reference.
 */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}
