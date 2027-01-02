import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import Gmap from "./Gmap";
import { CarparkData } from "../../backend/CarparkData";
import {
  addFavouriteCarpark,
  readFavouriteCarparks,
  removeFavouriteCarpark,
} from "../../backend/command";
import { GenerateDirectionsLink } from "./GenerateDirectionLink";

const maps = vi.hoisted(() => ({
  map: { getDiv: () => "the map", getZoom: () => 15, panTo: vi.fn(), setZoom: vi.fn() },
  resize: undefined,
  route: vi.fn(),
  markerRenders: 0,
}));

vi.mock("../../backend/CarparkData", () => ({ CarparkData: vi.fn() }));
vi.mock("../../backend/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../../backend/command", async (importOriginal) => ({
  ...(await importOriginal()),
  readFavouriteCarparks: vi.fn(),
  addFavouriteCarpark: vi.fn(),
  removeFavouriteCarpark: vi.fn(),
}));
vi.mock("@react-google-maps/api", async () => {
  const { useEffect } = await import("react");
  return {
    useLoadScript: () => ({ isLoaded: true }),
    GoogleMap: ({ children, onLoad }) => {
      useEffect(() => onLoad(maps.map), [onLoad]);
      return <div>{children}</div>;
    },
    MarkerF: ({ position, onClick, options }) => {
      maps.markerRenders++;
      return (
        <button
          data-testid="marker"
          data-icon={options?.icon?.url}
          data-anchor={JSON.stringify(options?.icon?.anchor)}
          title={options?.title}
          onClick={onClick}
        >
          {position.lat}
        </button>
      );
    },
    Autocomplete: ({ children }) => <div>{children}</div>,
    InfoWindow: ({ children }) => <div>{children}</div>,
  };
});

const blockLocation = (_ok, fail) => fail({ message: "User denied Geolocation" });
const allowLocation = (ok) => ok({ coords: { latitude: 1.35, longitude: 103.82 } });

beforeEach(() => {
  vi.clearAllMocks();
  readFavouriteCarparks.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(window, "alert").mockImplementation(() => {});
  // Like the browser, reports the size at once and again when it changes.
  window.ResizeObserver = class {
    constructor(report) {
      this.report = report;
    }
    observe(element) {
      expect(element).toBe("the map");
      maps.resize = this.report;
      this.report();
    }
    disconnect() {
      maps.resize = undefined;
    }
  };
  class Pair {
    constructor(...values) {
      this.values = values;
    }
  }
  window.google = {
    maps: {
      Size: Pair,
      Point: Pair,
      TravelMode: { DRIVING: "DRIVING" },
      DirectionsService: class {
        route = maps.route;
      },
    },
  };
  maps.route.mockResolvedValue({
    routes: [{ legs: [{ distance: { text: "2.1 km" }, duration: { text: "6 mins" } }] }],
  });
  navigator.geolocation = { getCurrentPosition: blockLocation };
});

// The first marker is the centre of the map.
const pins = () => screen.getAllByTestId("marker").slice(1);
const drawing = (pin) => decodeURIComponent(pin.dataset.icon);
const numberOn = (pin) => drawing(pin).match(/<text[^>]*>(.*?)<\/text>/)?.[1];
const card = () => screen.getByRole("region");

const fresh = {
  cpID: "CP-A1", name: "CP-A1", address: "BLK 1 MADE-UP ROAD",
  lat: 1.3521, lng: 103.8198, availableLots: "7", totalLots: "200",
};
// A favourite as it was saved in the past: lots of that day, and made-up prices.
const saved = {
  ...fresh, name: "Work", availableLots: "120",
  weekdayRate: "0.60", weekdayMin: "30", sunPHRate: "Free",
  startTime: "7:00 AM", endTime: "10:30 PM",
};

async function openCard({ favourites = [], carparks = [fresh], pin = 0 } = {}) {
  readFavouriteCarparks.mockResolvedValue(favourites);
  CarparkData.mockResolvedValue(carparks ?? undefined); // undefined when the API fails
  render(<Gmap />);
  await waitFor(() => expect(pins().length).toBeGreaterThan(pin));
  // Let the favourites and the carparks both arrive.
  await waitFor(() =>
    expect(pins()).toHaveLength(Math.max(favourites.length, carparks?.length ?? 0))
  );
  fireEvent.click(pins()[pin]);
  return card();
}

