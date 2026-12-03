import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import {
  CurrentPose,
  JoggingGizmoOrientation,
  RobotControl,
  RobotView,
} from "@wandelbots/wandelbots-js-react-components"
import { useRef, useState } from "react"
import type { Quaternion } from "three"
import type { PageProps } from "."
import { RobotHeaderDemo } from "./RobotHeaderDemo"

/** The space between the parts and the edges of the 3D view, as in Figma */
const GAP = "12px"

/**
 * The parts put together as in the Figma design: RobotHeader on top, then
 * the robot's 3D view, RobotControlPanel floating at its top right (as
 * RobotPad's flyout), and CurrentPoseBar docked along the page's bottom,
 * under the view (as RobotPad's footer). View, panel and bar are the library's connected components of
 * the session: RobotView, RobotControl and CurrentPose, each given the
 * session. The page places them; they do not know where they are.
 */
export function LayoutsPage({
  instance,
  session,
  motionGroupIds,
  onMotionGroupChange,
  onPageChange,
}: PageProps) {
  // The camera's orientation for the panel's gizmo
  const orientation = useRef<Quaternion | null>(null)
  const [modelDrawn, setModelDrawn] = useState(false)

  return (
    <Stack sx={{ position: "absolute", inset: 0 }}>
      <RobotHeaderDemo
        instance={instance}
        session={session}
        motionGroupIds={motionGroupIds}
        onMotionGroupChange={onMotionGroupChange}
        onPageChange={onPageChange}
      />
      <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
        {/* The robot's 3D view fills the box. data-model-drawn turns "true"
            when the robot's model is drawn: the e2e tests wait for it. */}
        <Box
          data-testid="viewport"
          data-model-drawn={modelDrawn}
          sx={{ position: "absolute", inset: 0 }}
        >
          <RobotView session={session} onModelDrawn={() => setModelDrawn(true)}>
            {/* Anywhere in the 3D view: it takes the camera's up */}
            <JoggingGizmoOrientation target={orientation} />
          </RobotView>
        </Box>

        <Box
          sx={(theme) => ({
            position: "absolute",
            top: GAP,
            right: GAP,
            width: "350px",
            maxWidth: `calc(100% - 2 * ${GAP})`,
            // Down to the bottom of the view, with a gap
            maxHeight: `calc(100% - 2 * ${GAP})`,
            overflowY: "auto",
            borderRadius: "16px",
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: theme.shadows[16],
          })}
        >
          <RobotControl session={session} gizmoOrientation={orientation} />
        </Box>
      </Box>
      {/* Docked along the bottom of the page, under the 3D view, as in
          RobotPad */}
      <Box
        sx={(theme) => ({ borderTop: `1px solid ${theme.palette.divider}` })}
      >
        <CurrentPose session={session} />
      </Box>
    </Stack>
  )
}
