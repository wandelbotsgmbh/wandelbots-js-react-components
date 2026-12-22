import {
  ColorsBlue600,
  ColorsGreen600,
  ColorsRed600,
} from "@wandelbots/design-tokens"

/**
 * The color of each axis: red, green and blue 600 of the design system. The
 * jog buttons and the pose bar both show an axis in it.
 */
export const axisColors: Record<"x" | "y" | "z", string> = {
  x: ColorsRed600,
  y: ColorsGreen600,
  z: ColorsBlue600,
}
