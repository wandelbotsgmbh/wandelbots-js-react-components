import { AddFilled } from "@wandelbots/icons/AddFilled"
import { ArrowForwardFilled } from "@wandelbots/icons/ArrowForwardFilled"
import { AutoStories } from "@wandelbots/icons/AutoStories"
import { Cable } from "@wandelbots/icons/Cable"
import { Cloud } from "@wandelbots/icons/Cloud"
import { Code } from "@wandelbots/icons/Code"
import { ContentCopyFilled } from "@wandelbots/icons/ContentCopyFilled"
import { DeleteFilled } from "@wandelbots/icons/DeleteFilled"
import { DownloadFilled } from "@wandelbots/icons/DownloadFilled"
import { EditFilled } from "@wandelbots/icons/EditFilled"
import { Folder } from "@wandelbots/icons/Folder"
import { History } from "@wandelbots/icons/History"
import { HomeFilled } from "@wandelbots/icons/HomeFilled"
import { InfoOutlined } from "@wandelbots/icons/InfoOutlined"
import { Io } from "@wandelbots/icons/Io"
import { Jog } from "@wandelbots/icons/Jog"
import { NetworkNode } from "@wandelbots/icons/NetworkNode"
import { OpeninNewFilled } from "@wandelbots/icons/OpeninNewFilled"
import { Pose } from "@wandelbots/icons/Pose"
import { Robot } from "@wandelbots/icons/Robot"
import { RobotArm } from "@wandelbots/icons/RobotArm"
import { RobotCoordinateSystem } from "@wandelbots/icons/RobotCoordinateSystem"
import { RobotVirtual } from "@wandelbots/icons/RobotVirtual"
import { SearchFilled } from "@wandelbots/icons/SearchFilled"
import { SettingsFilled } from "@wandelbots/icons/SettingsFilled"
import { SpaceDashboardOutlined } from "@wandelbots/icons/SpaceDashboardOutlined"
import { Stack } from "@wandelbots/icons/Stack"
import { Tcp } from "@wandelbots/icons/Tcp"
import { Tune } from "@wandelbots/icons/Tune"
import { Update } from "@wandelbots/icons/Update"
import { UploadFileFilled } from "@wandelbots/icons/UploadFileFilled"
import { UploadFilled } from "@wandelbots/icons/UploadFilled"
import type { ComponentType, ReactNode, SVGProps } from "react"
import { hasOwn } from "./hasOwn"

/** An icon of `@wandelbots/icons` */
export type IconComponent = ComponentType<
  SVGProps<SVGSVGElement> & { size?: number | string }
>

/** The size of the icons in the rows of the result list */
export const ROW_ICON_SIZE = 20

/**
 * The icons that an entry of a search index can name in its `icon`. The list
 * is fixed, so that an app does not load all icons of `@wandelbots/icons`: a
 * name that is not in it shows the icon of the group of the entry (of its
 * thing for a `details` entry).
 */
export const ENTRY_ICONS: Readonly<Record<string, IconComponent>> = {
  AddFilled,
  ArrowForwardFilled,
  AutoStories,
  Cable,
  Cloud,
  Code,
  ContentCopyFilled,
  DeleteFilled,
  DownloadFilled,
  EditFilled,
  Folder,
  History,
  HomeFilled,
  InfoOutlined,
  Io,
  Jog,
  NetworkNode,
  OpeninNewFilled,
  Pose,
  Robot,
  RobotArm,
  RobotCoordinateSystem,
  RobotVirtual,
  SearchFilled,
  SettingsFilled,
  SpaceDashboardOutlined,
  Stack,
  Tcp,
  Tune,
  Update,
  UploadFileFilled,
  UploadFilled,
}

/**
 * The icon of an entry by its name, or nothing for a name that is not in
 * `ENTRY_ICONS`. Only the own names of the list: a file can name "constructor".
 */
export function entryIcon(name: string | undefined): ReactNode {
  const Icon =
    name !== undefined && hasOwn(ENTRY_ICONS, name)
      ? ENTRY_ICONS[name]
      : undefined
  return Icon ? <Icon size={ROW_ICON_SIZE} aria-hidden /> : undefined
}

/** The icon of a row of a recent search */
export const RECENT_SEARCH_ICON = <History size={ROW_ICON_SIZE} aria-hidden />
