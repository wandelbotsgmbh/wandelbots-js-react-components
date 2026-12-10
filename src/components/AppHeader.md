# AppHeader Component

A navigation header component that displays the current application's icon and name, with an optional dropdown menu for switching between different applications.

## Features

- **App Branding**: Displays the current app's icon and name with custom typography
- **App Switching**: Dropdown menu with blur backdrop for navigating to other apps
- **Design System**: a `<header>` with HUI's `DropdownMenu` and `Button` (`@wandelbots/hui`)
- **Accessibility**: Proper ARIA labels and keyboard navigation
- **Flexible Navigation**: Supports both URL navigation and custom click handlers

## Usage

```tsx
import {
  AppHeader,
  type AppItem,
} from "@wandelbots/wandelbots-js-react-components/core"
import { AccountCircleFilled } from "@wandelbots/icons/AccountCircleFilled"
import { HomeFilled } from "@wandelbots/icons/HomeFilled"
import { SettingsFilled } from "@wandelbots/icons/SettingsFilled"

const apps: AppItem[] = [
  {
    id: "dashboard",
    name: "Dashboard",
    icon: <HomeFilled />,
    href: "/dashboard",
  },
  {
    id: "settings",
    name: "Settings",
    icon: <SettingsFilled />,
    onClick: () => navigateToSettings(),
  },
]

function MyApp() {
  return (
    <AppHeader
      appIcon={<AccountCircleFilled />}
      appName="Robot Control Studio"
      apps={apps}
      onAppSelect={(app) => console.log("Selected:", app.name)}
    />
  )
}
```

## Props

### AppHeaderProps

- **appIcon** (`ReactNode`): Icon component for the current application
- **appName** (`string`): Display name of the current application
- **apps** (`AppItem[]`, optional): Array of available apps for the dropdown menu
- **onAppSelect** (`(app: AppItem) => void`, optional): Callback when an app is selected
- **disabled** (`boolean`, optional): Disables the menu button
- **className** (`string`, optional): Classes of the header, added to its own (for example Tailwind classes)

### AppItem

- **id** (`string`): Unique identifier for the app
- **name** (`string`): Display name of the app
- **icon** (`ReactNode`): Icon component to display
- **href** (`string`, optional): URL to navigate to
- **onClick** (`() => void`, optional): Custom click handler

## Styling

- The name: an `h1` in the text style `subtitle1` (16px, weight 500)
- The menu button: HUI's `Button` (`secondary`, `icon-sm`) with the icon `ExpandMoreFilled` of `@wandelbots/icons`
- The menu: HUI's `DropdownMenu`
- The parts need the CSS of HUI and of the library (see Install in the README)

## Behavior

- When apps are provided, a dropdown arrow appears on the right side
- Clicking the arrow opens a menu with available apps
- The background blurs when the menu is open to focus attention
- Apps can navigate via URL (`href`) or custom handler (`onClick`)
- The menu closes automatically when an app is selected or when clicking outside
