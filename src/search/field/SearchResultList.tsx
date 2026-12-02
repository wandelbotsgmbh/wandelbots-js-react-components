import Box from "@mui/material/Box"
import LinearProgress from "@mui/material/LinearProgress"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { type ReactNode, useEffect, useState } from "react"
import { RECENT_SEARCH_ICON } from "../icons"
import type { SearchGroup } from "../results/searchTypes"
import { useLibraryTranslation } from "../useLibraryTranslation"
import type { SearchListOption } from "./listOptions"
import {
  ICON_TILE_SIZE,
  SearchOptionBox,
  SearchResultRow,
} from "./SearchResultRow"
import {
  groupDefinition,
  groupLabel,
  rowIcon,
  rowIconTone,
} from "./searchGroups"
import type { NovaSearchItem, SearchGroupDefinition } from "./searchItemTypes"
import { isMacOS } from "./useSearchShortcut"

/** The id of the element of an option, for `aria-activedescendant` */
export function searchOptionId(listboxId: string, index: number): string {
  return `${listboxId}-option-${index}`
}

/**
 * What the list of the search shows: the results in groups; while the field
 * is empty, the recent searches and below them the app's items without a
 * query; what the search finds when it found nothing; and the keys that
 * work. It takes no focus: the field keeps it and moves the selection.
 */
export function SearchResultList({
  listboxId,
  query,
  groups,
  options,
  selectedKey,
  isLoading,
  currentApp,
  groupDefinitions,
  onChoose,
  onPoint,
}: {
  listboxId: string
  query: string
  groups: readonly SearchGroup<NovaSearchItem>[]
  options: readonly SearchListOption[]
  selectedKey: string | undefined
  /** While a search index, the things or the app's own items still load: the others show already */
  isLoading: boolean
  /** The key of the current app: its rows show no app name */
  currentApp?: string
  groupDefinitions: readonly SearchGroupDefinition[]
  onChoose: (option: SearchListOption) => void
  onPoint: (key: string) => void
}) {
  // The library's own i18n, as in NovaSearchField
  const { t, i18n } = useLibraryTranslation()
  const language = i18n.language
  const hasQuery = query.trim() !== ""
  const rowProps = (option: SearchListOption, index: number) => ({
    id: searchOptionId(listboxId, index),
    isSelected: option.key === selectedKey,
    onChoose: () => onChoose(option),
    onPoint: () => onPoint(option.key),
  })
  const indexed = options.map((option, index) => ({ option, index }))
  const hasRecent = options.some((option) => option.kind === "recent")

  return (
    <Stack sx={{ position: "relative", minHeight: 0 }}>
      {isLoading && hasQuery && (
        <LinearProgress
          sx={{ position: "absolute", top: 0, left: 0, right: 0, height: 2 }}
        />
      )}
      <Box sx={{ overflow: "auto", p: "8px", minHeight: 0 }}>
        <Box role="listbox" id={listboxId} aria-label={t("Search.Field.lb")}>
          {hasRecent && (
            <OptionGroup label={t("Search.Group.Recent.lb")}>
              {indexed.map(
                ({ option, index }) =>
                  option.kind === "recent" && (
                    <SearchResultRow
                      key={option.key}
                      {...rowProps(option, index)}
                      item={{
                        title: option.query,
                        path: [t("Search.Recent.lb")],
                      }}
                      icon={RECENT_SEARCH_ICON}
                      iconTone="neutral"
                    />
                  ),
              )}
            </OptionGroup>
          )}
          {groups.map(({ id, results }) => {
            const definition = groupDefinition(groupDefinitions, id)
            return (
              <OptionGroup
                key={id}
                label={groupLabel(definition, id, language)}
                // While the field is empty, the group is no result of a search.
                count={hasQuery ? results.length : undefined}
              >
                {indexed.map(({ option, index }) => {
                  if (option.kind === "recent" || option.groupId !== id) {
                    return null
                  }
                  if (option.kind === "showAll") {
                    return (
                      <SearchOptionBox
                        key={option.key}
                        {...rowProps(option, index)}
                        isDense
                      >
                        {/* As wide as an icon, so that it starts with the titles */}
                        <Box sx={{ width: ICON_TILE_SIZE, flexShrink: 0 }} />
                        <Typography
                          sx={{ fontSize: 14, color: "primary.main" }}
                        >
                          {t("Search.ShowAll.bt", { count: option.count })}
                        </Typography>
                      </SearchOptionBox>
                    )
                  }
                  const { item, match } = option.result
                  return (
                    <SearchResultRow
                      key={option.key}
                      {...rowProps(option, index)}
                      item={item}
                      icon={rowIcon(item, definition)}
                      iconTone={rowIconTone(item, definition)}
                      titleRanges={match.titleRanges}
                      matchedTerm={match.matchedTerm}
                      appName={
                        item.appKey !== currentApp ? item.appName : undefined
                      }
                    />
                  )
                })}
              </OptionGroup>
            )
          })}
        </Box>
        {hasQuery && groups.length === 0 && (
          <Message
            title={
              isLoading
                ? t("Search.Loading.lb")
                : t("Search.NoResults.lb", {
                    query: query.trim(),
                    // The text of the user as typed: React escapes it
                    interpolation: { escapeValue: false },
                  })
            }
            hint={isLoading ? undefined : t("Search.Hint.lb")}
          />
        )}
        {!hasQuery && options.length === 0 && (
          <Message hint={t("Search.Hint.lb")} />
        )}
      </Box>
      <KeyHints hasQuery={hasQuery} />
    </Stack>
  )
}

