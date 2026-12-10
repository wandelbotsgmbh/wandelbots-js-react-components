import { cn } from "@wandelbots/hui"
import { runInAction } from "mobx"
import { observer, useLocalObservable } from "mobx-react-lite"
import { type SyntheticEvent, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { externalizeComponent } from "../../externalizeComponent"
import { JoggerConnection } from "../../lib/JoggerConnection"
import type { NovaConnection } from "../../lib/novaConnection"
import { Tab, Tabs, TabsList } from "../../missing-in-hui/Tabs"
import { LoadingCover } from "../LoadingCover"
import { JoggingBlocked } from "./JoggingBlocked"
import { JoggingCartesianTab } from "./JoggingCartesianTab"
import { JoggingJointTab } from "./JoggingJointTab"
import { JoggingStore } from "./JoggingStore"

export type JoggingPanelTabId = "cartesian" | "joint"

export type JoggingPanelProps = {
  /**
   * The base url of a deployed Nova instance, or a Nova client of the app.
   * The panel reads only the url and the access token of the client.
   */
  nova: NovaConnection
  /** Id of the motion group to move e.g. 0@ur5e */
  motionGroupId: string
  /** Cell id on the Nova instance. Defaults to "cell". */
  cellId?: string
  /** Callback with the jogging panel's state store for further customization/config */
  onSetup?: (store: JoggingStore) => void
  /** Any children will go at the bottom of the panel under the default contents */
  children?: React.ReactNode
  /** Set this to true to disable jogging UI temporarily e.g. when a program is executing */
  locked?: boolean
  /** Classes of the panel, added to its own */
  className?: string

  /**
   * To preserve state while the jogging panel is hidden, you can create and pass a
   * JoggingStore here and it will be used instead of creating a new one.
   */
  store?: JoggingStore
}

/**
 * A high-level, opinionated UI panel for jogging a robot using the Wandelbots Platform API
 */
export const JoggingPanel = externalizeComponent(
  observer((props: JoggingPanelProps) => {
    const state = useLocalObservable(() => ({
      joggingStore: null as JoggingStore | null,
      loadingError: null as unknown | null,
    }))

    // biome-ignore lint/correctness/useExhaustiveDependencies: pre-biome code
    useEffect(() => {
      // Set by the cleanup. A store that this effect opened is closed again,
      // also when it opens after the cleanup (a fast unmount, or the second
      // mount of React StrictMode). A store of `props.store` stays open.
      let closed = false
      let ownStore: JoggingStore | undefined

      async function init() {
        runInAction(() => {
          state.loadingError = null
          state.joggingStore = null
        })

        try {
          let joggingStore = props.store
          if (!joggingStore) {
            const jogger = await JoggerConnection.open(
              props.nova,
              props.motionGroupId,
              {
                cellId: props.cellId,
              },
            )
            if (closed) {
              jogger.dispose()
              return
            }
            try {
              joggingStore = await JoggingStore.loadFor(jogger)
            } catch (err) {
              jogger.dispose()
              throw err
            }
            ownStore = joggingStore
            if (closed) {
              joggingStore.dispose()
              return
            }
          }
          runInAction(() => {
            state.joggingStore = joggingStore
          })
          if (props.onSetup) {
            props.onSetup(joggingStore)
          }
        } catch (err) {
          if (closed) return
          runInAction(() => {
            state.loadingError = err
          })
        }
      }

      init()
      return () => {
        closed = true
        ownStore?.dispose()
      }
    }, [props.store, props.nova, props.motionGroupId, props.cellId])

    useEffect(() => {
      const store = state.joggingStore
      if (!store) return

      if (props.locked) {
        store.lock("external")
      } else {
        store.unlock("external")
      }
    }, [state.joggingStore, props.locked])

    return (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the aria-label of the old MUI element, kept for the selectors of apps
      <div
        data-testid="jogging-panel"
        aria-label="jogging-panel"
        className={cn(
          "relative flex max-w-[460px] min-w-[320px] flex-col",
          props.className,
        )}
      >
        {state.joggingStore ? (
          <JoggingPanelInner store={state.joggingStore}>
            {props.children}
          </JoggingPanelInner>
        ) : (
          <LoadingCover message="Loading jogging" error={state.loadingError} />
        )}
      </div>
    )
  }),
)

const JoggingPanelInner = observer(
  ({
    store,
    children,
  }: {
    store: JoggingStore
    children?: React.ReactNode
    childrenJoint?: React.ReactNode
  }) => {
    const { t } = useTranslation()

    function renderTabContent() {
      if (store.currentTab.id === "cartesian") {
        return (
          <JoggingCartesianTab store={store}>{children}</JoggingCartesianTab>
        )
      } else if (store.currentTab.id === "joint") {
        return <JoggingJointTab store={store}>{children}</JoggingJointTab>
      }
    }

    return (
      <div className="flex grow flex-col overflow-hidden">
        {/* Tab selection */}
        <Tabs
          data-testid="jogging-tabs"
          aria-label="jogging-tabs"
          value={store.tabIndex}
          onValueChange={(index, details) =>
            // The store takes the event and the index, as MUI's Tabs gave
            // them; it does not read the event
            store.onTabChange(
              details.event as unknown as SyntheticEvent,
              Number(index),
            )
          }
        >
          <TabsList>
            {store.tabs.map((tab, index) => {
              const label =
                tab.label === "Cartesian"
                  ? t("Jogging.Cartesian.bt")
                  : t("Jogging.Joints.bt")

              const icon =
                tab.label === "cartesian" ? <MoveIcon /> : <ShareIcon />

              return (
                <Tab
                  key={tab.id}
                  value={index}
                  data-testid={`jogging-tab-${tab.id}`}
                  aria-label={`jogging-tab-${tab.id}`}
                  id={`jogging-tab-${tab.id}`}
                  aria-controls={`jogging-tab-${tab.id}`}
                >
                  {store.showTabIcons && icon}
                  {label}
                </Tab>
              )
            })}
          </TabsList>
        </Tabs>
        {/* Current tab content */}
        <div className="relative flex grow flex-col overflow-x-hidden overflow-y-auto">
          {renderTabContent()}
        </div>
        {/* Overlay when jogging connection is blocked */}
        {store.blocked && <JoggingBlocked store={store} />}
      </div>
    )
  },
)

/** The icon of MUI's OpenWith, which @wandelbots/icons does not have */
function MoveIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-5"
      aria-hidden="true"
    >
      <path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z" />
    </svg>
  )
}

/** The icon of MUI's Share, which @wandelbots/icons does not have */
function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-5"
      aria-hidden="true"
    >
      <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z" />
    </svg>
  )
}

export default JoggingPanel
