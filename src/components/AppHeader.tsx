import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@wandelbots/hui"
import { ExpandMoreFilled } from "@wandelbots/icons/ExpandMoreFilled"
import { observer } from "mobx-react-lite"
import { type ReactNode, useState } from "react"
import { externalizeComponent } from "../externalizeComponent"
import { Text } from "../missing-in-hui/Text"

export type AppItem = {
  /** Unique identifier for the app */
  id: string
  /** Display name of the app */
  name: string
  /** Icon component to display */
  icon: ReactNode
  /** URL or callback to navigate to the app */
  href?: string
  /** Click handler for the app */
  onClick?: () => void
}

export type AppHeaderProps = {
  /** Current app icon */
  appIcon: ReactNode
  /** Current app name */
  appName: string
  /** List of other available apps */
  apps?: AppItem[]
  /** Callback when an app is selected */
  onAppSelect?: (app: AppItem) => void
  /** Disable the menu button */
  disabled?: boolean
  /** Classes of the header, added to its own */
  className?: string
}

/**
 * A top navigation header component that displays the current app and provides
 * a dropdown menu to navigate to other apps.
 */
export const AppHeader = externalizeComponent(
  observer((props: AppHeaderProps) => {
    const {
      appIcon,
      appName,
      apps = [],
      onAppSelect,
      disabled = false,
      className,
    } = props
    const [isMenuOpen, setIsMenuOpen] = useState(false)

    const handleAppSelect = (app: AppItem) => {
      setIsMenuOpen(false)

      if (app.onClick) {
        app.onClick()
      } else if (app.href) {
        window.location.href = app.href
      }

      onAppSelect?.(app)
    }

    return (
      <>
        <header
          className={cn(
            "box-border flex min-h-[62px] items-center bg-background px-6 text-foreground",
            className,
          )}
        >
          {/* App Icon */}
          <div className="mr-2 flex items-center">{appIcon}</div>

          {/* App Name and Dropdown */}
          <div className="flex grow items-center">
            <Text as="h1" variant="subtitle1">
              {appName}
            </Text>

            {/* Dropdown Button */}
            {apps.length > 0 && (
              <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <DropdownMenuTrigger
                  chevron={false}
                  disabled={disabled}
                  render={
                    <Button
                      variant="secondary"
                      size="icon-sm"
                      aria-label="switch app"
                      className="ml-2"
                    />
                  }
                >
                  <ExpandMoreFilled size={20} className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  sideOffset={8}
                  // Over the backdrop below
                  positionerClassName="z-[1300]"
                  className="min-w-[200px]"
                >
                  {apps.map((app) => (
                    <DropdownMenuItem
                      key={app.id}
                      onClick={() => handleAppSelect(app)}
                    >
                      <span className="flex items-center">{app.icon}</span>
                      {app.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        {/* Backdrop for blur effect */}
        {isMenuOpen && (
          <div
            aria-hidden
            className="fixed inset-0 z-[1299] bg-dialog-backdrop backdrop-blur-[4px]"
          />
        )}
      </>
    )
  }),
)

export default AppHeader
