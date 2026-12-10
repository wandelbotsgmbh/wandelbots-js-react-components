// The system-wide search and the header of the NOVA apps: the export `/search`.
// For apps with React and HUI (@wandelbots/hui).

// The format: search-index.json, version 1
export {
  checkSearchIndex,
  type SearchIndexCheck,
  type SearchIndexCheckOptions,
  type SearchIndexProblem,
} from "./format/checkSearchIndex"
export {
  type DetailsEntry,
  LINK_PLACEHOLDERS,
  type LanguageCode,
  type LanguageText,
  type LanguageWords,
  type LinkPlaceholder,
  type PageOrActionEntry,
  SEARCH_INDEX_FILE,
  SEARCH_INDEX_VERSION,
  type SearchEntryFields,
  type SearchEntryFor,
  type SearchEntryKind,
  type SearchIndex,
  type SearchIndexEntry,
  type SearchKindEntry,
} from "./format/searchIndex"
export { appLink, fillLink, type LinkValues } from "./links"
export { textIn, wordsOfAllLanguages } from "./texts"

// The apps and the rights
export {
  APP_STORE_APP,
  type AppScope,
  appOfDefinition,
  canOpenApp,
  DOCUMENTATION_APP,
  type InstalledApp,
  installedApp,
  installedAppsFromNats,
  NOVA_API_APP,
  NOVA_CELL_APPS,
  NOVA_SYSTEM_APPS,
  type NovaApp,
  type NovaAppDefinition,
  type NovaAppsOptions,
  novaApps,
  ROBOT_PAD_APP,
  SETTINGS_APP,
  SIGNALS_APP,
  WORKSPACES_APP,
} from "./apps/novaApps"
export {
  BASE_AVAILABLE_APPS,
  type CapabilityEntry,
  canAccessApp,
  hasCapability,
  hasCapabilityForAnyResource,
  isAssignedToCell,
  type NovaSession,
  type PermissionApp,
} from "./rights/appAccess"
export { Capability, type CapabilityName } from "./rights/capabilities"

// Reading the search indexes
export type { FetchFunction, FetchResponse } from "./fetch"
export {
  createSearchIndexLoader,
  type SearchIndexes,
  type SearchIndexLoader,
  type SearchIndexLoaderOptions,
} from "./loading/searchIndexLoader"

// The NOVA things
export type { NovaConnection } from "../lib/novaConnection"
export {
  type LoadedNovaThings,
  type LoadNovaThingsOptions,
  loadNovaThings,
  manufacturerLabel,
} from "./things/loadNovaThings"
export type {
  NovaCell,
  NovaController,
  NovaMotionGroup,
  NovaTcp,
  NovaThings,
} from "./things/novaThings"

// The results, the matcher and the order
export {
  type LabelledTerm,
  matchSearch,
  type Searchable,
  type SearchMatch,
  type SearchTerm,
  type TextRange,
} from "./results/matchSearch"
export {
  addRecentSearch,
  type RecentSearchesOptions,
  type RecentSearchesStorage,
  readRecentSearches,
} from "./results/recentSearches"
export { type SearchItemsOptions, searchItems } from "./results/searchItems"
export {
  findSearchResults,
  groupSearchResults,
  groupsWithoutQuery,
} from "./results/searchResults"
export {
  type EntrySearchItem,
  SEARCH_GROUPS,
  type SearchGroup,
  type SearchGroupId,
  type SearchItem,
  type SearchOrder,
  type SearchResult,
} from "./results/searchTypes"

// The app list for the header and the search
export { useNovaApps } from "./apps/useNovaApps"

// The header
export {
  NovaHeader,
  type NovaHeaderPosition,
  type NovaHeaderProps,
} from "./header/NovaHeader"

// The icons that the entries of a search index can name
export { ENTRY_ICONS, type IconComponent } from "./icons"

// Opening a result
export type { NavigateFunction } from "./openLink"

// The search field
export {
  NovaSearchField,
  type NovaSearchFieldHandle,
  type NovaSearchFieldProps,
} from "./field/NovaSearchField"
export { DEFAULT_SEARCH_GROUPS } from "./field/searchGroups"
export type {
  LocalSearchItems,
  NovaSearchItem,
  SearchGroupDefinition,
  SearchIconTone,
  SearchItemStatus,
  SearchItemUi,
  SearchStatusColor,
} from "./field/searchItemTypes"
export {
  type NovaSearch,
  type NovaSearchOptions,
  type UseNovaSearchOptions,
  useNovaSearch,
} from "./field/useNovaSearch"
export { useSearchShortcut } from "./field/useSearchShortcut"

// The language of the texts: the library's i18n, also exported by `/core`
export { i18n } from "../i18n/config"
