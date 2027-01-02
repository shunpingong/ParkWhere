import React, { useEffect, useRef, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import DirectionsIcon from "@mui/icons-material/Directions";
import DriveEtaIcon from "@mui/icons-material/DriveEta";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CarParkRates from "./CarParkRates";
import { lotStatus } from "./lotStatus";
import "./CarParkCard.css";

/**
 * Asks Google Maps for the drive to a car park.
 * @function useDrive
 * @returns {Object|undefined} The duration and distance, or undefined while the
 * origin is unknown or there is no route.
 */
function useDrive(carPark, originLat, originLng) {
  const [drive, setDrive] = useState(null);

  useEffect(() => {
    if (originLat == null || originLng == null) {
      return;
    }
    let current = true;
    const findDrive = async () => {
      try {
        const { routes } = await new window.google.maps.DirectionsService().route({
          origin: { lat: originLat, lng: originLng },
          destination: { lat: carPark.lat, lng: carPark.lng },
          travelMode: window.google.maps.TravelMode.DRIVING,
        });
        const { duration, distance } = routes[0].legs[0];
        if (current) {
          setDrive({ carPark, duration: duration.text, distance: distance.text });
        }
      } catch (error) {
        console.error("Error in finding the drive:", error);
      }
    };
    findDrive();
    return () => {
      current = false;
    };
  }, [carPark, originLat, originLng]);

  // The drive to the car park before this one is of no use.
  return drive?.carPark === carPark ? drive : undefined;
}

/**
 * A component for displaying the chosen car park at the bottom of the map.
 * @component
 * @param {Object} props.carPark - The chosen car park, or its saved copy.
 * @param {Object} [props.live] - The car park from the newest data. Only this
 * one has the free lots of now.
 * @param {number} props.now - The time to compare the age of the count with.
 * @returns {JSX.Element} CarParkCard component.
 */
function CarParkCard({
  carPark,
  live,
  now,
  originLat,
  originLng,
  favourite,
  onDirections,
  onToggleFavourite,
  onClose,
}) {
  const cardRef = useRef(null);
  const drive = useDrive(carPark, originLat, originLng);
  const { free, total, percent, word, color } = lotStatus(live, now);

  useEffect(() => {
    cardRef.current.focus({ preventScroll: true });
  }, [carPark]);

  return (
    <section
      className="carpark-card"
      aria-label={`Car park ${carPark.name}`}
      ref={cardRef}
      tabIndex={-1}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <div className="carpark-card-band" style={{ backgroundColor: color }}>
        {free === undefined ? (
          <p className="carpark-card-count">
            <strong>No live count right now</strong>
          </p>
        ) : (
          <>
            <span className="carpark-card-number">{free}</span>
            <div className="carpark-card-count">
              <strong>{free === 1 ? "lot free" : "lots free"}</strong>
              <p>{`of ${total} \u00b7 ${percent}% \u00b7 ${word}`}</p>
            </div>
          </>
        )}
        <button
          type="button"
          className="carpark-card-round"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <div className="carpark-card-body">
        <div>
          <h2>{carPark.name}</h2>
          {carPark.address && (
            <p className="carpark-card-line carpark-card-soft">
              <LocationOnIcon />
              <span>{carPark.address}</span>
            </p>
          )}
        </div>
        {drive && (
          <p className="carpark-card-line">
            <DriveEtaIcon />
            <span>
              <strong>{drive.duration}</strong>
              {` drive \u00b7 ${drive.distance}`}
            </span>
          </p>
        )}
        <CarParkRates />
        <div className="carpark-card-actions">
          <button
            type="button"
            className="carpark-card-directions"
            onClick={onDirections}
          >
            <DirectionsIcon /> Directions
          </button>
          <button
            type="button"
            className="carpark-card-round carpark-card-heart"
            aria-label="Favourite"
            aria-pressed={favourite}
            onClick={onToggleFavourite}
          >
            {favourite ? <FavoriteIcon /> : <FavoriteBorderIcon />}
          </button>
        </div>
      </div>
    </section>
  );
}

export default CarParkCard;
