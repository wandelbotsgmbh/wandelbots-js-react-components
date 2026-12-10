import { type ReactNode, useEffect, useState } from "react"
import { LinearProgress } from "../../missing-in-hui/Progress"
import { Text } from "../../missing-in-hui/Text"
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
    <div className="relative flex min-h-0 flex-col">
      {isLoading && hasQuery && (
        <LinearProgress className="absolute inset-x-0 top-0 h-0.5" />
      )}
      <div className="box-border min-h-0 overflow-auto p-2">
        <div role="listbox" id={listboxId} aria-label={t("Search.Field.lb")}>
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
                        <div
                          className="shrink-0"
                          style={{ width: ICON_TILE_SIZE }}
                        />
                        <Text className="text-sm text-primary">
                          {t("Search.ShowAll.bt", { count: option.count })}
                        </Text>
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
        </div>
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
      </div>
      <KeyHints hasQuery={hasQuery} />
    </div>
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
    // biome-ignore lint/a11y/useSemanticElements: a group of options of a listbox, not of a form
    <div role="group" aria-label={label} className="[&+&]:mt-2">
      {/* The group has its name already; the count is for the eye. */}
      <Text
        aria-hidden
        className="block px-3 py-1.5 text-[10px] leading-[160%] font-semibold tracking-[0.15px] text-muted-foreground uppercase"
      >
        {label}
        {count !== undefined && (
          <span className="ml-2 text-text-disabled">{count}</span>
        )}
      </Text>
      {children}
    </div>
  )
}

/**
 * Nothing found, or nothing searched yet: what the search finds. A title
 * ("Searching …", "No results …") is a status that a screen reader announces.
 */
function Message({ title, hint }: { title?: string; hint?: string }) {
  return (
    <div
      role={title ? "status" : undefined}
      className="flex flex-col gap-1 p-3"
    >
      {title && <Text variant="body2">{title}</Text>}
      {hint && (
        <Text variant="body2" tone="secondary">
          {hint}
        </Text>
      )}
    </div>
  )
}

/** The keys of the field and the shortcut that leads to it from every page */
function KeyHints({ hasQuery }: { hasQuery: boolean }) {
  const { t } = useLibraryTranslation()
  const modifier = useModifierKey(t("Search.Footer.Ctrl.lb"))
  return (
    <div
      aria-hidden
      className="box-border flex flex-row flex-wrap items-center gap-x-3 gap-y-1 border-0 border-t border-solid border-border px-4 py-2.5"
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
      <div className="ml-auto">
        <KeyHint keys={[modifier, "K"]} text={t("Search.Footer.Shortcut.lb")} />
      </div>
    </div>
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
    <div className="flex flex-row items-center gap-1">
      {keys.map((key) => (
        <kbd
          key={key}
          className="box-border min-w-[18px] rounded-[5px] border border-solid border-border px-1 text-center [font-family:inherit] text-[11px] leading-4 tracking-normal text-muted-foreground"
        >
          {key}
        </kbd>
      ))}
      {/* Without the letter spacing of the caption, the hints fit in one line. */}
      {text && (
        <Text variant="caption" tone="secondary" className="tracking-normal">
          {text}
        </Text>
      )}
    </div>
  )
}
