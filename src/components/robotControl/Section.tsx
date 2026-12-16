import Divider from "@mui/material/Divider"
import Stack from "@mui/material/Stack"
import type { ReactNode } from "react"

/** A section of a tab of the panel, spaced as in the design */
export function Section({ children }: { children: ReactNode }) {
  return <Stack sx={{ padding: "16px 12px", gap: "16px" }}>{children}</Stack>
}

/** The line between two sections, all of them as wide */
export function SectionDivider() {
  return <Divider sx={{ marginX: "10px" }} />
}
