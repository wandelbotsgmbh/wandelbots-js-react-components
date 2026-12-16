import {
  ColorsBlue400,
  ColorsBlue500,
  ColorsBlue600,
  ColorsBlue800,
  ColorsGreen400,
  ColorsGreen500,
  ColorsGreen600,
  ColorsGreen800,
  ColorsRed400,
  ColorsRed500,
  ColorsRed600,
  ColorsRed800,
} from "@wandelbots/design-tokens"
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
