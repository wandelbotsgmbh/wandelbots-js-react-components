import { Chip, type ChipProps, cn } from "@wandelbots/hui"
import type { ReactNode } from "react"
import { Text } from "../../missing-in-hui/Text"
import { hasOwn } from "../hasOwn"
import type { LabelledTerm, TextRange } from "../results/matchSearch"
import type {
  NovaSearchItem,
  SearchIconTone,
  SearchItemStatus,
} from "./searchItemTypes"

/** The height of a row with a title and a path */
const ROW_MIN_HEIGHT = 56
/** The height of a row with one line, such as "Show all N" */
const DENSE_ROW_MIN_HEIGHT = 40
/** The icon tile; the row "Show all N" keeps its place free */
export const ICON_TILE_SIZE = 36

/**
 * A row of the list: the icon of its kind, the title with the words of the
 * search marked, the path and the details under it, and on the right the
 * term that the search found it by, its status or a short text, and the name
 * of its app when it is another app.
 */
export function SearchResultRow({
  id,
  item,
  icon,
  iconTone,
  titleRanges = [],
  matchedTerm,
  appName,
  isSelected,
  onChoose,
  onPoint,
}: {
  id: string
  item: Pick<NovaSearchItem, "title" | "path" | "details" | "ui">
  icon: ReactNode
  iconTone: SearchIconTone
  titleRanges?: readonly TextRange[]
  matchedTerm?: LabelledTerm
  /** The name of the app of a result of another app */
  appName?: string
  isSelected: boolean
  onChoose: () => void
  onPoint: () => void
}) {
  // Where it is, and then what it is: "cell › kuka · KR 6 R900"
  const pathLine = [item.path.join(" › "), ...(item.details ?? [])]
    .filter(Boolean)
    .join(" · ")

  return (
    <SearchOptionBox
      id={id}
      isSelected={isSelected}
      onChoose={onChoose}
      onPoint={onPoint}
    >
      <IconTile tone={iconTone}>{icon}</IconTile>
      <div className="min-w-0 flex-1">
        <Text data-title noWrap className="text-sm">
          <MarkedText text={item.title} ranges={titleRanges} />
        </Text>
        {pathLine && (
          <Text
            data-path
            variant="body2"
            tone="secondary"
            noWrap
            className="text-xs"
          >
            {pathLine}
          </Text>
        )}
      </div>
      {matchedTerm && (
        <Text
          variant="body2"
          tone="secondary"
          noWrap
          className="max-w-[40%] shrink-0"
        >
          {matchedTerm.label}{" "}
          <span className="text-foreground">{matchedTerm.value}</span>
        </Text>
      )}
      {item.ui?.status ? (
        <StatusChip status={item.ui.status} />
      ) : (
        item.ui?.meta && <EndText>{item.ui.meta}</EndText>
      )}
      {appName && <EndText data-app>{appName}</EndText>}
    </SearchOptionBox>
  )
}

/**
 * An option of the listbox. The focus stays in the field: the press of the
 * mouse button does not take it, so the field does not lose it and close the
 * list before the click.
 */
export function SearchOptionBox({
  id,
  isSelected,
  isDense = false,
  onChoose,
  onPoint,
  children,
}: {
  id: string
  isSelected: boolean
  /** One line of text */
  isDense?: boolean
  onChoose: () => void
  onPoint: () => void
  children: ReactNode
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field has the keyboard (arrow keys and Enter)
    // biome-ignore lint/a11y/useFocusableInteractive: the focus stays in the field, which points to the option with aria-activedescendant
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      // Not on enter: a list that scrolls under a resting pointer would
      // move the selection that the arrow keys moved.
      onMouseMove={isSelected ? undefined : onPoint}
      className={cn(
        "box-border flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2",
        isSelected ? "bg-action-selected" : "bg-transparent",
      )}
      style={{ minHeight: isDense ? DENSE_ROW_MIN_HEIGHT : ROW_MIN_HEIGHT }}
    >
      {children}
    </div>
  )
}

/**
 * The tile behind the icon: primary for an action, red and orange for what
 * needs attention, neutral for the rest. An icon with a color of its own
 * keeps it.
 */
function IconTile({
  tone,
  children,
}: {
  tone: SearchIconTone
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg",
        ICON_TILE_TONES[tone],
      )}
      style={{ width: ICON_TILE_SIZE, height: ICON_TILE_SIZE }}
    >
      {children}
    </div>
  )
}

/** The colors of the icon tile: the icon in the color, on a tint of it */
const ICON_TILE_TONES: Record<SearchIconTone, string> = {
  neutral: "bg-accent text-muted-foreground",
  primary: "bg-primary/16 text-primary",
  error: "bg-destructive/16 text-destructive",
  warning: "bg-warning/16 text-warning",
}

/** The colors of HUI's status chips, for the colors of a status */
const CHIP_COLORS: Record<string, ChipProps["color"]> = {
  primary: "primary",
  secondary: "secondary",
  info: "info",
  success: "success",
  warning: "warning",
  error: "error",
}

/**
 * HUI's status chip: the text in the color, on a tinted fill. A color that
 * HUI's chip does not have shows the neutral chip ("secondary").
 */
function StatusChip({ status }: { status: SearchItemStatus }) {
  const color = hasOwn(CHIP_COLORS, status.color)
    ? CHIP_COLORS[status.color]
    : "secondary"
  return (
    <Chip
      variant="status"
      color={color}
      size="small"
      className="min-w-0 max-w-[40%] shrink-0"
    >
      <span className="truncate">{status.text}</span>
    </Chip>
  )
}

function EndText({
  children,
  ...props
}: {
  children: ReactNode
  "data-app"?: boolean
}) {
  return (
    <Text
      variant="body2"
      tone="secondary"
      noWrap
      className="max-w-[40%] shrink-0 text-xs"
      {...props}
    >
      {children}
    </Text>
  )
}

/** The text with its parts in `ranges` marked */
function MarkedText({
  text,
  ranges,
}: {
  text: string
  ranges: readonly TextRange[]
}) {
  const parts: ReactNode[] = []
  let end = 0
  for (const [start, stop] of ranges) {
    if (start > end) parts.push(text.slice(end, start))
    parts.push(
      <mark key={start} className="rounded-[5px] bg-primary/40 text-inherit">
        {text.slice(start, stop)}
      </mark>,
    )
    end = stop
  }
  if (end < text.length) parts.push(text.slice(end))
  return <>{parts}</>
}
