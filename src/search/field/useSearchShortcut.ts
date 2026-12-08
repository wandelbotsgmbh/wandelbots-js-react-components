import { useEffect } from "react"

/** The modifier of the shortcut: Cmd on macOS, else Ctrl */
export function isMacOS(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.userAgent)
  )
}

/**
 * Ctrl+K (Cmd+K on macOS) and / lead to the search from every page that
 * mounts this. / only where it types nothing: in a field it is a slash. On
 * macOS, Ctrl+K stays with the text fields, where it deletes to the end of
 * the line. Moved from NovaDeck.
 */
export function useSearchShortcut(openSearch: () => void, isEnabled = true) {
  useEffect(() => {
    if (!isEnabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return
      const isModifierK =
        (isMacOS() ? event.metaKey : event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      // Shift is allowed: on a German keyboard, / is Shift+7.
      const isSlash =
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !typesText(event.target)
      if (!isModifierK && !isSlash) return
      // Ctrl+K is also the search of some browsers.
      event.preventDefault()
      openSearch()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [openSearch, isEnabled])
}

function typesText(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement)
  )
}
