import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "@/App";
import { session } from "@/lib/session";

describe("App routing", () => {
  beforeEach(() => {
    session.clear();
    window.history.replaceState({}, "", "/");
  });

  afterEach(cleanup);

  it("redirects unauthenticated users to login without demo credentials", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByText(/Demo mode/)).not.toBeInTheDocument();
  });
});