test("shows nearby carparks when location is blocked", async () => {
  CarparkData.mockResolvedValue([fresh]);
  render(<Gmap />);
  await waitFor(() => expect(pins()).toHaveLength(1));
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

describe("the card", () => {
  test("a favourite shows the lots of now, not the saved ones", async () => {
    const shown = await openCard({ favourites: [saved] });
    expect(within(shown).getByRole("heading")).toHaveTextContent("Work");
    expect(within(shown).getByText("7")).toBeInTheDocument();
    expect(within(shown).getByText("lots free")).toBeInTheDocument();
    expect(within(shown).getByText("of 200 · 3% · Almost full")).toBeInTheDocument();
    expect(shown).not.toHaveTextContent("120");
  });

  test.each([
    ["128", "210", "lots free", "of 210 · 60% · Free now"],
    ["29", "100", "lots free", "of 100 · 29% · Free now"],
    ["10", "100", "lots free", "of 100 · 10% · Free now"],
    ["1", "1204", "lot free", "of 1204 · under 1% · Almost full"],
    ["1", "2", "lot free", "of 2 · 50% · Free now"],
    ["0", "86", "lots free", "of 86 · 0% · Full"],
    [0, 86, "lots free", "of 86 · 0% · Full"],
  ])("%j of %j lots", async (availableLots, totalLots, label, line) => {
    const shown = await openCard({ carparks: [{ ...fresh, availableLots, totalLots }] });
    expect(within(shown).getByText(String(availableLots))).toBeInTheDocument();
    expect(within(shown).getByText(label)).toBeInTheDocument();
    expect(within(shown).getByText(line)).toBeInTheDocument();
  });

  test("an old favourite without a number still gets the lots of now", async () => {
    const shown = await openCard({ favourites: [{ ...saved, cpID: undefined }] });
    expect(within(shown).getByText("7")).toBeInTheDocument();
  });

  test.each([
    ["the carpark is not in the new data", []],
    ["the carpark API fails", null],
    ["the new data has no count", [{ ...fresh, availableLots: undefined }]],
    ["the new data has an empty count", [{ ...fresh, availableLots: "" }]],
    ["the new data counts no lots at all", [{ ...fresh, availableLots: "0", totalLots: "0" }]],
  ])("says so in words when %s", async (_why, carparks) => {
    const shown = await openCard({ favourites: [saved], carparks });
    expect(shown).toHaveTextContent("No live count right now");
    expect(shown).not.toHaveTextContent(/120|NaN|undefined|%/);
    expect(numberOn(pins()[0])).not.toMatch(/\d/);
  });

  test("does not show made-up prices or hours", async () => {
    const shown = await openCard({ favourites: [saved] });
    expect(shown).toHaveTextContent("Price and hours: Check the sign at the car park");
    expect(shown).not.toHaveTextContent(/0\.60|7:00 AM|10:30 PM/);
  });

  test("shows the drive when the location is known", async () => {
    navigator.geolocation = { getCurrentPosition: allowLocation };
    const shown = await openCard();
    await waitFor(() => expect(shown).toHaveTextContent("6 mins drive · 2.1 km"));
  });

  test("leaves the drive out when the location is blocked", async () => {
    const shown = await openCard();
    expect(shown).not.toHaveTextContent(/drive|duration|distance/i);
    expect(maps.route).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });

  test("leaves the drive out, without an alert, when no route is found", async () => {
    navigator.geolocation = { getCurrentPosition: allowLocation };
    maps.route.mockRejectedValue(new Error("ZERO_RESULTS"));
    const shown = await openCard();
    await waitFor(() => expect(maps.route).toHaveBeenCalled());
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(shown).not.toHaveTextContent(/drive|duration|distance/i);
    expect(window.alert).not.toHaveBeenCalled();
  });

  test.each([
    ["the close button", () => fireEvent.click(screen.getByRole("button", { name: "Close" }))],
    ["Escape", () => fireEvent.keyDown(document.activeElement, { key: "Escape" })],
  ])("takes the focus, and %s gives it back to the pin", async (_how, close) => {
    CarparkData.mockResolvedValue([fresh]);
    render(<Gmap />);
    await waitFor(() => expect(pins()).toHaveLength(1));
    pins()[0].focus();
    fireEvent.click(pins()[0]);
    expect(card()).toHaveFocus();
    close();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(pins()[0]).toHaveFocus();
  });

  test("the heart adds and removes the carpark", async () => {
    const shown = await openCard();
    const heart = within(shown).getByRole("button", { name: "Favourite" });
    expect(heart).toHaveAttribute("aria-pressed", "false");
    addFavouriteCarpark.mockResolvedValue([fresh]);
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "true"));
    expect(addFavouriteCarpark).toHaveBeenCalledWith(fresh);
    removeFavouriteCarpark.mockResolvedValue([]);
    fireEvent.click(heart);
    await waitFor(() => expect(heart).toHaveAttribute("aria-pressed", "false"));
    expect(removeFavouriteCarpark).toHaveBeenCalledWith(fresh);
  });

  test("Directions goes to the carpark", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const shown = await openCard();
    fireEvent.click(within(shown).getByRole("button", { name: "Directions" }));
    expect(open.mock.calls[0][0]).toContain("destination=1.3521,103.8198");
  });

  test("the chosen pin stays in the middle when the card changes the size of the map", async () => {
    await openCard();
    const pin = { lat: fresh.lat, lng: fresh.lng };
    expect(maps.map.panTo).toHaveBeenLastCalledWith(pin);
    maps.map.panTo.mockClear();
    maps.resize();
    expect(maps.map.panTo).toHaveBeenCalledWith(pin);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(maps.resize).toBeUndefined();
  });
});

