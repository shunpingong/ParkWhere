import axios from "axios";

vi.mock("axios", () => ({ default: { get: vi.fn() } }));

const lots = (lot_type, lots_available, total_lots) => ({ lot_type, lots_available, total_lots });
const entry = (carpark_number, update_datetime, ...carpark_info) => ({
  carpark_number,
  update_datetime,
  carpark_info,
});
const address = (car_park_no) => ({
  car_park_no,
  address: `BLK ${car_park_no}`,
  x_coord: "28001.642",
  y_coord: "38744.572",
});

let counts, addresses, CarparkData;

beforeEach(async () => {
  vi.resetModules(); // a new visit, which has not asked for the addresses yet
  vi.spyOn(console, "error").mockImplementation(() => {});
  addresses = () => Promise.resolve({ data: ["A", "PL57", "SK44"].map(address) });
  axios.get.mockReset();
  axios.get.mockImplementation((url) =>
    url.endsWith("address") ? addresses() : Promise.resolve({ data: counts })
  );
  ({ CarparkData } = await import("./CarparkData"));
});

test("only lots for cars count, wherever they are in the entry", async () => {
  counts = [
    entry("SK44", "2027-01-02T22:55:59", lots("H", "0", "1"), lots("Y", "109", "124"), lots("C", "12", "418")),
  ];
  expect(await CarparkData()).toMatchObject([
    { cpID: "CP-SK44", address: "BLK SK44", availableLots: "12", totalLots: "418" },
  ]);
});

test("a carpark without lots for cars has no count, and can still be saved", async () => {
  counts = [entry("A", "2027-01-02T22:55:59", lots("Y", "35", "40"))];
  const [carpark] = await CarparkData();
  expect(carpark).toMatchObject({ cpID: "CP-A", availableLots: null, totalLots: null });
  // Firebase refuses to save undefined.
  expect(Object.values(carpark)).not.toContain(undefined);
});

const old = entry("PL57", "2026-04-16T20:27:39", lots("S", "0", "0"));
const oldCars = entry("PL57", "2026-04-16T20:27:39", lots("C", "0", "521"));
const unreadable = entry("PL57", "soon", lots("C", "1", "521"));
const now = entry("PL57", "2027-01-02T23:38:03", lots("C", "227", "521"));
const newerMotorcycles = entry("PL57", "2027-01-02T23:39:03", lots("Y", "65", "67"));

test.each([
  ["the old one first", [old, now]],
  ["the old one last", [now, old]],
  ["an old one with cars first", [oldCars, now]],
  ["an old one with cars last", [now, oldCars]],
  ["one without a readable time first", [unreadable, now]],
  ["one without a readable time last", [now, unreadable]],
  ["a newer one without cars first", [newerMotorcycles, now]],
  ["a newer one without cars last", [now, newerMotorcycles]],
])("a number that comes twice gives the newest count of cars: %s", async (_order, both) => {
  counts = both;
  const carparks = await CarparkData();
  expect(carparks).toHaveLength(1);
  expect(carparks[0]).toMatchObject({ availableLots: "227", totalLots: "521" });
});

test("the time of a count is Singapore time, whatever the zone of the phone", async () => {
  counts = [entry("A", "2027-01-02T23:37:43", lots("C", "6", "26"))];
  vi.stubEnv("TZ", "America/New_York");
  try {
    expect(new Date(2027, 0, 2).getTimezoneOffset()).toBe(300);
    const [carpark] = await CarparkData();
    expect(carpark.countedAt).toBe(Date.UTC(2027, 0, 2, 15, 37, 43));
  } finally {
    vi.unstubAllEnvs();
  }
});

test("asks for the addresses once, and again only after a failure", async () => {
  counts = [entry("A", "2027-01-02T23:37:43", lots("C", "6", "26"))];
  const works = addresses;
  addresses = () => Promise.reject(new Error("no network"));
  expect(await CarparkData()).toBeUndefined();
  addresses = works;
  expect(await CarparkData()).toHaveLength(1);
  expect(await CarparkData()).toHaveLength(1);
  const asked = axios.get.mock.calls.filter(([url]) => url.endsWith("address"));
  expect(asked).toHaveLength(2);
});
