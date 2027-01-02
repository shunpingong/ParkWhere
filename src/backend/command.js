import { db, auth } from "./firebase";
import { ref, get, runTransaction } from "firebase/database";

const getUID = () => {
  return auth.currentUser?.uid;
};

// Firebase returns a saved list as an array, or as an object if it has gaps.
const toList = (saved) => Object.values(saved ?? {}).filter(Boolean);

// Old entries have no cpID, so those are matched by position.
const isSameCarpark = (a, b) =>
  a.cpID && b.cpID ? a.cpID === b.cpID : a.lat === b.lat && a.lng === b.lng;

/**
 * Changes the list saved in the database, never a copy held by the page. The
 * page's copy is empty until it loads, so saving that would wipe the rest.
 * Firebase may first call `change` with an empty list, then again with the real
 * one, so `change` must only work out the new list.
 * @function changeFavourites
 * @param {function(Array<Object>): (Array<Object>|undefined)} change - Returns
 * the new list, or undefined to leave the saved list as it is.
 * @returns {Promise<Array<Object>|undefined>} The saved list, or undefined if
 * it was left as it is.
 */
const changeFavourites = async (change) => {
  const reference = ref(db, `users/${auth.currentUser.uid}/favouriteCarpark`);
  const { committed, snapshot } = await runTransaction(reference, (saved) =>
    change(toList(saved))
  );
  return committed ? toList(snapshot.val()) : undefined;
};

/**
 * Reads the favorite car parks for the current user login.
 * Retrieves the list of favorite car parks associated with the user's ID from DB
 * @function readFavouriteCarparks
 * @returns {Promise<Array<Object>>} A promise that resolves with an array of
 * favorite car park objects belonging to the current user. Each object contains
 * details about a favorite car park, such as its name, location, etc.
 */
const readFavouriteCarparks = () => {
  return new Promise((resolve, reject) => {
    var uid = getUID();
    const dataLocation = "users";
    const reference = ref(db, `${dataLocation}/${uid}`);
    get(reference)
      .then((snapshot) => {
        if (snapshot.exists()) {
          resolve(toList(snapshot.val()["favouriteCarpark"]));
        } else {
          resolve([]);
        }
      })
      .catch((error) => {
        console.log("Failed to fetch data:", error);
        reject(error);
      });
  });
};

/**
 * Adds a car park to the user's favourite car parks list.
 * @function addFavouriteCarpark
 * @param {Object} carPark - The car park object to be added to the favourite
 * car parks list.
 * @returns {Promise<Array<Object>|undefined>} The saved list, or undefined if
 * nothing was saved.
 */
const addFavouriteCarpark = async (carPark) => {
  if (!window.confirm("Are you sure you want to add this car park?")) {
    return;
  }
  try {
    const saved = await changeFavourites((list) =>
      list.some((item) => isSameCarpark(item, carPark))
        ? undefined
        : [...list, carPark]
    );
    alert(saved ? "Carpark added successfully!" : "Carpark already favourited.");
    return saved;
  } catch (error) {
    console.error("Error adding carpark:", error);
    alert("An error occurred while adding the carpark. Please try again.");
  }
};

/**
 * Removes a car park from the user's favourite car parks list.
 * @function removeFavouriteCarpark
 * @param {Object} carPark - The car park object to be removed from the favourite
 * car parks list.
 * @returns {Promise<Array<Object>|undefined>} The saved list, or undefined if
 * nothing was saved.
 */
const removeFavouriteCarpark = async (carPark) => {
  if (!window.confirm("Are you sure you want to remove this car park?")) {
    return;
  }
  try {
    const saved = await changeFavourites((list) =>
      list.filter((item) => !isSameCarpark(item, carPark))
    );
    alert("Carpark removed successfully!");
    return saved;
  } catch (error) {
    console.error("Error removing carpark:", error);
    alert("An error occurred while removing the carpark. Please try again.");
  }
};

/**
 * Renames a car park in the user's favourite car parks list.
 * @function renameFavouriteCarpark
 * @param {Object} carPark - The car park object to be renamed.
 * @param {string} newCarparkName - The new name for the car park.
 * @returns {Promise<Array<Object>|undefined>} The saved list, or undefined if
 * nothing was saved.
 */
const renameFavouriteCarpark = async (carPark, newCarparkName) => {
  if (!newCarparkName) {
    return;
  }
  try {
    const saved = await changeFavourites((list) =>
      list.map((item) =>
        isSameCarpark(item, carPark) ? { ...item, name: newCarparkName } : item
      )
    );
    alert("Carpark name updated successfully!");
    return saved;
  } catch (error) {
    console.error("Error updating carpark name:", error);
    alert("An error occurred while updating carpark name. Please try again.");
  }
};

export {
  isSameCarpark,
  readFavouriteCarparks,
  addFavouriteCarpark,
  removeFavouriteCarpark,
  renameFavouriteCarpark,
};
