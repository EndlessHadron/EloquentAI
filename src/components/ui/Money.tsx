/**
 * A dollar amount in the browser's number format.
 *
 * The "$" and the digits are two separate text nodes, as in the reference. Browsers space
 * glyphs within one text node, so a single "$1,681" string sits a fraction of a pixel
 * differently at large font sizes.
 */
export function Money({ value }: { value: number }) {
  return <>${value.toLocaleString()}</>
}
