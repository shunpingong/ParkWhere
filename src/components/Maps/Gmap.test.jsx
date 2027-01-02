import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Gmap from "./Gmap";
import { CarparkData } from "../../backend/CarparkData";
import { readFavouriteCarparks } from "../../backend/command";
import { GenerateDirectionsLink } from "./GenerateDirectionLink";

vi.mock("../../backend/CarparkData", () => ({ CarparkData: vi.fn() }));
vi.mock("../../backend/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../../backend/command", async (importOriginal) => ({
  ...(await importOriginal()),
  readFavouriteCarparks: vi.fn(),
  addFavouriteCarpark: vi.fn(),
  removeFavouriteCarpark: vi.fn(),
}));
vi.mock("@react-google-maps/api", () => ({
  useLoadScript: () => ({ isLoaded: true }),
  GoogleMap: ({ children }) => <div>{children}</div>,
  MarkerF: ({ position, onClick }) => (
    <i data-testid="marker" onClick={onClick}>{position.lat}</i>
  ),
  Autocomplete: ({ children }) => <div>{children}</div>,
  InfoWindow: ({ children }) => <div>{children}</div>,
}));

beforeEach(() => {
  readFavouriteCarparks.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
  window.google = { maps: { Size: class {} } };
  // The visitor blocks location access.
  navigator.geolocation = {
    getCurrentPosition: (_ok, fail) => fail({ message: "User denied Geolocation" }),
  };
});

test("shows nearby carparks when location is blocked", async () => {
  CarparkData.mockResolvedValue([
    { cpID: "CP-1", lat: 1.3521, lng: 103.8198, availableLots: 5, totalLots: 10 },
  ]);
  render(<Gmap />);
  // One marker for the centre, one for the carpark.
  await waitFor(() => expect(screen.getAllByTestId("marker")).toHaveLength(2));
});

test("stays up when the carpark API fails", async () => {
  CarparkData.mockResolvedValue(undefined);
  render(<Gmap />);
  await waitFor(() => expect(CarparkData).toHaveBeenCalled());
  expect(await screen.findByText("Find Carpark")).toBeInTheDocument();
});

test("directions leave out an unknown origin", () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const open = vi.spyOn(window, "open").mockImplementation(() => null);
  GenerateDirectionsLink(1.3, 103.8, null, null);
  expect(open.mock.calls[0][0]).not.toMatch(/origin|null/);
});

// A favourite as it was saved in the past: lots of that day, and made-up prices.
const saved = {
  cpID: "CP-A1", name: "Work", lat: 1.3, lng: 103.8,
  availableLots: "120", totalLots: "200",
  weekdayRate: "0.60", weekdayMin: "30", sunPHRate: "Free",
  startTime: "7:00 AM", endTime: "10:30 PM",
};
const fresh = { cpID: "CP-A1", name: "CP-A1", lat: 1.3, lng: 103.8, availableLots: "7", totalLots: "200" };

async function openFavourite(favourite, carparks) {
  readFavouriteCarparks.mockResolvedValue([favourite]);
  CarparkData.mockResolvedValue(carparks);
  const { container } = render(<Gmap />);
  // One marker for the centre, one for the favourite.
  await waitFor(() => expect(screen.getAllByTestId("marker")).toHaveLength(2));
  fireEvent.click(screen.getAllByTestId("marker")[1]);
  expect(screen.getByText("Work")).toBeInTheDocument();
  return container;
}

test("a favourite shows the lots of now, not the saved ones", async () => {
  const card = await openFavourite(saved, [fresh]);
  expect(card).toHaveTextContent("Lots Available: 7 / 200");
  expect(card).not.toHaveTextContent("120");
});

test.each(["0", 0])("a full carpark shows 0 lots, sent as %j", async (availableLots) => {
  const card = await openFavourite(saved, [{ ...fresh, availableLots }]);
  expect(card).toHaveTextContent("Lots Available: 0 / 200");
});

test("an old favourite without a number still gets the lots of now", async () => {
  const card = await openFavourite({ ...saved, cpID: undefined }, [fresh]);
  expect(card).toHaveTextContent("Lots Available: 7 / 200");
});

test.each([
  ["the carpark is not in the new data", []],
  ["the carpark API fails", undefined],
  ["the new data has no count", [{ ...fresh, availableLots: undefined }]],
  ["the new data counts no lots at all", [{ ...fresh, availableLots: "0", totalLots: "0" }]],
])("a favourite says so in words when %s", async (_why, carparks) => {
  const card = await openFavourite(saved, carparks);
  expect(card).toHaveTextContent("No live count right now");
  expect(card).not.toHaveTextContent(/120|NaN|undefined/);
});

test("the card does not show made-up prices or hours", async () => {
  const card = await openFavourite(saved, [fresh]);
  expect(card).toHaveTextContent("Check the sign at the car park");
  expect(card).not.toHaveTextContent(/0\.60|Free|7:00 AM|10:30 PM/);
});
