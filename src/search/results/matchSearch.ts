/**
 * How well a search finds an item. One pure function for every kind of
 * result, so that a new kind is found by the same rules as the others.
 */

/**
 * A text that the search finds an item by besides its title, such as a
 * keyword. A term with a label shows in the row when the search found the
 * item by it, because the row does not show it otherwise: "IP address
 * 192.168.1.20".
 */
export type SearchTerm = string | LabelledTerm

/** A term that the row names when the search found the item by it */
export interface LabelledTerm {
  /** What the row shows in front of the value, such as "IP" */
  label: string
  /** What the search finds, such as "192.168.1.20" */
  value: string
}

/** What the search reads of an item */
export interface Searchable {
  /** What the row shows as its title */
  title: string
  /** Where the item is, such as its cell and its page. Only narrows a search. */
  path: readonly string[]
  /** What the search finds it by besides its title */
  terms: readonly SearchTerm[]
}

/** A part of a text: the index of its first letter and the index after it */
export type TextRange = readonly [start: number, end: number]

/** How well the search finds an item, and what the row marks */
export interface SearchMatch {
  /** The average of the points of the words of the search */
  score: number
  /** Where the words of the search are in the title, for the row to mark */
  titleRanges: TextRange[]
  /** The labelled term that the search found the item by, if the title does not show it */
  matchedTerm?: LabelledTerm
}

/** The points of a word of the search, by where it is found */
const POINTS = {
  wholeTitle: 100,
  titleStart: 90,
  titleWordStart: 75,
  /** Two or more letters */
  titlePart: 60,
  termEqual: 65,
  termStart: 55,
  termWordStart: 50,
  /** Three or more letters */
  termPart: 35,
  /** In a word of four or more letters, and not in a number */
  typo: 25,
  /** Only when another word of the search is found outside the path */
  path: 15,
} as const

/** Not the dot: an IP address is one word. */
const WORD = /[^\s_\-@/]+/g
const DIGIT = /\d/

/**
 * How well the search finds the item, or `null` when it does not find it.
 * Every word of the search has to be found. Upper and lower case and accents
 * do not matter, and a word of four or more letters may have one typo.
 */
export function matchSearch(
  query: string,
  item: Searchable,
): SearchMatch | null {
  const words = wordsOf(fold(query).text).map((word) => word.text)
  if (words.length === 0) return null

  const folded = foldItem(item)
  let total = 0
  let isFoundOutsidePath = false
  const ranges: TextRange[] = []
  let matchedTerm: LabelledTerm | undefined

  for (const word of words) {
    const match = matchWord(word, folded)
    if (!match) return null
    total += match.points
    isFoundOutsidePath ||= !match.isInPathOnly
    if (match.range) ranges.push(toWritten(match.range, folded.title.origin))
    matchedTerm ??= match.term
  }
  // The path alone finds nothing: every item of a cell has the cell in it.
  if (!isFoundOutsidePath) return null

  return {
    score: total / words.length,
    titleRanges: merge(ranges),
    matchedTerm,
  }
}

/** A text in lower case without accents, and where each letter was written */
interface Folded {
  text: string
  words: Word[]
  /**
   * For each letter of `text`, its index in the text as written, and the
   * length of the written text at the end.
   */
  origin: number[]
}

interface Word {
  text: string
  start: number
}

interface FoldedTerm extends Folded {
  term: SearchTerm
}

interface FoldedItem {
  title: Folded
  terms: FoldedTerm[]
  path: Folded[]
}

interface WordMatch {
  points: number
  /** Where the word is in the folded title */
  range?: TextRange
  term?: LabelledTerm
  isInPathOnly?: boolean
}

function foldItem(item: Searchable): FoldedItem {
  return {
    title: fold(item.title),
    terms: item.terms.map((term) => ({
      ...fold(typeof term === "string" ? term : term.value),
      term,
    })),
    path: item.path.map(fold),
  }
}

/**
 * Letter by letter, so that a marked part of the folded title can be found
 * in the title as written: "ä" folds to "a", and the invisible characters
 * that mark the AI texts while their highlighting is on fold to nothing.
 */
function fold(written: string): Folded {
  let text = ""
  const origin: number[] = []
  let index = 0
  for (const char of written) {
    const letters = char
      .normalize("NFD")
      .replace(/[\p{M}\p{Cf}]/gu, "")
      .toLowerCase()
    text += letters
    for (let i = 0; i < letters.length; i++) origin.push(index)
    index += char.length
  }
  origin.push(index)
  return { text, words: wordsOf(text), origin }
}

