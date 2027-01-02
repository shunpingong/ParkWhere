import {
  Box,
  Button,
  ButtonGroup,
  Flex,
  HStack,
  IconButton,
  Input,
} from "@chakra-ui/react";
import { FaLocationArrow, FaTimes } from "react-icons/fa";
import {
  useLoadScript,
  GoogleMap,
  MarkerF,
  Autocomplete,
} from "@react-google-maps/api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isSameCarpark,
  readFavouriteCarparks,
  removeFavouriteCarpark,
} from "../../backend/command";
import { FindCoordinates } from "./FindCoordinates";
import { addFavouriteCarpark } from "../../backend/command";
import { CarparkData } from "../../backend/CarparkData";
import * as geolib from "geolib";
import CarParkCard from "../Carparks/CarParkCard";
import CarParkPin from "./CarParkPin";
import { centreIcon } from "./pinIcon";
import { GenerateDirectionsLink } from "./GenerateDirectionLink";

const mapContainerStyle = {
  width: "90%",
  height: "100%",
  margin: "auto",
};

// Central Singapore, shown until the visitor's location is known or if it is blocked.
const DEFAULT_CENTER = { lat: 1.3521, lng: 103.8198 };

const ASK_EVERY = 3 * 60 * 1000; // milliseconds

/**
 * A component for displaying the Google Maps component.
 * @component
 * @returns {JSX.Element} Gmap component.
 */
