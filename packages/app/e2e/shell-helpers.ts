// Helpers for the e2e specs that use the parts of the shell: the page tabs of the rail and the dots of the page.
import type { Page } from "@playwright/test";

/** A page tab of the rail. */
export const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });

/** True when the page column has the dotted background. */
export const dots = (page: Page) => page.getByRole("main").evaluate((main) => getComputedStyle(main).backgroundImage !== "none");
