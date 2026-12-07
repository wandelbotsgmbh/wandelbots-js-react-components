import { SCHEMA_RULES } from "./format/checkSearchIndex"
import type { LinkPlaceholder } from "./format/searchIndex"

/** The values of the placeholders of a link, as written: the link encodes them */
export type LinkValues = Readonly<Partial<Record<LinkPlaceholder, string>>>

const PLACEHOLDER = /\{(cell|controller|motionGroup|tcp|query)\}/g
const LINK = new RegExp(SCHEMA_RULES.linkPattern, "u")

/**
 * The link with its placeholders filled, each value URL-encoded. One pass:
 * a value never fills a placeholder in another value. Other text in braces
 * stays as it is. `undefined` when the link needs a value that is not given,
 * or when a value would leave its place in the link: an empty value, "." or
 * "..".
 */
export function fillLink(link: string, values: LinkValues): string | undefined {
  return fill(link, values, false)
}

/**
 * The address that a link of an app leads to: the base URL of the app (with
 * its slash at the end) and the filled link. `undefined` when the link breaks
 * a rule of the schema (it has to stay inside the app: no scheme, no "/" at
 * the start, no "..", no spaces or backslashes), or when `fillLink` says so.
 */
export function appLink(
  app: { readonly baseUrl: string },
  link: string,
  values: LinkValues,
): string | undefined {
  return linkOfApp(app, link, values, false)
}

/**
 * As `appLink`, but `{query}` stays in the address: a `search` entry gets
 * the text of the user only when the user types it.
 */
export function appLinkExceptQuery(
  app: { readonly baseUrl: string },
  link: string,
  values: LinkValues,
): string | undefined {
  return linkOfApp(app, link, values, true)
}

/** Fills `{query}` in an address that `appLinkExceptQuery` made */
export function fillQuery(href: string, query: string): string | undefined {
  return fill(href, { query }, false)
}

function linkOfApp(
  app: { readonly baseUrl: string },
  link: string,
  values: LinkValues,
  keepQuery: boolean,
): string | undefined {
  if (!LINK.test(link)) return undefined
  const filled = fill(link, values, keepQuery)
  if (filled === undefined) return undefined
  const href = app.baseUrl + filled
  return staysInApp(app.baseUrl, href) ? href : undefined
}

/** Any origin: only the path matters */
const SOME_ORIGIN = "http://nova.invalid"

/**
 * Whether the address stays below the base URL of the app as a browser reads
 * it. The pattern of the schema forbids "..", but a browser also reads an
 * encoded "%2e%2e" as "..".
 */
function staysInApp(baseUrl: string, href: string): boolean {
  try {
    const base = new URL(baseUrl, SOME_ORIGIN)
    const target = new URL(href, SOME_ORIGIN)
    return (
      target.origin === base.origin && target.pathname.startsWith(base.pathname)
    )
  } catch {
    return false
  }
}

function fill(
  link: string,
  values: LinkValues,
  keepQuery: boolean,
): string | undefined {
  let isComplete = true
  const filled = link.replace(
    PLACEHOLDER,
    (placeholder, name: LinkPlaceholder) => {
      if (keepQuery && name === "query") return placeholder
      const value = values[name]
      if (
        value === undefined ||
        value === "" ||
        value === "." ||
        value === ".."
      ) {
        isComplete = false
        return placeholder
      }
      return encodeURIComponent(value)
    },
  )
  return isComplete ? filled : undefined
}
