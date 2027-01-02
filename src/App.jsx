import LoginPage from "./pages/AuthenticatorUI/LoginPage";
import React, { Component, lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

// Only the sign-in page is loaded up front; the others are fetched when opened.
const ForgotPassword = lazy(() => import("./pages/AuthenticatorUI/ForgotPassword"));
const SignUp = lazy(() => import("./pages/AuthenticatorUI/SignUp"));
const HomePage = lazy(() => import("./pages/HomePageUI/HomePage"));
const NotFound = lazy(() => import("./pages/AuthenticatorUI/NotFound"));
const ChangePassword = lazy(() => import("./pages/ProfileUI/ChangePassword"));
const EditName = lazy(() => import("./pages/ProfileUI/EditName"));
const UserProfile = lazy(() => import("./pages/ProfileUI/UserProfile"));
const FavouriteCarparks = lazy(() => import("./pages/HomePageUI/FavouriteCarparks"));

// A page file can fail to arrive (no network, or a new release replaced it).
class PageLoadError extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ padding: 24 }}>
        <p>This page did not load.</p>
        <p>
          <a href="/">Go to the sign-in page</a>
        </p>
        <button style={{ minHeight: 44 }} onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}

/**
 * A component for rendering the entire application.
 * @component
 * @returns {JSX.Element} The App component.
 */
function App() {
  return (
    <BrowserRouter>
      <PageLoadError>
        <Suspense fallback={<p style={{ padding: 24 }}>Loading…</p>}>
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route path="/forgotpassword" element={<ForgotPassword />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/homepage" element={<HomePage />} />
            <Route path="*" element={<NotFound />} />
            <Route path="/changepassword" element={<ChangePassword />} />
            <Route path="/editname" element={<EditName />} />
            <Route path="/userprofile" element={<UserProfile />} />
            <Route path="/favouritecarparks" element={<FavouriteCarparks />} />
          </Routes>
        </Suspense>
      </PageLoadError>
    </BrowserRouter>
  );
}

export default App;
