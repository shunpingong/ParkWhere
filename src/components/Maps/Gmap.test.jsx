import { render, screen, waitFor } from "@testing-library/react";
import Gmap from "./Gmap";
import { CarparkData } from "../../backend/CarparkData";
import { GenerateDirectionsLink } from "./GenerateDirectionLink";

vi.mock("../../backend/CarparkData", () => ({ CarparkData: vi.fn() }));
vi.mock("../../backend/command", () => ({
  readFavouriteCarparks: () => Promise.resolve([]),
  addFavouriteCarpark: vi.fn(),
  removeFavouriteCarpark: vi.fn(),
}));
vi.mock("@react-google-maps/api", () => ({
  useLoadScript: () => ({ isLoaded: true }),
  GoogleMap: ({ children }) => <div>{children}</div>,
  MarkerF: ({ position }) => <i data-testid="marker">{position.lat}</i>,
  Autocomplete: ({ children }) => <div>{children}</div>,
  InfoWindow: ({ children }) => <div>{children}</div>,
}));

beforeEach(() => {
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
