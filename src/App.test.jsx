import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

// A fresh App whose sign-up page file behaves as `signUpFile` says.
const openSignInWith = async (signUpFile) => {
  vi.resetModules();
  vi.doMock("./pages/AuthenticatorUI/SignUp", signUpFile);
  const { default: FreshApp } = await import("./App");
  window.history.pushState({}, "", "/");
  render(<FreshApp />);
};
const neverArrives = () => new Promise(() => {});
const tapSignUp = () => {
  const link = screen.queryByText("Don't have an account? Sign Up");
  if (link) fireEvent.click(link);
};

test("a tap on a slow page shows the loading sign", async () => {
  await openSignInWith(neverArrives);
  tapSignUp();
  expect(await screen.findByText("Loading…", {}, { timeout: 500 })).toBeInTheDocument();
}, 20000);

test("after a double tap on a slow page, one Back shows sign-in", async () => {
  await openSignInWith(neverArrives);
  tapSignUp();
  await new Promise((done) => setTimeout(done, 100));
  tapSignUp();
  window.history.back();
  await new Promise((done) => setTimeout(done, 200));
  expect(window.location.pathname).toBe("/");
  expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
}, 20000);

test("Back from the failed-page message shows the page of that address", async () => {
  await openSignInWith(() => {
    throw new Error("page file blocked");
  });
  tapSignUp();
  expect(await screen.findByRole("alert", {}, { timeout: 5000 })).toBeInTheDocument();
  window.history.back();
  await waitFor(() => expect(screen.getByLabelText(/password/i)).toBeInTheDocument());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
}, 20000);
