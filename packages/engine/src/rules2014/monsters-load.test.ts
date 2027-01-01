// The load of the SRD 5.1 monsters when the import of the file fails (ORC-655).
import { afterEach, expect, test, vi } from "vitest";
import { readSrd51MonstersJsonSync } from "#srd51-sync";
import { isMonstersLoaded2014, loadMonsters2014, resetMonsters2014ForTest } from "./built-in.ts";

vi.mock("../../content/srd51-monsters.json", () => {
  throw new Error("The module failed");
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetMonsters2014ForTest();
});

test("a load with no connection fails, and the next one reads the file with a plain request", async () => {
  const request = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
  request.mockImplementation(async () => Response.json(readSrd51MonstersJsonSync()));
  vi.stubGlobal("fetch", request);
  await expect(loadMonsters2014()).rejects.toThrow();
  expect(isMonstersLoaded2014()).toBe(false);
  expect((await loadMonsters2014()).monsters).toHaveLength(317);
  expect(String(request.mock.lastCall?.[0])).toMatch(/srd51-monsters\.json$/);
});

test("an answer that is not the file fails with the error of the import", async () => {
  vi.stubGlobal("fetch", async () => new Response("<!doctype html>"));
  await expect(loadMonsters2014()).rejects.toThrow(/mocking a module/);
});
