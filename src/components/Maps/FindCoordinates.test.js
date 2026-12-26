import { FindCoordinates } from "./FindCoordinates";

const useGeocoder = (geocode) => {
  window.google = {
    maps: {
      Geocoder: class {
        geocode = geocode;
      },
    },
  };
};

test("searches through the Maps script, never the geocoding web address", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const geocode = vi.fn().mockResolvedValue({
    results: [{ geometry: { location: { lat: () => 1.3, lng: () => 103.8 } } }],
  });
  useGeocoder(geocode);
  const callback = vi.fn();

  await FindCoordinates("Bugis Junction", callback);

  expect(geocode).toHaveBeenCalledWith({ address: "Bugis Junction" });
  expect(callback).toHaveBeenCalledWith(1.3, 103.8);
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("does not move the map when the place isn't found", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  useGeocoder(vi.fn().mockRejectedValue(new Error("ZERO_RESULTS")));
  const callback = vi.fn();

  await FindCoordinates("nowhere at all", callback);

  expect(callback).not.toHaveBeenCalled();
});