function OptionGroup({
  label,
  count,
  children,
}: {
  label: string
  count?: number
  children: ReactNode
}) {
  return (
    <Box role="group" aria-label={label} sx={{ "& + &": { mt: "8px" } }}>
      {/* The group has its name already; the count is for the eye. */}
      <Typography
        aria-hidden
        sx={{
          display: "block",
          px: "12px",
          py: "6px",
          color: "text.secondary",
          fontWeight: 600,
          fontSize: 10,
          lineHeight: "160%",
          letterSpacing: "0.15px",
          textTransform: "uppercase",
        }}
      >
        {label}
        {count !== undefined && (
          <Box component="span" sx={{ ml: "8px", color: "text.disabled" }}>
            {count}
          </Box>
        )}
      </Typography>
      {children}
    </Box>
  )
}

/**
 * Nothing found, or nothing searched yet: what the search finds. A title
 * ("Searching …", "No results …") is a status that a screen reader announces.
 */
function Message({ title, hint }: { title?: string; hint?: string }) {
  return (
    <Stack
      role={title ? "status" : undefined}
      sx={{ gap: "4px", px: "12px", py: "12px" }}
    >
      {title && <Typography variant="body2">{title}</Typography>}
      {hint && (
        <Typography variant="body2" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Stack>
  )
}

/** The keys of the field and the shortcut that leads to it from every page */
function KeyHints({ hasQuery }: { hasQuery: boolean }) {
  const { t } = useLibraryTranslation()
  const modifier = useModifierKey(t("Search.Footer.Ctrl.lb"))
  return (
    <Stack
      direction="row"
      aria-hidden
      sx={{
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: "12px",
        rowGap: "4px",
        px: "16px",
        py: "10px",
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      {/* The names of the keys as the keys show them */}
      <KeyHint keys={["↑", "↓"]} text={t("Search.Footer.Move.lb")} />
      <KeyHint keys={["Enter"]} text={t("Search.Footer.Open.lb")} />
      <KeyHint
        keys={["Esc"]}
        text={
          hasQuery ? t("Search.Footer.Clear.lb") : t("Search.Footer.Close.lb")
        }
      />
      <Box sx={{ ml: "auto" }}>
        <KeyHint keys={[modifier, "K"]} text={t("Search.Footer.Shortcut.lb")} />
      </Box>
    </Stack>
  )
}

/**
 * The name of the modifier of the shortcut: ⌘ on macOS, else Ctrl. Read
 * after the first render, so that a page that a server renders shows the
 * same text in its first render.
 */
export function useModifierKey(ctrl: string): string {
  const [isMac, setIsMac] = useState(false)
  useEffect(() => setIsMac(isMacOS()), [])
  return isMac ? "⌘" : ctrl
}

export function KeyHint({ keys, text }: { keys: string[]; text?: string }) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", gap: "4px" }}>
      {keys.map((key) => (
        <Box
          key={key}
          component="kbd"
          sx={{
            px: "4px",
            minWidth: 18,
            textAlign: "center",
            fontFamily: "inherit",
            fontSize: 11,
            lineHeight: "16px",
            letterSpacing: 0,
            color: "text.secondary",
            border: 1,
            borderColor: "divider",
            borderRadius: 0.5,
          }}
        >
          {key}
        </Box>
      ))}
      {/* Without the letter spacing of the caption, the hints fit in one line. */}
      {text && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ letterSpacing: 0 }}
        >
          {text}
        </Typography>
      )}
    </Stack>
  )
}