function Gmap() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [favorite, setFavorite] = useState([]);
  const [carparkList, setCarparkList] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [selectedCarpark, setSelectedCarpark] = useState(null);
  const [originLat, setOriginLat] = useState(null);
  const [originLng, setOriginLng] = useState(null);
  const [map, setMap] = useState(/** @type google.maps.Map */ (null));
  const destinationRef = useRef();
  const pinRef = useRef(null); // has the focus again when the card closes

  function myLocation() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          var { latitude, longitude } = position.coords;
          setCenter({ lat: latitude, lng: longitude });
          setOriginLat(latitude);
          setOriginLng(longitude);
        },
        (error) => {
          console.error(`Error getting geolocation: ${error.message}`);
        }
      );
    } else {
      console.error(`Your browser doesn't support Geolocation`);
    }
  }

  // useEffect(() => {
  //   // Watch for changes in geolocation
  //   const watchId = navigator.geolocation.watchPosition(
  //     (position) => {
  //       const { latitude, longitude } = position.coords;
  //       setCenter({ lat: latitude, lng: longitude }); // Update the center of the map
  //     },
  //     (error) => {
  //       console.error(`Error getting geolocation: ${error.message}`);
  //     }
  //   );
  //   return () => {
  //     navigator.geolocation.clearWatch(watchId);
  //   };
  // }, []);

  useEffect(() => {
    readFavouriteCarparks()
      .then((favouriteCarparks) => {
        setFavorite(favouriteCarparks);
      })
      .catch((error) => {
        console.error("Error fetching favourite carparks:", error);
      });
    myLocation();
  }, []);

  // Asks for the free lots at the start, every few minutes while the page is
  // seen, and when the visitor comes back to it.
  useEffect(() => {
    const ask = async () => {
      const data = await CarparkData();
      // Without an answer the old counts stay, until lotStatus finds them too old.
      if (data) {
        setCarparkList(data);
      }
    };
    const askIfSeen = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now());
        ask();
      }
    };
    ask();
    const timer = setInterval(askIfSeen, ASK_EVERY);
    document.addEventListener("visibilitychange", askIfSeen);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", askIfSeen);
    };
  }, []);

  // Every pin with its entry in the newest data. Favourites come from the saved
  // list, so they stay on the map when the carpark API fails or no longer lists
  // them. They also hold the lots of the day they were saved, so the lots must
  // come from `live`.
  const pins = useMemo(() => {
    const favourites = favorite.map((saved) => ({
      carpark: saved,
      live: carparkList.find((carpark) => isSameCarpark(carpark, saved)),
      favourite: true,
    }));
    const nearby = carparkList
      .filter(
        (carpark) =>
          !favorite.some((saved) => isSameCarpark(saved, carpark)) &&
          geolib.getDistance(
            { latitude: center.lat, longitude: center.lng },
            { latitude: carpark.lat, longitude: carpark.lng }
          ) <= 2000 // metres
      )
      .map((carpark) => ({ carpark, live: carpark, favourite: false }));
    return [...favourites, ...nearby];
  }, [favorite, carparkList, center]);

  const chooseCarpark = useCallback((carpark) => {
    pinRef.current = document.activeElement;
    setSelectedCarpark(carpark);
  }, []);

  // The card takes its room from the map, so the map changes size when the card
  // opens or grows. This keeps the chosen pin in the middle of what is left. The
  // observer also reports once at the start.
  useEffect(() => {
    if (!map || !selectedCarpark) {
      return;
    }
    const { lat, lng } = selectedCarpark;
    const observer = new ResizeObserver(() => map.panTo({ lat, lng }));
    observer.observe(map.getDiv());
    return () => observer.disconnect();
  }, [map, selectedCarpark]);

  function closeCard() {
    setSelectedCarpark(null);
    pinRef.current?.focus({ preventScroll: true });
  }

  const { isLoaded } = useLoadScript({
    googleMapsApiKey: import.meta.env.REACT_APP_GOOGLE_API_KEY,
    libraries: ["places"],
  });

  if (!isLoaded) {
    return <div>Loading...</div>; // Render a loading indicator until the map is loaded and the location is retrieved
  }

  async function findCarpark() {
    if (destinationRef.current.value === "") {
      return;
    }
    FindCoordinates(destinationRef.current.value, (latitude, longitude) => {
      setCenter({ lat: latitude, lng: longitude });
      map.panTo(center);
      map.setZoom(15);
    });
  }

  function clearRoute() {
    setCenter(center);
    destinationRef.current.value = "";
  }

  async function changeFavorite(change, carpark) {
    const saved = await change(carpark);
    if (saved) {
      setFavorite(saved);
    }
  }

  // The open card keeps its pin, also when the new data leaves the carpark out.
  const shownPins =
    selectedCarpark &&
    !pins.some(({ carpark }) => isSameCarpark(carpark, selectedCarpark))
      ? [...pins, { carpark: selectedCarpark, favourite: false }]
      : pins;

  const isSelectedFavourite =
    selectedCarpark !== null &&
    favorite.some((saved) => isSameCarpark(saved, selectedCarpark));

  return (
    <Flex
      position="relative"
      flexDirection="column"
      alignItems="center"
      h="100%"
      w="100vw"
    >
      {/* The map ends where the card begins, so the card never hides Google's
          logo and terms, which must stay visible. */}
      <Box flex="1 1 0" minH="160px" w="100%">
        <GoogleMap
          center={center}
          zoom={15}
          mapContainerStyle={mapContainerStyle}
          options={{
            zoomControl: false,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: false,
            scrollwheel: true,
          }}
          onLoad={(map) => setMap(map)}
        >
          {/* The visitor's location, or the place they searched for */}
          <MarkerF
            position={center}
            options={{ icon: centreIcon(), title: "Centre of the search" }}
          />

          {shownPins.map(({ carpark, live, favourite }) => (
            <CarParkPin
              key={carpark.cpID ?? `${carpark.lat},${carpark.lng}`}
              carPark={carpark}
              live={live}
              now={now}
              favourite={favourite}
              chosen={
                selectedCarpark !== null && isSameCarpark(carpark, selectedCarpark)
              }
              onChoose={chooseCarpark}
            />
          ))}
        </GoogleMap>
      </Box>
      <Box
        position="absolute"
        top={0}
        p={4}
        borderRadius="lg"
        m={4}
        bgColor="white"
        shadow="base"
        minW="container.md"
        zIndex="1"
      >
        <HStack spacing={2} justifyContent="space-between">
          <Box flexGrow={1}>
            <Autocomplete
              options={{
                // types: ["parking"],
                componentRestrictions: { country: "sg" },
              }}
              onSelect={findCarpark}
            >
              <Input
                type="text"
                placeholder="Destination"
                ref={destinationRef}
              />
            </Autocomplete>
          </Box>
          <ButtonGroup>
            <Button colorScheme="pink" type="submit" onClick={findCarpark}>
              Find Carpark
            </Button>
            <IconButton
              aria-label="center back"
              icon={<FaTimes />}
              onClick={clearRoute}
            />
            <IconButton
              aria-label="center back"
              icon={<FaLocationArrow />}
              isRound
              onClick={() => {
                myLocation();
                map.panTo(center);
                map.setZoom(15);
              }}
            />
          </ButtonGroup>
        </HStack>
      </Box>
      {selectedCarpark && (
        <CarParkCard
          carPark={selectedCarpark}
          live={carparkList.find((carpark) =>
            isSameCarpark(carpark, selectedCarpark)
          )}
          now={now}
          originLat={originLat}
          originLng={originLng}
          favourite={isSelectedFavourite}
          onDirections={() =>
            GenerateDirectionsLink(
              selectedCarpark.lat,
              selectedCarpark.lng,
              originLat,
              originLng
            )
          }
          onToggleFavourite={() =>
            changeFavorite(
              isSelectedFavourite ? removeFavouriteCarpark : addFavouriteCarpark,
              selectedCarpark
            )
          }
          onClose={closeCard}
        />
      )}
    </Flex>
  );
}

export default Gmap;
