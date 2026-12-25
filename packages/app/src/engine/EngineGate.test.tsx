import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { EngineGate } from "./EngineGate.tsx";
import { engine2014 } from "./engine-2014.ts";

afterEach(cleanup);

test("EngineGate renders its children once the engine has loaded", async () => {
  const Level = () => engine2014().MAX_CHARACTER_LEVEL;
  render(
    <EngineGate>
      <Level />
    </EngineGate>,
  );
  expect(screen.getByRole("status").textContent).toBe("Loading the rules engine…");
  expect(await screen.findByText("20")).toBeTruthy();
});
