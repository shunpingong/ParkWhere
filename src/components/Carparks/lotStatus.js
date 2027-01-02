const GREEN = "#157a3c";
const RED = "#c02626";
const GREY = "#56607a";

const MAX_AGE = 30 * 60 * 1000; // milliseconds

/**
 * Works out what the card and the pin say about the free lots of a car park.
 * @function lotStatus
 * @param {Object} [carPark] - The car park from the newest data, if it is there.
 * @param {number} now - The time to compare the age of the count with.
 * @returns {Object} The colour, and with a count also free, total, percent and
 * word. Without a count, or with one that is too old, there is only the colour.
 */
export function lotStatus(carPark, now) {
  const free = parseInt(carPark?.availableLots, 10);
  const total = parseInt(carPark?.totalLots, 10);
  const isFresh = now - carPark?.countedAt <= MAX_AGE;
  if (!(isFresh && free >= 0 && total > 0)) {
    return { color: GREY };
  }
  const percent = Math.round((free / total) * 100);
  const low = percent < 10;
  const word = free === 0 ? "Full" : low ? "Almost full" : "Free now";
  return { free, total, percent, word, color: low ? RED : GREEN };
}
