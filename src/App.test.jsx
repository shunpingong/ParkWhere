import { render, screen } from "@testing-library/react";
import App from "./App";

test("the login page is the start page", () => {
  window.history.pushState({}, "", "/");
  render(<App />);
  expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
});

test.each([
  ["/signup", "Sign up"],
  ["/forgotpassword", "Reset Your Password"],
  ["/no-such-page", "Oops! You seem to be lost."],
])("%s renders", async (path, heading) => {
  window.history.pushState({}, "", path);
  render(<App />);
  // Pages are loaded when opened, so wait for the page's own heading.
  expect(await screen.findByRole("heading", { name: heading }, { timeout: 15000 })).toBeInTheDocument();
}, 20000);
