import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import ToggleButton from "@mui/material/ToggleButton"
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup"
import Tooltip from "@mui/material/Tooltip"
import Typography from "@mui/material/Typography"
import { InfoOutlined } from "@wandelbots/icons/InfoOutlined"
import {
  LoadingCover,
  type RobotSession,
  SafetyBar,
} from "@wandelbots/wandelbots-js-react-components"
import {
  type FetchFunction,
  i18n,
  type LoadedNovaThings,
  loadNovaThings,
  type NovaApp,
  NovaHeader,
  NovaSearchField,
  type NovaSession,
  useNovaApps,
} from "@wandelbots/wandelbots-js-react-components/search"
import { observer } from "mobx-react-lite"
import { useCallback, useState } from "react"
import { useAsync } from "../connections"
import type { PageProps } from "."

/** The key of the playground in the app list: the current app of the page */
const PLAYGROUND = "playground"

/**
 * The system search and the header (`/search`) on the instance: the apps
 * that the user may open, with the playground as the current app, and the
 * motion groups of the cell. The search index of the playground is
 * playground/public/search-index.json.
 */
export function SearchPage({ instance, session: robot }: PageProps) {
  // Once, for the app menu: the session, the cells and their installed apps
  const session = useAsync(instance.url, () =>
    instance.nova.api.session.getSession(),
  )
  const things = useAsync(instance.url, () =>
    loadNovaThings({ nova: instance.nova }),
  )

  if (!session.value || !things.value) {
    return (
      <LoadingCover
        message="Loading the apps of the instance"
        error={session.error ?? things.error}
      />
    )
  }
  return (
    <Search
      instance={instance}
      robot={robot}
      session={session.value}
      things={things.value}
    />
  )
}

function Search({
  instance,
  robot,
  session,
  things,
}: Pick<PageProps, "instance"> & {
  /** The robot of the top bar, for the SafetyBar of the header */
  robot: RobotSession
  session: NovaSession
  things: LoadedNovaThings
}) {
  const adjust = useCallback(
    (apps: NovaApp[]) => [...apps, playgroundApp(instance.cellId)],
    [instance.cellId],
  )
  const apps = useNovaApps({
    cells: things.cells,
    installedApps: things.installedApps,
    session,
    adjust,
  })
  // The things of the search: read again each time the search opens
  const loadThings = useCallback(
    () => loadNovaThings({ nova: instance.nova }),
    [instance],
  )
  const { fetch, requests } = useRecordedFetch()

  return (
    <Stack sx={{ height: "100%", overflow: "auto" }}>
      <NovaHeader
        apps={apps}
        currentApp={PLAYGROUND}
        search={
          <NovaSearchField
            apps={apps}
            session={session}
            currentApp={PLAYGROUND}
            currentCell={instance.cellId}
            loadThings={loadThings}
            fetch={fetch}
          />
        }
        end={<MotionGroupSafetyBar robot={robot} />}
      />
      <Stack sx={{ p: 2, gap: 2, alignItems: "flex-start" }}>
        <Stack direction="row" sx={{ gap: 3, alignItems: "center" }}>
          <LanguageToggle />
          <Value label="Session" value={session.session_id} />
          <Value label="Apps" value={String(apps.length)} />
        </Stack>
        <Stack sx={{ gap: 0.5 }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
            <Typography variant="body2" color="text.secondary">
              Search indexes
            </Typography>
            <Tooltip title="Read when the search opens. A file is kept until the page loads again; 404 (no file) for 60 s; a failure is asked again.">
              <Box component="span" sx={{ display: "flex" }}>
                <InfoOutlined size={16} aria-hidden />
              </Box>
            </Tooltip>
          </Stack>
          {requests.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              None read yet
            </Typography>
          ) : (
            requests.map(({ url, status }) => (
              <Typography
                key={url}
                variant="body2"
                sx={{ fontFamily: "monospace" }}
              >
                {status} {url}
              </Typography>
            ))
          )}
        </Stack>
      </Stack>
    </Stack>
  )
}

/**
 * The playground as an app of its cell: its search index gives results for
 * the motion groups of this cell, and its links are relative to the root of
 * the playground. Its rights are those of an app of the cell.
 */
function playgroundApp(cell: string): NovaApp {
  return {
    key: PLAYGROUND,
    id: PLAYGROUND,
    scope: "cell",
    cell,
    name: { en: "Playground" },
    isInstalled: false,
    href: "/",
    baseUrl: "/",
    searchIndexUrl: "/search-index.json",
  }
}

/** A search index that the search asked for, and the status of the answer */
type IndexRequest = { url: string; status: string }

/**
 * The `fetch` of the browser for the search indexes, which keeps each
 * address with its status. One function for the page: the search keeps its
 * answers for each function.
 */
function useRecordedFetch() {
  const [requests, setRequests] = useState<IndexRequest[]>([])
  const fetch = useCallback<FetchFunction>(async (url, init) => {
    try {
      const response = await window.fetch(url, init)
      setRequests((list) => [...list, { url, status: String(response.status) }])
      return response
    } catch (error) {
      setRequests((list) => [...list, { url, status: "failed" }])
      throw error
    }
  }, [])
  return { fetch, requests }
}

/** The language of the library: the texts of the search and the header */
function LanguageToggle() {
  const [language, setLanguage] = useState(i18n.language)
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={language}
      onChange={(_, value: string | null) => {
        if (!value) return
        setLanguage(value)
        void i18n.changeLanguage(value)
      }}
      aria-label="Language"
    >
      <ToggleButton value="en">EN</ToggleButton>
      <ToggleButton value="de">DE</ToggleButton>
    </ToggleButtonGroup>
  )
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <Typography variant="body2">
      <Typography component="span" variant="body2" color="text.secondary">
        {label}
      </Typography>{" "}
      {value}
    </Typography>
  )
}

/** The SafetyBar of the motion group of the page */
const MotionGroupSafetyBar = observer(function MotionGroupSafetyBar({
  robot,
}: {
  robot: RobotSession
}) {
  return (
    <SafetyBar
      isVirtual={robot.description.isVirtual}
      motionGroupId={robot.motionGroupId}
      operationMode={robot.state.controllerState.operation_mode}
      safetyState={robot.state.controllerState.safety_state}
    />
  )
})
