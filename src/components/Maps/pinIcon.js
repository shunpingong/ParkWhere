const toIcon = (svg, width, height, tipY) => ({
  url: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg}</svg>`
  )}`,
  scaledSize: new window.google.maps.Size(width, height),
  anchor: new window.google.maps.Point(width / 2, tipY),
});

const HEART = `<g id="heart"><circle cx="53" cy="10" r="9" fill="#fff" stroke="#c25700" stroke-width="1.5"/><path transform="translate(47 4) scale(.5)" fill="#c25700" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></g>`;

/**
 * Draws the pin of a car park. Every pin has the same size, with room for the
 * heart, so a heart does not move the tip.
 * @function pinIcon
 * @param {Object} status - The result of lotStatus.
 * @param {boolean} favourite - Whether the pin has a heart.
 * @param {boolean} chosen - Whether the pin is filled.
 * @returns {Object} A Google Maps icon.
 */
export function pinIcon({ free, color }, favourite, chosen) {
  return toIcon(
    `<path d="M20 9h24a11 11 0 0 1 11 11v6a11 11 0 0 1-11 11h-5l-7 9-7-9h-5a11 11 0 0 1-11-11v-6a11 11 0 0 1 11-11z" fill="${chosen ? color : "#fff"}" stroke="${color}" stroke-width="2"/>` +
      `<text x="32" y="28" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="${chosen ? "#fff" : color}">${free ?? "P"}</text>` +
      (favourite ? HEART : ""),
    64,
    48,
    47
  );
}

/**
 * Draws the dot at the centre of the search.
 * @function centreIcon
 * @returns {Object} A Google Maps icon.
 */
export const centreIcon = () =>
  toIcon(
    `<circle cx="18" cy="18" r="18" fill="#2f6bff" fill-opacity=".2"/><circle cx="18" cy="18" r="8" fill="#2f6bff" stroke="#fff" stroke-width="3"/>`,
    36,
    36,
    18
  );
