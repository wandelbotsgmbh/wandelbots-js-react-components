# The system search and the header (`/search`)

The search and the header are experimental: their API and their look can still change.

The system-wide search and the header of the NOVA apps, for apps with React and HUI (`@wandelbots/hui`). Every NOVA app can offer its pages, actions and searches to the search with one file, `search-index.json`. The search reads these files, makes the results and shows them in a search field. The header shows the app menu with the apps that the user may open, and the search field.

```ts
import {
  NovaHeader,
  NovaSearchField,
} from "@wandelbots/wandelbots-js-react-components/search"
```

- **Dependencies:** the peer dependencies of the library, see [Install](../../README.md#install). The icons come from `@wandelbots/icons`. It is not in `.` and not in `/core`.
- **Plain style:** HUI's parts and Tailwind classes with the variables of HUI's CSS (dark only, as HUI). The app imports the CSS files, see [Install](../../README.md#install).
- **Texts** in English and German, in the translations of the library: see [The language](#the-language).
- Nothing in the search starts an action: a result is only a link.

## The format

[`search-index.v1.schema.json`](search-index.v1.schema.json) (JSON Schema 2020-12) is the only source of the format. The library exports it:

```ts
import schema from "@wandelbots/wandelbots-js-react-components/search-index.v1.schema.json"
```

Every app serves the file in its root: an installed app at `/<cell>/<app>/search-index.json`, Robot Pad at `/<cell>/robot-pad/search-index.json`, Settings at `/settings/search-index.json`. An app without the file has no entries.

```json
{
  "version": 1,
  "entries": [
    {
      "id": "jog",
      "kind": "action",
      "for": "motion-group",
      "title": { "en": "Jog", "de": "Verfahren" },
      "keywords": { "en": ["jogging", "move"], "de": ["joggen", "bewegen"] },
      "link": "?motionGroup={motionGroup}",
      "capability": "can_operate_controllers"
    }
  ]
}
```

The file of Settings has the details page of each robot controller and the backup card of each cell:

```json
{
  "version": 1,
  "entries": [
    {
      "id": "controller",
      "kind": "details",
      "for": "controller",
      "title": { "en": "Robot controller", "de": "Robotersteuerung" },
      "keywords": { "en": ["robot"], "de": ["Roboter"] },
      "link": "cells/{cell}/robots/{controller}"
    },
    {
      "id": "backup",
      "kind": "page",
      "for": "cell",
      "title": { "en": "Configuration backup", "de": "Konfigurationssicherung" },
      "keywords": { "en": ["export", "import", "restore"] },
      "link": "cells/{cell}/settings#backup"
    }
  ]
}
```

- `kind`:
  - `page`: a page or a card of the app. With `for`, a page or a card of each thing, such as the backup of each cell: the row shows the title of the entry and the thing in its path, in the group "Pages".
  - `details`: the page of a thing itself: a cell, a robot controller, a motion group or a TCP. It needs a `for`. The row shows the name of the thing as its title, in the group of the thing, such as "Robot controllers". The title of the entry is a search word.
  - `action`: opens what a button of the app opens; the page decides whether it can do it. With `for`, the row shows the thing in its path.
  - `search`: gives the text of the user to the app. It shows when the first word of the search matches one of its keywords, and more words follow: "myapp gripper" shows "Search in My App: gripper", and "gripper" fills `{query}`. Its title does not count ("search gripper" does not show it), so a `search` entry needs keywords: at least one language, each with at least one word.
- `for`: one result per `cell`, `controller`, `motion-group` or `tcp`. Without it: one result per app, or per cell for an app in a cell. The name of a thing finds its `details` page. For a `page` or an `action`, the words of the thing only narrow the search: "backup welding" finds the backup of the cell "welding"; "welding" alone finds the details page of the cell.
- `title`: the text per language. `en` is required; a missing language shows `en`.
- `keywords`: words per language. The search finds an entry by the keywords of every language.
- `link`: relative to the app, and it stays inside the app. Placeholders: `{cell}`, `{controller}`, `{motionGroup}`, `{tcp}`, `{query}`, each filled URL-encoded.
- `capability`: the result shows only for a user with this capability, in the cell of the result.
- `icon`: the name of an icon of `@wandelbots/icons` in `ENTRY_ICONS`. Another name shows the icon of the group.
- Limits: at most 500 entries. An `id` has 1 to 100 small letters, digits, `.`, `_` or `-`, and starts with a letter or a digit. A title has 1 to 200 characters per language. At most 50 keywords per language, each of 1 to 100 characters. A link has at most 2000 characters.

How the search treats a file:

- A wrong entry is left out. A file that is wrong as a whole gives no entries. Each app with such a file gives one warning in the console.
- An `id` is unique in the file: a later entry with the same id is left out.
- In the file of a system app, `{cell}` needs a `for`.
- An answer that is not OK (such as 404), or an answer that is not JSON (such as the start page of an app), means "no file", without a warning. The search asks again after 60 seconds: an app can answer 404 while it starts.
- A network error, a status 5xx, 401 or 403 is a failed request, without a warning. The search asks again the next time that it opens.
- A file stays until the page loads again.
- A link that would leave the app as a browser reads it (also an encoded `%2e%2e`) gives no result.

## The header with the search

```tsx
import type { Nova } from "@wandelbots/nova-js/v2"
import {
  loadNovaThings,
  NovaHeader,
  NovaSearchField,
  type NovaSession,
  useNovaApps,
} from "@wandelbots/wandelbots-js-react-components/search"
import { useRouter } from "next/navigation"

// From the app: its NOVA client, the session of the user
// (GET /api/v2/session), the cells and their installed apps
// (installedAppsFromNats), and its own parts for the right side
declare const nova: Nova
declare const session: NovaSession
declare const cells: { name: string }[]
declare const installedApps: Record<string, { name: string }[]>
declare function ServoToggle(): React.JSX.Element

const loadThings = () => loadNovaThings({ nova })

export function RobotPadHeader() {
  const router = useRouter()
  const apps = useNovaApps({ cells, installedApps, session })
  const common = {
    apps,
    currentApp: "cell/robot-pad",
    // Next.js adds its base path itself
    onNavigate: (_href: string, pathInApp: string) => router.push(pathInApp),
  }
  return (
    <NovaHeader
      {...common}
      search={
        <NovaSearchField
          {...common}
          session={session}
          currentCell="cell"
          loadThings={loadThings}
        />
      }
      end={<ServoToggle />}
    />
  )
}
```

- `useNovaApps` gives the apps that the user may open (`novaApps`). The header and the search use the same list. NOVA has no right "may use this app" yet, so the rules are fixed (`canAccessApp`): an installed app is in the list, and its entries show in the search, only for a user with `can_manage_apps` in its cell.
- The header shows the icon and the name of the current app on the left; they open the app menu: the homescreen, the system apps, then the apps of each cell, with the name of the cell as a heading when there is more than one cell. The current app is marked. `search` is the middle, `end` the right. An app without a search field leaves `search` out.
- A user can be in an app that is not in the list, such as an operator in an installed app. Then the app gives `appName` and `appIcon`. Without both, the button shows "Apps".
- The search reads the search indexes only when its list opens: a file once per page load, "no file" again after 60 seconds, a failed request again the next time. It reads the things with `loadThings` each time it opens, or takes `things` from an app that has them.
- `loadNovaThings({ nova })` reads the cells, robot controllers, motion groups and TCPs through the REST API of the instance. `nova` is the NOVA client of the app (it reads only the URL and the access token) or the URL of the instance. It asks with `fetch`, not with the NOVA client of the library: that client renews the login, or leaves or reloads the page, on some 401, 403 and 503 answers, and the search only leaves out what the user may not read.
- A URL sends no token, also when the NOVA client of the library would take the token of an earlier login from the browser storage: a cloud instance needs the client of the app. The search renews no login: with an expired token, it shows no cells, robot controllers, motion groups and TCPs until the app renews its login.
- Render the parts only in the browser, not on a server (in Next.js, also a client component renders on the server). On a server, the language is the one of the server, so the first render in the browser can differ.

## Opening a result

- A link of the current app: `onNavigate(href, pathInApp)`, when the app gives it, such as `router.push` of Next.js.
- A link of another app: a normal page load in the same tab.
- `openInNewTab` (Documentation): a new tab.
- The `onOpen` of an item of the app runs right before the link opens.

## The app's own items (the kinds of the Settings search)

```tsx
import {
  DEFAULT_SEARCH_GROUPS,
  type NovaSearchItem,
  NovaSearchField,
} from "@wandelbots/wandelbots-js-react-components/search"

const robot: NovaSearchItem = {
  key: "robots:cell/ur10e",
  group: "robots",
  title: "ur10e",
  path: ["cell"],
  details: ["Universal Robots", "UR10e"],
  terms: ["Universal Robots", { label: "IP", value: "192.168.1.20" }],
  href: "/settings/cells/cell/robots/ur10e",
  cell: "cell",
  ui: {
    icon: <RobotIcon />,
    status: { color: "success", text: "Connected" },
    onOpen: () => selectMotionGroup("0@ur10e"),
  },
}

<NovaSearchField
  apps={apps}
  session={session}
  currentApp="settings"
  things={things}
  // Settings shows its own kinds, not its search index
  skipIndexOf="settings"
  local={{ items: [robot], itemsWithoutQuery: needsAttention, isLoading }}
  groups={[
    { id: "needs-attention", label: { en: "Needs attention", de: "Handlungsbedarf" }, iconTone: "warning" },
    ...DEFAULT_SEARCH_GROUPS,
    { id: "robots", label: { en: "Robots", de: "Roboter" }, icon: <RobotIcon /> },
  ]}
  // The own items load only while the list is open
  open={isOpen}
  onOpenChange={setIsOpen}
  placement="right-start"
  listWidth={500}
/>
```

- An item of the app is a `SearchItem` with `ui`: a React icon, the tone of its icon tile, a status chip in a color of HUI's status chips (`Chip` of `@wandelbots/hui`), a short text on the right, and `onOpen`. Without an `appKey`, it is an item of the current app: it comes first among equal scores, and its row shows no app name.
- `groups`: the groups in their order, with the app's own kinds. A core kind takes what its definition leaves out (label, icon, tone) from the library.
- The rows of other apps show the name of their app.

## The language

The texts of the search and the header are in English and German, in the translations of the library. The texts of the search indexes (the titles, the names of the apps) are in the same language; a missing language shows the English text. The search finds an entry by the keywords of every language.

The language is the language of the library's `i18n`, which `/search` exports (the same object as `i18n` of `/core`). At the start, it is the language of the browser. To change it:

```ts
import { i18n } from "@wandelbots/wandelbots-js-react-components/search"

await i18n.changeLanguage("de")
```

The search field, the header and `useNovaSearch` show the new language at once. `useNovaSearch` uses the library's `i18n` also when the app has an i18n of its own.

## An app on localhost

The search reads the files of the other apps (their `search-index.json` and their icons) from the host of the page. The instance sends no CORS headers for these files. So an app that runs on localhost forwards these addresses to the instance, as the playground of this repo does (`playground/vite.config.ts`): `/api`, the system apps (`/settings`, `/store`, `/docs`), the apps of each cell (`/<cell>/…`), the icons of NOVA's own apps (`/img/app_icons`) and the files of NovaDeck (`/_next`). `origin` of `novaApps` and `useNovaApps` puts the address of the instance in front of the addresses of the apps; a browser reads them only when the instance allows it.

## The API

The parts with React:

- `NovaSearchField`: the field and its result list. Keys: Up and Down move the selection, Enter opens, Esc clears the field and then closes the list. Ctrl+K (Cmd+K on macOS) and / lead to it from every page. `ref` gives `focusAndOpen()`, for an app that opens the search from a button.
- `NovaHeader`: the header with the app menu.
- `useNovaApps(options)`: the apps that the user may open, for the header and the search.
- `useNovaSearch(options)`: the results in groups and `isLoading`, for an app with its own UI.
- `useSearchShortcut(open)`: Ctrl+K and /, for an app that opens the search itself (`shortcut={false}` on the field).
- `DEFAULT_SEARCH_GROUPS`: the groups of the core kinds with their icons: pages (also a `page` with `for`), actions, cells, robot controllers, motion groups and TCPs (the `details` pages of the things), searches in apps.
- `ENTRY_ICONS`: the icons that the `icon` of an entry can name.

The format:

- `checkSearchIndex(data, { scope })`: the correct entries and one problem for each wrong entry, or no entries and one problem for a wrong file.
- Types: `SearchIndex`, `SearchIndexEntry`, `LanguageText`, `LanguageWords`, `SearchEntryKind`, `SearchEntryFor`; constants `SEARCH_INDEX_FILE`, `SEARCH_INDEX_VERSION`, `LINK_PLACEHOLDERS`.
- `fillLink(link, values)`, `appLink(app, link, values)`: the address of a link, with its placeholders filled.
- `textIn(text, language)`, `wordsOfAllLanguages(words)`.

The apps and the rights:

- `novaApps({ cells, installedApps, session, origin, adjust })`: the apps that the user may open. `adjust` changes the list before the rights are checked (NovaDeck adds Workspaces behind its flag).
- `installedAppsFromNats(bySubject)`: the installed apps of each cell, from the NATS subjects `nova.v2.cells.<cell>.apps.<app>`.
- `appOfDefinition(definition, { cell, origin })`, `installedApp(cell, app)`, `canOpenApp(session, app)`; the definitions `NOVA_SYSTEM_APPS`, `NOVA_CELL_APPS`, `WORKSPACES_APP` and each app on its own.
- `hasCapability`, `hasCapabilityForAnyResource`, `canAccessApp`, `isAssignedToCell`, `Capability`: the rights, moved from NovaDeck. A session with `session_id` "default" (no authorization) has every right.

Reading:

- `createSearchIndexLoader({ fetch, warn })`: `load(apps, { skipIndexOf })` asks each app that it has no answer for, and keeps the answers: a file until the page loads again, "no file" for 60 seconds, a failed request not. `entriesOf(app)` asks one app.
- `loadNovaThings({ nova, cells })`: the NOVA things in 1 + C + R + M requests (the list of cells, each cell, each robot controller, each motion group). `manufacturerLabel(configuration)`.

The results:

- `searchItems({ apps, indexes, things, session, language, skipIndexOf })`: the items of the search indexes, with the texts in `language`. The entries of an app that the user may not open never show, also when `apps` has the app.
- `findSearchResults(query, items, order)`: the results, the best first; `groupSearchResults` gives them in groups by kind; `groupsWithoutQuery(items, order)` for an empty field.
- `order`: `currentApp` and `currentCell` come first among equal scores, then the groups in `groupOrder` (default `SEARCH_GROUPS`).
- `matchSearch(query, item)`: the matcher, moved from NovaDeck.
- `readRecentSearches(storage, options)`, `addRecentSearch(storage, query, options)`. The search field keeps them in the `localStorage` of the browser (`nova-recent-searches`, shared by all NOVA apps on one host). A browser that refuses the storage has no recent searches; the search works.

## Example without the parts

An app with its own UI uses the logic directly:

```ts
import {
  createSearchIndexLoader,
  findSearchResults,
  i18n,
  loadNovaThings,
  type NovaSession,
  novaApps,
  searchItems,
} from "@wandelbots/wandelbots-js-react-components/search"
import type { Nova } from "@wandelbots/nova-js/v2"

// From the app: its NOVA client, and the session of the user
// (GET /api/v2/session)
declare const nova: Nova
declare const session: NovaSession

// One loader for the page: it keeps the answers, a file until the page loads again
const loader = createSearchIndexLoader({ fetch })

/** When the search opens: what it can find */
async function openSearch() {
  const things = await loadNovaThings({ nova })
  const apps = novaApps({
    cells: things.cells,
    installedApps: things.installedApps,
    session,
  })
  const indexes = await loader.load(apps)
  return searchItems({
    apps,
    indexes,
    things,
    session,
    language: i18n.language,
  })
}

// While the user types
const items = await openSearch()
const results = findSearchResults("jog ur10e", items, {
  currentApp: "cell/robot-pad",
  currentCell: "cell",
})
// results[0].item: { title: "Jog", path: ["0@ur10e"], appName: "Robot Pad",
//   href: "/cell/robot-pad/?motionGroup=0%40ur10e", ... }
// (with one cell, the path shows no cell name)
```

The test `readmeExample.test.ts` runs this flow against a fake NOVA instance.