function wordsOf(text: string): Word[] {
  return Array.from(text.matchAll(WORD), (match) => ({
    text: match[0],
    start: match.index,
  }))
}

function matchWord(word: string, item: FoldedItem): WordMatch | null {
  const inTitle = matchTitle(word, item.title)
  const inTerms = matchTerms(word, item.terms)
  const titlePoints = inTitle?.points ?? 0
  const termPoints = inTerms?.points ?? 0

  if (inTitle && titlePoints >= termPoints) return inTitle
  if (inTerms) {
    return {
      points: termPoints,
      // The row marks the word in the title also when a term has more points
      range: inTitle?.range,
      term: typeof inTerms.term === "string" ? undefined : inTerms.term,
    }
  }

  const typo = matchTypo(word, item)
  if (typo) return typo
  if (matchesPath(word, item.path)) {
    return { points: POINTS.path, isInPathOnly: true }
  }
  return null
}

function matchTitle(word: string, title: Folded): WordMatch | null {
  if (title.text === word) {
    return { points: POINTS.wholeTitle, range: [0, word.length] }
  }
  if (title.text.startsWith(word)) {
    return { points: POINTS.titleStart, range: [0, word.length] }
  }
  const titleWord = title.words.find((w) => w.text.startsWith(word))
  if (titleWord) {
    return {
      points: POINTS.titleWordStart,
      range: [titleWord.start, titleWord.start + word.length],
    }
  }
  const at = word.length >= 2 ? title.text.indexOf(word) : -1
  if (at >= 0) {
    return { points: POINTS.titlePart, range: [at, at + word.length] }
  }
  return null
}

function matchTerms(
  word: string,
  terms: FoldedTerm[],
): { points: number; term: SearchTerm } | null {
  let best: { points: number; term: SearchTerm } | null = null
  for (const term of terms) {
    const points = termPoints(word, term)
    if (points > (best?.points ?? 0)) best = { points, term: term.term }
  }
  return best
}

function termPoints(word: string, term: Folded): number {
  if (term.text === word) return POINTS.termEqual
  if (term.text.startsWith(word)) return POINTS.termStart
  if (term.words.some((w) => w.text.startsWith(word))) {
    return POINTS.termWordStart
  }
  if (word.length >= 3 && term.text.includes(word)) return POINTS.termPart
  return 0
}

/** One typo in a word of the title or of a term, the whole word marked */
function matchTypo(word: string, item: FoldedItem): WordMatch | null {
  if (word.length < 4 || DIGIT.test(word)) return null

  const titleWord = item.title.words.find((w) => hasOneTypo(word, w.text))
  if (titleWord) {
    return {
      points: POINTS.typo,
      range: [titleWord.start, titleWord.start + titleWord.text.length],
    }
  }
  const isInTerm = item.terms.some((term) =>
    term.words.some((w) => hasOneTypo(word, w.text)),
  )
  return isInTerm ? { points: POINTS.typo } : null
}

/**
 * The word, or the start of a longer one while it is typed, with one typo.
 * At the start of a longer word, only a letter wrong, swapped or missing:
 * without one of its letters, almost every word of four letters is the start
 * of some other word.
 */
function hasOneTypo(word: string, candidate: string): boolean {
  if (DIGIT.test(candidate)) return false
  if (isOneEditAway(word, candidate)) return true
  return [word.length, word.length + 1].some(
    (length) =>
      length < candidate.length &&
      isOneEditAway(word, candidate.slice(0, length)),
  )
}

/**
 * One letter wrong, missing or too many, or two neighbours swapped:
 * "upadte" is "update".
 */
function isOneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) {
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2))
    )
  }
  return a.length > b.length
    ? a.slice(i + 1) === b.slice(i)
    : a.slice(i) === b.slice(i + 1)
}

function matchesPath(word: string, path: Folded[]): boolean {
  return path.some(
    (segment) =>
      segment.words.some((w) => w.text.startsWith(word)) ||
      (word.length >= 2 && segment.text.includes(word)),
  )
}

/** A range of the folded title in the title as written */
function toWritten([start, end]: TextRange, origin: number[]): TextRange {
  return [origin[start] ?? start, origin[end] ?? end]
}

function merge(ranges: TextRange[]): TextRange[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      merged.push([start, end])
    }
  }
  return merged
}
