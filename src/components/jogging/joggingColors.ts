// Colors of the jogging components. jogButtonColors and gizmoAxisColors are
// the axis colors of the design system, for new parts. The others keep the
// values of the `componentsExt` jogging colors of the removed
// `createNovaTheme`, for the older controls.

import {
  ColorsBlue300,
  ColorsBlue400,
  ColorsBlue500,
  ColorsBlue600,
  ColorsBlue800,
  ColorsGreen300,
  ColorsGreen400,
  ColorsGreen500,
  ColorsGreen600,
  ColorsGreen800,
  ColorsRed300,
  ColorsRed400,
  ColorsRed500,
  ColorsRed600,
  ColorsRed800,
} from "@wandelbots/design-tokens"
import type { JogAxis } from "./jogHandle"

/**
 * The `colors` of `JoggingCartesianAxisControl`
 *
 * @deprecated With `JoggingCartesianAxisControl`. `JoggingButtons` has the
 * axis colors of the design system built in.
 */
export interface AxisControlComponentColors {
  color?: string
  borderColor?: string
  backgroundColor?: string
  buttonBackgroundColor?: {
    default?: string
    pressed?: string
    disabled?: string
    hovered?: string
  }
  labelColor?: string
}

// White = palette.text.primary in dark mode.
const onDark = "rgba(255, 255, 255, 1)"

/** Colors of the X, Y and Z axis controls of the cartesian jogging tab */
export const cartesianAxisColors: Record<
  "X" | "Y" | "Z",
  AxisControlComponentColors
> = {
  X: {
    backgroundColor: "rgba(215, 66, 56, 1)",
    borderColor: "rgba(215, 66, 56, 1)",
    buttonBackgroundColor: {
      default: "rgba(241, 77, 66, 1)",
      pressed: "rgba(138, 41, 35, 1)",
      hovered: "rgba(241, 77, 66, 1)",
      disabled: "rgba(241, 77, 66, 1)",
    },
    color: "rgba(255, 198, 198, 1)",
    labelColor: onDark,
  },
  Y: {
    backgroundColor: "rgba(20, 151, 108, 1)",
    borderColor: "rgba(20, 151, 108, 1)",
    buttonBackgroundColor: {
      default: "rgba(28, 188, 135, 1)",
      pressed: "rgba(11, 89, 63, 1)",
      disabled: "rgba(28, 188, 135, 1)",
      hovered: "rgba(28, 188, 135, 1)",
    },
    color: "rgba(215, 255, 242, 1)",
    labelColor: onDark,
  },
  Z: {
    backgroundColor: "rgba(1, 87, 155, 1)",
    borderColor: "rgba(1, 87, 155, 1)",
    buttonBackgroundColor: {
      default: "rgba(2, 136, 209, 1)",
      pressed: "rgba(2, 64, 114, 1)",
      disabled: "rgba(2, 136, 209, 1)",
      hovered: "rgba(2, 136, 209, 1)",
    },
    color: "rgba(210, 239, 255, 1)",
    labelColor: onDark,
  },
}

/** Color of the arrows of the joint jogging controls */
export const jointArrowColor = onDark

/** Color of the velocity legend of the velocity slider */
export const velocitySliderLegendColor = onDark

/** The colors of a jog button */
export type JogButtonColors = {
  /** Its fill */
  main: string
  /** Its fill while the pointer is over it */
  hover: string
  /** Its fill while it is held, and the robot moves */
  pressed: string
  /** Its border */
  border: string
}

/**
 * The colors of the jog buttons of each axis: red, green and blue of the
 * design system, the fill in 600, hovered in 500, held in 800, the border in
 * 400
 */
export const jogButtonColors: Record<JogAxis, JogButtonColors> = {
  x: {
    main: ColorsRed600,
    hover: ColorsRed500,
    pressed: ColorsRed800,
    border: ColorsRed400,
  },
  y: {
    main: ColorsGreen600,
    hover: ColorsGreen500,
    pressed: ColorsGreen800,
    border: ColorsGreen400,
  },
  z: {
    main: ColorsBlue600,
    hover: ColorsBlue500,
    pressed: ColorsBlue800,
    border: ColorsBlue400,
  },
}

/**
 * The color of each axis of JoggingGizmo: red, green and blue 300 of the
 * design system, as the designers chose them for the gizmo. The jog buttons
 * have their own (jogButtonColors).
 */
export const gizmoAxisColors: Record<JogAxis, string> = {
  x: ColorsRed300,
  y: ColorsGreen300,
  z: ColorsBlue300,
}
