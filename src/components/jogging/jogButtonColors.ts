import {
  ColorsBlue400,
  ColorsBlue500,
  ColorsBlue800,
  ColorsGreen400,
  ColorsGreen500,
  ColorsGreen800,
  ColorsRed400,
  ColorsRed500,
  ColorsRed800,
} from "@wandelbots/design-tokens"
import { axisColors } from "../axisColors"
import type { JogAxis } from "./jogHandle"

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
 * The colors of the jog buttons of each axis: the fill in the color of the
 * axis (600 of the design system), hovered in 500, held in 800, the border
 * in 400
 */
export const jogButtonColors: Record<JogAxis, JogButtonColors> = {
  x: {
    main: axisColors.x,
    hover: ColorsRed500,
    pressed: ColorsRed800,
    border: ColorsRed400,
  },
  y: {
    main: axisColors.y,
    hover: ColorsGreen500,
    pressed: ColorsGreen800,
    border: ColorsGreen400,
  },
  z: {
    main: axisColors.z,
    hover: ColorsBlue500,
    pressed: ColorsBlue800,
    border: ColorsBlue400,
  },
}
