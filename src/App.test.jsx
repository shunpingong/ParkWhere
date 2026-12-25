import { render, screen } from "@testing-library/react";
import App from "./App";

test("the login page is the start page", () => {
  window.history.pushState({}, "", "/");
  render(<App />);
  expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
});

test.each(["/signup", "/forgotpassword", "/no-such-page"])("%s renders", (path) => {
  window.history.pushState({}, "", path);
  const { container } = render(<App />);
  expect(container.textContent.trim()).not.toBe("");
});