describe("the pins", () => {
  const green = "#157a3c";
  const red = "#c02626";
  const two = [
    { ...fresh, cpID: "CP-1", name: "CP-1", availableLots: "128", totalLots: "210" },
    { ...fresh, cpID: "CP-2", name: "CP-2", availableLots: "9", totalLots: "210" },
  ];
  const bubble = (pin) => drawing(pin).match(/<path[^>]*>/)[0];

  test("carry the free lots, red when under 10 % is free", async () => {
    await openCard({ carparks: two });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const [plenty, few] = pins();
    expect(numberOn(plenty)).toBe("128");
    expect(bubble(plenty)).toContain(`stroke="${green}"`);
    expect(numberOn(few)).toBe("9");
    expect(bubble(few)).toContain(`stroke="${red}"`);
    expect(few).toHaveAttribute("title", "CP-2, 9 lots free");
  });

  // CK17, BE26, HE19 and PR14 on 2027-01-02: between 9.5 and 10 % is free.
  test.each([
    ["18", "185"],
    ["6", "63"],
    ["9", "93"],
    ["8", "84"],
  ])("%s of %s is under ten percent: red pin, and Almost full on the card", async (availableLots, totalLots) => {
    const shown = await openCard({ carparks: [{ ...fresh, availableLots, totalLots }] });
    expect(bubble(pins()[0])).toContain(`stroke="${red}"`);
    expect(shown).toHaveTextContent("9% · Almost full");
  });

  // Google makes the tap area of a marker larger than its picture. The style
  // that cuts it back finds the pins by their title. Only a browser can measure
  // the taps, but this fails when the title and the style no longer fit.
  test("the style for the tap area fits every pin, and not the centre", async () => {
    const style = readFileSync("src/components/Maps/CarParkPin.css", "utf8");
    const selector = style.match(/^\.gm-style[^{]+/m)[0];
    const fits = (title) => {
      const map = document.createElement("div");
      map.className = "gm-style";
      const area = map.appendChild(document.createElement("div"));
      area.setAttribute("role", "button");
      area.title = title;
      return area.matches(selector);
    };
    await openCard({
      favourites: [saved],
      carparks: [fresh, { ...two[0], availableLots: "1" }, { ...two[1], availableLots: undefined }],
    });
    expect(pins()).toHaveLength(3);
    for (const pin of pins()) {
      expect(fits(pin.title)).toBe(true);
    }
    expect(fits(screen.getAllByTestId("marker")[0].title)).toBe(false);
  });

  test("the chosen one is filled in its own colour", async () => {
    await openCard({ carparks: two, pin: 1 });
    expect(bubble(pins()[1])).toContain(`fill="${red}"`);
    expect(bubble(pins()[0])).toContain('fill="#fff"');
    fireEvent.click(pins()[0]);
    expect(bubble(pins()[0])).toContain(`fill="${green}"`);
    expect(bubble(pins()[1])).toContain('fill="#fff"');
  });

  test("a favourite has a heart, and its tip stays in place", async () => {
    await openCard({ favourites: [two[0]], carparks: two });
    const [favourite, other] = pins();
    expect(drawing(favourite)).toContain('id="heart"');
    expect(drawing(other)).not.toContain('id="heart"');
    expect(favourite.dataset.anchor).toBeTruthy();
    expect(favourite.dataset.anchor).toBe(other.dataset.anchor);
    expect(favourite).toHaveAttribute("title", "CP-1, 128 lots free, favourite");
  });

  test("no picture comes from another address", async () => {
    await openCard({ favourites: [two[0]], carparks: two });
    for (const marker of screen.getAllByTestId("marker")) {
      expect(marker.dataset.icon).toMatch(/^data:image\/svg/);
    }
  });

  test("with 300 pins, a tap redraws only the pins that change", async () => {
    const many = Array.from({ length: 300 }, (_, i) => ({ ...fresh, cpID: `CP-${i}`, name: `CP-${i}` }));
    await openCard({ carparks: many });
    maps.markerRenders = 0;
    fireEvent.click(pins()[5]);
    expect(maps.markerRenders).toBeLessThanOrEqual(3);
  });
});
