import React from "react";
import { MarkerF } from "@react-google-maps/api";
import { lotStatus } from "../Carparks/lotStatus";
import { pinIcon } from "./pinIcon";

/**
 * A component for displaying a car park on the map. It is memoised, so a tap on
 * one pin does not redraw the hundreds of others.
 * @component
 * @param {Object} props.carPark - The car park, or its saved copy.
 * @param {Object} [props.live] - The car park from the newest data, if it is there.
 * @param {number} props.now - The time to compare the age of the count with.
 * @param {boolean} props.favourite - Whether the pin has a heart.
 * @param {boolean} props.chosen - Whether the card of this car park is open.
 * @param {function(Object)} props.onChoose - Receives the car park on a tap.
 * @returns {JSX.Element} CarParkPin component.
 */
const CarParkPin = React.memo(function CarParkPin({
  carPark,
  live,
  now,
  favourite,
  chosen,
  onChoose,
}) {
  const status = lotStatus(live, now);
  const count =
    status.free === undefined
      ? "no live count"
      : `${status.free} ${status.free === 1 ? "lot" : "lots"} free`;
  return (
    <MarkerF
      position={carPark}
      options={{
        icon: pinIcon(status, favourite, chosen),
        title: `${carPark.name}, ${count}${favourite ? ", favourite" : ""}`,
        zIndex: chosen ? 2 : 1,
        optimized: false, // a real element, which the keyboard can reach
      }}
      onClick={() => onChoose(carPark)}
    />
  );
});

export default CarParkPin;
