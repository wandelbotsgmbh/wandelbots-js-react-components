import Box from "@mui/material/Box"
import { alpha, useTheme } from "@mui/material/styles"
import Typography from "@mui/material/Typography"
import type { ReactNode } from "react"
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
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography data-title noWrap sx={{ fontSize: 14 }}>
          <MarkedText text={item.title} ranges={titleRanges} />
        </Typography>
        {pathLine && (
          <Typography
            data-path
            variant="body2"
            color="text.secondary"
            noWrap
            sx={{ fontSize: 12 }}
          >
            {pathLine}
          </Typography>
        )}
      </Box>
      {matchedTerm && (
        <Typography
          variant="body2"
          color="text.secondary"
          noWrap
          sx={{ flexShrink: 0, maxWidth: "40%" }}
        >
          {matchedTerm.label}{" "}
          <Box component="span" sx={{ color: "text.primary" }}>
            {matchedTerm.value}
          </Box>
        </Typography>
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
    <Box
      id={id}
      role="option"
      aria-selected={isSelected}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      // Not on enter: a list that scrolls under a resting pointer would
      // move the selection that the arrow keys moved.
      onMouseMove={isSelected ? undefined : onPoint}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        minHeight: isDense ? DENSE_ROW_MIN_HEIGHT : ROW_MIN_HEIGHT,
        px: "12px",
        py: "8px",
        borderRadius: 1,
        cursor: "pointer",
        backgroundColor: isSelected ? "action.selected" : "transparent",
      }}
    >
      {children}
    </Box>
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
  const theme = useTheme()
  const color = tone === "neutral" ? undefined : theme.palette[tone].main
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: ICON_TILE_SIZE,
        height: ICON_TILE_SIZE,
        borderRadius: 1,
        color: color ?? "text.secondary",
        backgroundColor: color ? alpha(color, 0.16) : "action.hover",
      }}
    >
      {children}
    </Box>
  )
}

/** A chip in a color of the theme: the text in the color, on a tinted fill */
function StatusChip({ status }: { status: SearchItemStatus }) {
  const theme = useTheme()
  const palette = theme.palette as unknown as Record<
    string,
    { main?: unknown } | undefined
  >
  const main = hasOwn(palette, status.color)
    ? palette[status.color]?.main
    : undefined
  const color = typeof main === "string" ? main : theme.palette.text.secondary
  return (
    <Box
      component="span"
      sx={{
        flexShrink: 0,
        maxWidth: "40%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        px: 1,
        py: "2px",
        borderRadius: 4,
        fontSize: 12,
        lineHeight: "18px",
        color,
        backgroundColor: alpha(color, 0.16),
      }}
    >
      {status.text}
    </Box>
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
    <Typography
      variant="body2"
      color="text.secondary"
      noWrap
      sx={{ flexShrink: 0, maxWidth: "40%", fontSize: 12 }}
      {...props}
    >
      {children}
    </Typography>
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
      <Box
        key={start}
        component="mark"
        sx={(theme) => ({
          color: "inherit",
          borderRadius: 0.5,
          backgroundColor: alpha(theme.palette.primary.main, 0.4),
        })}
      >
        {text.slice(start, stop)}
      </Box>,
    )
    end = stop
  }
  if (end < text.length) parts.push(text.slice(end))
  return <>{parts}</>
}
