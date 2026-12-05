import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "@/App";
import { session } from "@/api";

describe("App routing", () => {
  beforeEach(() => {
    session.clear();
    window.history.replaceState({}, "", "/");
  });

  afterEach(cleanup);

  it("shows the public home page to unauthenticated visitors", async () => {
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Your care, organized in one place." }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Log in" })).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
  });
});
