const GenerateDirectionsLink = (destLat, destLng, originLat, originLng) => {
  const confirmed = window.confirm(
    "Are you sure you want to navigate to this car park?"
  );

  if (confirmed) {
    // Without a known origin, Google Maps starts from the current location.
    const origin =
      originLat != null && originLng != null
        ? `&origin=${originLat},${originLng}`
        : "";
    const url = `https://www.google.com/maps/dir/?api=1${origin}&destination=${destLat},${destLng}&travelmode=driving`;
    window.open(url, "_blank");
  }
};

export { GenerateDirectionsLink };
