import axios from "axios";
import { SVY21 } from "../components/Maps/svy21";

const SERVER = "https://server-delta-opal-43.vercel.app";

let places; // the one question for the addresses, which do not change

/**
 * @function getPlaces - Asks for the addresses once per visit.
 * @returns {Promise<Map>} The address and position by carpark number.
 */
function getPlaces() {
  places ??= axios
    .get(`${SERVER}/carpark-address`)
    .then(({ data }) => {
      const cv = new SVY21();
      return new Map(
        data.map((item) => {
          const { lat, lon } = cv.computeLatLon(item.y_coord, item.x_coord);
          return [item.car_park_no, { address: item.address, lat, lng: lon }];
        })
      );
    })
    .catch((error) => {
      places = undefined; // ask again next time
      throw error;
    });
  return places;
}

/**
 * @function readCount - Reads the lots for cars from one entry of the API.
 * @returns {Object} The count, with null for the lots if none are for cars. The
 * time is 0, so always too old, if it cannot be read.
 */
function readCount(item) {
  const cars = item.carpark_info.find(({ lot_type }) => lot_type === "C");
  return {
    availableLots: cars?.lots_available ?? null, // Firebase cannot save undefined
    totalLots: cars?.total_lots ?? null,
    // The API sends Singapore time without saying so.
    countedAt: Date.parse(`${item.update_datetime}+08:00`) || 0,
  };
}

// The API can send a number twice, and the newer entry may have no lots for cars.
const isBetter = (count, known) =>
  (count.totalLots !== null) === (known.totalLots !== null)
    ? count.countedAt > known.countedAt
    : count.totalLots !== null;

/**
 * @function CarparkData - Fetches carpark data from the API.
 * @returns {Promise<Array|undefined>} Array of carpark data objects, one for
 * each number, or undefined if the API fails.
 */
async function CarparkData() {
  try {
    const [{ data }, placeOf] = await Promise.all([
      axios.get(`${SERVER}/carpark-availability`),
      getPlaces(),
    ]);

    const counts = new Map();
    for (const item of data) {
      const count = readCount(item);
      const known = counts.get(item.carpark_number);
      if (!known || isBetter(count, known)) {
        counts.set(item.carpark_number, count);
      }
    }

    return Array.from(counts, ([number, count]) => ({
      cpID: "CP-" + number,
      name: "CP-" + number,
      ...count,
      ...(placeOf.get(number) ?? { lat: NaN, lng: NaN }),
    }));
  } catch (error) {
    console.error(error);
  }
}

export { CarparkData };
