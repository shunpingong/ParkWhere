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
  InfoWindow,
} from "@react-google-maps/api";
import { useRef, useState, useEffect } from "react";
import {
  isSameCarpark,
  readFavouriteCarparks,
  removeFavouriteCarpark,
} from "../../backend/command";
import { FindCoordinates } from "./FindCoordinates";
import { addFavouriteCarpark } from "../../backend/command";
import { Grid } from "@mui/material";
import { blue, green } from "@mui/material/colors";
import DirectionsIcon from "@mui/icons-material/Directions";
import FavoriteIcon from "@mui/icons-material/Favorite";
import HeartBrokenIcon from "@mui/icons-material/HeartBroken";
import { CarparkData } from "../../backend/CarparkData";
import * as geolib from "geolib";
import CarParkDetails from "../Carparks/CarParkDetails";
import CarParkRates from "../Carparks/CarParkRates";
import CarParkLots from "../Carparks/CarParkLots";
import { GenerateDirectionsLink } from "./GenerateDirectionLink";

const mapContainerStyle = {
  width: "90%",
  height: "90vh",
  margin: "auto",
};

// Central Singapore, shown until the visitor's location is known or if it is blocked.
const DEFAULT_CENTER = { lat: 1.3521, lng: 103.8198 };

/**
 * A component for displaying the Google Maps component.
 * @component
 * @returns {JSX.Element} Gmap component.
 */
function Gmap() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [favorite, setFavorite] = useState([]);
  const [carparkList, setCarparkList] = useState([]);
  const [selectedCarpark, setSelectedCarpark] = useState(null);
  const [originLat, setOriginLat] = useState(null);
  const [originLng, setOriginLng] = useState(null);
  const [map, setMap] = useState(/** @type google.maps.Map */ (null));
  const destinationRef = useRef();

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
    CarparkData().then((data) => {
      setCarparkList(data ?? []); // undefined when the carpark API fails
    });
  }, []);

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

  function isFavourite(carpark) {
    return favorite.some((saved) => isSameCarpark(saved, carpark));
  }

  const nearbyCarparks = carparkList.filter(
    (carpark) =>
      !isFavourite(carpark) &&
      geolib.getDistance(
        { latitude: center.lat, longitude: center.lng },
        { latitude: carpark.lat, longitude: carpark.lng }
      ) <= 2000 // metres
  );

  function markerIcon(carpark) {
    if (isFavourite(carpark)) {
      return "https://cdn-icons-png.flaticon.com/512/4340/4340223.png";
    }
    return Math.round((carpark.availableLots / carpark.totalLots) * 100) < 10
      ? "https://cdn-icons-png.flaticon.com/512/3009/3009039.png"
      : "https://developers.google.com/maps/documentation/javascript/examples/full/images/parking_lot_maps.png";
  }

  return (
    <Flex
      position="relative"
      flexDirection="column"
      alignItems="center"
      h="90vh"
      w="100vw"
    >
      <Box position="absolute" left={0} top={0} h="100%" w="100%">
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
          {/* Render marker for the user's current location */}
          <MarkerF position={center} />

          {/* Favourites come from the saved list, so they stay on the map when
              the carpark API fails or no longer lists them. */}
          {[...favorite, ...nearbyCarparks].map((carpark) => (
            <MarkerF
              key={carpark.cpID ?? `${carpark.lat},${carpark.lng}`}
              position={carpark}
              options={{
                icon: {
                  url: markerIcon(carpark),
                  scaledSize: new window.google.maps.Size(30, 30),
                },
              }}
              onClick={() => setSelectedCarpark(carpark)}
            />
          ))}

          {selectedCarpark && (
            <InfoWindow
              position={selectedCarpark}
              onCloseClick={() => setSelectedCarpark(null)}
              shouldFocus={true}
            >
              <Box
                sx={{
                  p: 2,
                  m: 2,
                  width: "auto",
                  height: "auto",
                  borderRadius: "lg",
                  bgColor: "white",
                  shadow: "base",
                }}
              >
                <Grid container alignItems="center" sx={{ width: "auto" }}>
                  <CarParkDetails carPark={selectedCarpark} />
                  {/* A favourite also holds the lots of the day it was saved,
                      so take them from the list just loaded. */}
                  <CarParkLots
                    carPark={carparkList.find((carpark) =>
                      isSameCarpark(carpark, selectedCarpark)
                    )}
                  />

                  <CarParkRates />

                  <Grid item xs={12} container justifyContent="flex-end">
                    <IconButton
                      onClick={() =>
                        GenerateDirectionsLink(
                          selectedCarpark.lat,
                          selectedCarpark.lng,
                          originLat,
                          originLng
                        )
                      }
                    >
                      <DirectionsIcon sx={{ color: blue[500], fontSize: 32 }} />
                    </IconButton>

                    {!isFavourite(selectedCarpark) ? (
                      <IconButton
                        onClick={() =>
                          changeFavorite(addFavouriteCarpark, selectedCarpark)
                        }
                        sx={{ color: green[500] }}
                      >
                        <FavoriteIcon />
                      </IconButton>
                    ) : (
                      <IconButton
                        onClick={() =>
                          changeFavorite(removeFavouriteCarpark, selectedCarpark)
                        }
                        sx={{ color: "red" }}
                      >
                        <HeartBrokenIcon />
                      </IconButton>
                    )}
                  </Grid>
                </Grid>
              </Box>
            </InfoWindow>
          )}
        </GoogleMap>
      </Box>
      <Box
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
    </Flex>
  );
}

export default Gmap;
