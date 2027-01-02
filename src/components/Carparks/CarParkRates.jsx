import React from "react";
import Typography from "@mui/material/Typography";

/**
 * Tells the driver where to find the price and hours. The app has no source for
 * them, so it must not show any.
 * @component
 * @returns {JSX.Element} CarParkRates component.
 */
const CarParkRates = () => (
  <Typography variant="body1" fontSize={16}>
    <strong>Price and hours:</strong> Check the sign at the car park
  </Typography>
);

export default CarParkRates;
