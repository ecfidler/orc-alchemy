import type { Page } from "@playwright/test";

// The helpers that the e2e specs of the homebrew forms share.

/** The name in the stored draft of the form with the id (ORC-514), or null when there is none. */
export const draftName = (page: Page, id: string) =>
  page.evaluate(
    (id) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction("formDrafts").objectStore("formDrafts").get(id);
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            open.result.close();
            resolve(get.result?.record["~:name"] ?? null);
          };
        };
      }),
    id,
  );
