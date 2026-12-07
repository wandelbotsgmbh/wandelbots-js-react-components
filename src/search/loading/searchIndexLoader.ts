import type { AppScope, NovaApp } from "../apps/novaApps"
import { type FetchFunction, JSON_REQUEST } from "../fetch"
import {
  checkSearchIndex,
  type SearchIndexProblem,
} from "../format/checkSearchIndex"
import type { SearchIndexEntry } from "../format/searchIndex"

/** The entries of the search index of each app, by the key of the app */
export type SearchIndexes = ReadonlyMap<string, readonly SearchIndexEntry[]>

/** How a `SearchIndexLoader` reads the files */
export interface SearchIndexLoaderOptions {
  /** `fetch`, or a function that adds what the server needs */
  readonly fetch: FetchFunction
  /** Reports a file with problems, once per app. Default: `console.warn`. */
  readonly warn?: (
    message: string,
    problems: readonly SearchIndexProblem[],
  ) => void
}

/** Reads the search indexes of the apps, and keeps the answers (`createSearchIndexLoader`) */
export interface SearchIndexLoader {
  /**
   * The entries of the search index of an app. It asks the address of the
   * app when it has no answer to keep (see `createSearchIndexLoader`). None
   * for an app without a search index.
   */
  entriesOf(app: NovaApp): Promise<readonly SearchIndexEntry[]>
  /**
   * The entries of each app of the list that has a search index, all at the
   * same time. `skipIndexOf`: the key of an app that is not asked, such as
   * Settings inside Settings, which has its own kinds of results.
   */
  load(
    apps: readonly NovaApp[],
    options?: { readonly skipIndexOf?: string },
  ): Promise<SearchIndexes>
}

/** How long the loader keeps "no file": an app can answer 404 while it starts */
const NO_FILE_KEPT_MS = 60_000

/** What an answer of an app means for the loader */
type Answer = "file" | "no file" | "failure"

interface KeptAnswer {
  readonly entries: Promise<readonly SearchIndexEntry[]>
  /** Until when "no file" is kept; none while the request runs, and for a file */
  until?: number
}

/**
 * Reads the search indexes of the apps, only when the caller asks: the UI
 * asks when the search opens. How long it keeps an answer:
 * - A file (JSON, status 200): until the page loads again. A JSON file with
 *   problems gives its correct entries, and one warning for the app.
 * - No file, without a warning: 404 or another status that is not OK, or an
 *   answer that is not JSON (some apps answer every address with their start
 *   page, status 200). It is kept for 60 seconds: an app can answer 404 while
 *   it starts.
 * - A failure, without a warning: a network error, a status 5xx, 401 or 403.
 *   It is not kept: the next call asks again.
 * Each kind gives no entries until a file comes.
 */
export function createSearchIndexLoader({
  fetch,
  warn = (message, problems) => console.warn(message, problems),
}: SearchIndexLoaderOptions): SearchIndexLoader {
  const answers = new Map<string, KeptAnswer>()

  const entriesOf = (app: NovaApp): Promise<readonly SearchIndexEntry[]> => {
    const url = app.searchIndexUrl
    if (url === undefined) return Promise.resolve([])
    const kept = answers.get(url)
    if (kept && (kept.until === undefined || Date.now() < kept.until)) {
      return kept.entries
    }
    const asked: KeptAnswer = {
      entries: readSearchIndex(fetch, url, app.scope, warn).then(
        ({ entries, answer }) => {
          if (answer === "failure") {
            if (answers.get(url) === asked) answers.delete(url)
          } else if (answer === "no file") {
            asked.until = Date.now() + NO_FILE_KEPT_MS
          }
          return entries
        },
      ),
    }
    answers.set(url, asked)
    return asked.entries
  }

  return {
    entriesOf,
    async load(apps, { skipIndexOf } = {}) {
      const withIndex = apps.filter(
        (app) => app.searchIndexUrl !== undefined && app.key !== skipIndexOf,
      )
      const entries = await Promise.all(withIndex.map(entriesOf))
      return new Map(
        withIndex.map((app, index) => [app.key, entries[index] ?? []]),
      )
    },
  }
}

/** An answer that can change at once: the server, the network or the login */
function isFailure(status: number): boolean {
  return status >= 500 || status === 401 || status === 403
}

async function readSearchIndex(
  fetch: FetchFunction,
  url: string,
  scope: AppScope,
  warn: NonNullable<SearchIndexLoaderOptions["warn"]>,
): Promise<{ entries: readonly SearchIndexEntry[]; answer: Answer }> {
  let text: string
  try {
    const response = await fetch(url, JSON_REQUEST)
    if (!response.ok) {
      return {
        entries: [],
        answer: isFailure(response.status) ? "failure" : "no file",
      }
    }
    // The start page of an app that answers every address with it
    if (response.headers.get("content-type")?.includes("html")) {
      return { entries: [], answer: "no file" }
    }
    text = await response.text()
  } catch {
    return { entries: [], answer: "failure" }
  }

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    // Also a start page, sent without its content type
    return { entries: [], answer: "no file" }
  }

  const { entries, problems } = checkSearchIndex(data, { scope })
  if (problems.length > 0) {
    const isWrongAsAWhole = problems[0]?.entry === undefined
    warn(
      isWrongAsAWhole
        ? `The search index ${url} does not follow the format: it gives no entries.`
        : `The search index ${url} has ${problems.length} wrong ${problems.length === 1 ? "entry" : "entries"}: they are left out.`,
      problems,
    )
  }
  return { entries, answer: "file" }
}
