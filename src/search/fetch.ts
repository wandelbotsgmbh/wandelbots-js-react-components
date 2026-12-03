/**
 * What the package needs of `fetch`. The global `fetch` fits, or a function
 * that adds the token of the user.
 */
export type FetchFunction = (
  url: string,
  init?: { readonly headers?: Readonly<Record<string, string>> },
) => Promise<FetchResponse>

/** What the package reads of an answer: a `Response` fits */
export interface FetchResponse {
  /** Whether the status is 200 to 299 */
  readonly ok: boolean
  /** The HTTP status, such as 404 */
  readonly status: number
  /** The headers of the answer, such as its content type */
  readonly headers: { get(name: string): string | null }
  /** The body of the answer as text */
  text(): Promise<string>
}

/** Asks for JSON: some servers answer an unknown address with JSON then, not with their start page. */
export const JSON_REQUEST = { headers: { Accept: "application/json" } } as const
