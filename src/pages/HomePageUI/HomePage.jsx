import React, { useEffect } from "react";
import { Box } from "@mui/material";
import { auth } from "../../backend/firebase";
import { useNavigate } from "react-router-dom";
import Gmap from "../../components/Maps/Gmap";
import Header from "../../components/Header";

/**
 * A component for displaying home page UI.
 * @component
 * @returns {JSX.Element} Home Page UI.
 */
export default function HomePage() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.currentUser) {
      // No authenticated user, redirect to login page
      navigate("/");
    }
  }, [navigate]);

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        height: "100vh",
        // Without the part that the address bar of a phone covers.
        "@supports (height: 100dvh)": { height: "100dvh" },
      }}
    >
      <Header />
      {/* ParkWhere map Component */}
      <Gmap />
    </Box>
  );
}
