/**
 * Finds the latitude and longitude of a place with the Maps script's geocoder.
 * Unlike the geocoding web address, it accepts a key limited to this website.
 * @function FindCoordinates
 * @param {string} placeName - The name of the place to find the coordinates for.
 * @param {function} callback - The callback function that receives the latitude and longitude.
 * @returns {Promise<void>}
 */
const FindCoordinates = async (placeName, callback) => {
  try {
    const geocoder = new window.google.maps.Geocoder();
    const { results } = await geocoder.geocode({ address: placeName });
    const location = results[0].geometry.location;
    callback(location.lat(), location.lng());
  } catch (error) {
    console.error("There was a problem finding that place:", error);
  }
};

export { FindCoordinates };
