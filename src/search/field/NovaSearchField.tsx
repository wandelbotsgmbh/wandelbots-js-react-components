import Box from "@mui/material/Box"
import ClickAwayListener from "@mui/material/ClickAwayListener"
import IconButton from "@mui/material/IconButton"
import InputAdornment from "@mui/material/InputAdornment"
import Paper from "@mui/material/Paper"
import Popper from "@mui/material/Popper"
import type { SxProps, Theme } from "@mui/material/styles"
import TextField from "@mui/material/TextField"
import { CloseFilled } from "@wandelbots/icons/CloseFilled"
import { SearchFilled } from "@wandelbots/icons/SearchFilled"
import {
  type KeyboardEvent,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { type NavigateFunction, openLink } from "../openLink"
import { useLibraryTranslation } from "../useLibraryTranslation"
import {
  addBrowserRecentSearch,
  readBrowserRecentSearches,
} from "./browserStorage"
import { listOptions, type SearchListOption } from "./listOptions"
import {
  KeyHint,
  SearchResultList,
  searchOptionId,
  useModifierKey,
} from "./SearchResultList"
import { DEFAULT_SEARCH_GROUPS } from "./searchGroups"
import { type NovaSearchOptions, useNovaSearch } from "./useNovaSearch"
import { useSearchShortcut } from "./useSearchShortcut"

/** What an app does with the field, such as a search button of a narrow sidebar */
export interface NovaSearchFieldHandle {
  /** Puts the focus into the field and opens the list, also when the field has the focus */
  focusAndOpen(): void
}

/** The props of `NovaSearchField`: what the search finds, and how the field shows it */
export interface NovaSearchFieldProps extends NovaSearchOptions {
  /**
   * Opens a link of the current app with the navigation of the app, such as
   * `router.push` of Next.js. Without it, and for a link of another app, the
   * page loads the link in the same tab; a link with `openInNewTab`
   * (Documentation) opens in a new tab.
   */
  readonly onNavigate?: NavigateFunction
  /**
   * Whether the list is open, for an app whose own items load only while it
   * is open: the app keeps the state with `onOpenChange`. Without it, the
   * field keeps it.
   */
  readonly open?: boolean
  /** The list opens or closes, for an app that keeps `open` */
  readonly onOpenChange?: (open: boolean) => void
  /** Default: "Search" in the language of the library's `i18n` */
  readonly placeholder?: string
  /** Where the list opens: below the field (default), or to its right for a field in a sidebar */
  readonly placement?: "bottom-start" | "bottom" | "right-start"
  /** The width of the list in pixels. Default: the width of the field, at least 400. */
  readonly listWidth?: number
  /**
   * Ctrl+K (Cmd+K on macOS) and / lead to the field from every page.
   * Default: on. Off for an app that calls `useSearchShortcut` itself, such
   * as a sidebar that has to open first.
   */
  readonly shortcut?: boolean
  /** What an app does with the field (`NovaSearchFieldHandle`) */
  readonly ref?: Ref<NovaSearchFieldHandle>
  /** The styles of the field */
  readonly sx?: SxProps<Theme>
}

/** The smallest width of the list below a narrow field */
const MIN_LIST_WIDTH = 400

/**
 * The search field with its result list below it. The field is a combobox:
 * the focus stays in it, the arrow keys move the selection in the list, and
 * Enter or a click opens the selected result. Esc clears the field, and a
 * second Esc closes the list, as a click outside the field and the list does.
 * While the field is empty, the list shows the recent searches and the app's
 * items without a query. The search indexes load only when the list opens.
 * The texts are in the language of the library's `i18n`.
 */
export function NovaSearchField({
  onNavigate,
  open,
  onOpenChange,
  placeholder,
  placement = "bottom-start",
  listWidth,
  shortcut = true,
  ref,
  sx,
  ...searchOptions
}: NovaSearchFieldProps) {
  const { apps, currentApp, groups = DEFAULT_SEARCH_GROUPS } = searchOptions
  // The library's own i18n. Not with externalizeComponent: its provider
  // would also give the library's i18n to the parts of the app in the list
  // (the icons of its items and groups), which would then show its keys.
  const { t } = useLibraryTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [ownIsOpen, setOwnIsOpen] = useState(false)
  const isOpen = open ?? ownIsOpen
  const [query, setQuery] = useState("")
  const [selectedKey, setSelectedKey] = useState<string>()
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(
    new Set(),
  )
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const listboxId = useId()
  const modifier = useModifierKey(t("Search.Footer.Ctrl.lb"))

  const search = useNovaSearch({ ...searchOptions, isOpen, query })
  const options = listOptions({
    query,
    groups: search.groups,
    recentSearches,
    expandedGroups,
  })
  // The first row, until the user selects another one
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.key === selectedKey),
  )
  const selected = options[selectedIndex]
  const selectedId =
    isOpen && selected ? searchOptionId(listboxId, selectedIndex) : undefined

  // The arrow keys can select a row that the list has to scroll to.
  useEffect(() => {
    if (!selectedId) return
    document.getElementById(selectedId)?.scrollIntoView?.({ block: "nearest" })
  }, [selectedId])

  const setIsOpen = useCallback(
    (next: boolean) => {
      if (open === undefined) setOwnIsOpen(next)
      onOpenChange?.(next)
    },
    [open, onOpenChange],
  )

  const openList = useCallback(() => {
    setRecentSearches(readBrowserRecentSearches())
    setIsOpen(true)
  }, [setIsOpen])

  // The list opens only while the field has the focus: it closes when the
  // field loses the focus, so a list without the focus would stay open. A
  // focus trap, such as the one of a dialog, can keep the focus elsewhere.
  // After Esc the field keeps the focus: a focus event would not open the
  // list again.
  const focusAndOpen = useCallback(() => {
    const input = inputRef.current
    input?.focus()
    if (input && document.activeElement === input) openList()
  }, [openList])
  useImperativeHandle(ref, () => ({ focusAndOpen }), [focusAndOpen])
  useSearchShortcut(focusAndOpen, shortcut)

  function changeQuery(text: string) {
    setQuery(text)
    setSelectedKey(undefined)
    setExpandedGroups(new Set())
  }

  function choose(option: SearchListOption) {
    if (option.kind === "recent") {
      changeQuery(option.query)
      return
    }
    if (option.kind === "showAll") {
      setExpandedGroups((groups) => new Set(groups).add(option.groupId))
      setSelectedKey(option.firstHiddenKey)
      return
    }
    const { item } = option.result
    setRecentSearches(addBrowserRecentSearch(query))
    setQuery("")
    setSelectedKey(undefined)
    setExpandedGroups(new Set())
    setIsOpen(false)
    inputRef.current?.blur()
    // In the click or the key press, so that the browser lets it open a tab
    item.ui?.onOpen?.()
    openLink(item, {
      currentApp: apps.find(({ key }) => key === currentApp),
      onNavigate,
    })
  }

  function onKeyDown(event: KeyboardEvent) {
    // The keys that an input method uses while it composes a word
    if (event.nativeEvent.isComposing) return
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      // Not to the start or the end of the text
      event.preventDefault()
      if (!isOpen) {
        openList()
        return
      }
      if (options.length === 0) return
      const step = event.key === "ArrowDown" ? 1 : -1
      const next = (selectedIndex + step + options.length) % options.length
      setSelectedKey(options[next]?.key)
    } else if (event.key === "Enter") {
      if (!isOpen || !selected) return
      event.preventDefault()
      choose(selected)
    } else if (event.key === "Escape") {
      if (query !== "") {
        changeQuery("")
      } else if (isOpen) {
        setIsOpen(false)
      }
    }
  }

  return (
    // A pointer press outside the field and the list closes the list: a
    // second protection, besides the end of the focus
    <ClickAwayListener
      mouseEvent="onPointerDown"
      touchEvent={false}
      onClickAway={() => {
        if (isOpen) setIsOpen(false)
      }}
    >
      <Box sx={{ display: "contents" }}>
        <TextField
          ref={setAnchor}
          inputRef={inputRef}
          size="small"
          placeholder={placeholder ?? t("Search.Field.lb")}
          value={query}
          onChange={(event) => {
            changeQuery(event.target.value)
            // The field has the focus while the user types, also after Esc
            if (!isOpen) openList()
          }}
          onFocus={openList}
          // Also a click on an icon of the field: the focus goes into it
          onClick={focusAndOpen}
          // A click into the list keeps the focus in the field.
          onBlur={() => setIsOpen(false)}
          onKeyDown={onKeyDown}
          fullWidth
          slotProps={{
            htmlInput: {
              role: "combobox",
              "aria-label": placeholder ?? t("Search.Field.lb"),
              "aria-expanded": isOpen,
              "aria-controls": isOpen ? listboxId : undefined,
              "aria-autocomplete": "list",
              "aria-activedescendant": selectedId,
              autoComplete: "off",
            },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchFilled size={20} aria-hidden />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  {query ? (
                    <IconButton
                      size="small"
                      aria-label={t("Search.Clear.bt")}
                      // The field keeps the focus, and the list stays open.
                      onMouseDown={(event) => event.preventDefault()}
                      // Also from the keyboard: the focus goes into the field
                      onClick={() => {
                        changeQuery("")
                        focusAndOpen()
                      }}
                      sx={{ mr: -0.5 }}
                    >
                      <CloseFilled size={18} aria-hidden />
                    </IconButton>
                  ) : (
                    <Box aria-hidden sx={{ display: "flex" }}>
                      <KeyHint keys={[modifier, "K"]} />
                    </Box>
                  )}
                </InputAdornment>
              ),
              sx: { fontSize: 14 },
            },
          }}
          sx={sx}
        />
        <Popper
          // A listbox, not a tooltip (the role that Popper gives by default)
          role="presentation"
          open={isOpen && anchor !== null}
          anchorEl={anchor}
          placement={placement}
          modifiers={[
            {
              name: "offset",
              options: {
                offset: placement === "right-start" ? [0, 16] : [0, 4],
              },
            },
          ]}
          sx={(theme) => ({
            zIndex: theme.zIndex.modal,
            width:
              listWidth ?? Math.max(anchor?.offsetWidth ?? 0, MIN_LIST_WIDTH),
          })}
        >
          {/* A click anywhere in the list keeps the focus in the field. */}
          <Paper
            elevation={8}
            onMouseDown={(event) => event.preventDefault()}
            sx={{
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              maxHeight: "calc(100vh - 120px)",
            }}
          >
            <SearchResultList
              listboxId={listboxId}
              query={query}
              groups={search.groups}
              options={options}
              selectedKey={selected?.key}
              isLoading={search.isLoading}
              currentApp={currentApp}
              groupDefinitions={groups}
              onChoose={choose}
              onPoint={setSelectedKey}
            />
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  )
}
