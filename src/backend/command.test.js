import {
  addFavouriteCarpark,
  removeFavouriteCarpark,
  renameFavouriteCarpark,
} from "./command";

// Stands in for the live database: `saved` is what the server holds.
const server = vi.hoisted(() => ({ saved: null, error: null }));

vi.mock("./firebase", () => ({ db: {}, auth: { currentUser: { uid: "me" } } }));
vi.mock("firebase/database", () => ({
  ref: (_db, path) => path,
  get: vi.fn(),
  // Like Firebase, first guesses that nothing is saved, then runs again on what
  // the server really holds.
  runTransaction: async (path, change) => {
    expect(path).toBe("users/me/favouriteCarpark");
    if (server.error) throw server.error;
    if (server.saved !== null) change(null);
    const next = change(server.saved);
    if (next !== undefined) server.saved = next;
    return { committed: next !== undefined, snapshot: { val: () => server.saved } };
  },
}));

const carpark = (id) => ({ cpID: `CP-${id}`, name: `CP-${id}`, lat: id, lng: id });

beforeEach(() => {
  server.saved = null;
  server.error = null;
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("adding a favourite keeps the ones already saved, though the page never loaded them", async () => {
  server.saved = [carpark(1), carpark(2)];
  const saved = await addFavouriteCarpark(carpark(3));
  expect(server.saved).toEqual([carpark(1), carpark(2), carpark(3)]);
  expect(saved).toEqual(server.saved);
});

test("the first favourite is saved", async () => {
  await addFavouriteCarpark(carpark(1));
  expect(server.saved).toEqual([carpark(1)]);
});

test("a carpark is not added twice", async () => {
  server.saved = [{ ...carpark(1), name: "Work" }];
  await addFavouriteCarpark(carpark(1));
  expect(server.saved).toEqual([{ ...carpark(1), name: "Work" }]);
  expect(window.alert).toHaveBeenCalledWith("Carpark already favourited.");
});

test("a failed save does not claim success", async () => {
  server.error = new Error("PERMISSION_DENIED");
  await addFavouriteCarpark(carpark(1));
  expect(window.alert).toHaveBeenCalledTimes(1);
  expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/error occurred/));
});

test("removing and renaming touch only the chosen carpark, even in a list with a gap", async () => {
  server.saved = { 0: carpark(1), 2: carpark(2), 3: carpark(3) };
  await removeFavouriteCarpark(carpark(1));
  await renameFavouriteCarpark(carpark(3), "Home");
  expect(server.saved).toEqual([carpark(2), { ...carpark(3), name: "Home" }]);
});
