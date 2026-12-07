/**
 * Whether the object has the key as its own property, not as a property of
 * every object such as "constructor". The same as `Object.hasOwn`, which the
 * `lib` of this repo (es2020) does not have.
 */
export function hasOwn(object: object, key: PropertyKey): boolean {
  return Object.getOwnPropertyDescriptor(object, key) !== undefined
}
