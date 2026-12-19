import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { write } from "./characters.ts";
import {
  deleteFormDraft,
  deletePackDrafts,
  type FormDraft,
  magicItemDraftId,
  newDraftId,
  packItemDraftId,
  readFormDraft,
  saveFormDraft,
} from "./form-drafts.ts";

const draft = (id: string): FormDraft => ({ id, record: { "~:name": "Changed" }, base: {}, updatedAt: "2026-12-18T15:14:00.000Z" });

test("the id of a draft names the new form, or the pack, the content type and the key of the item, encoded", () => {
  expect(newDraftId("spell")).toBe("new/spell");
  expect(packItemDraftId("My/Spells", "orcpub.dnd.e5/spells", "fire-pop")).toBe("pack/My%2FSpells/orcpub.dnd.e5%2Fspells/fire-pop");
  // The form has the untagged names, and the delete of an item the Transit-tagged ones: the id is the same.
  expect(packItemDraftId("My", "~:orcpub.dnd.e5/spells", "~:fire-pop")).toBe(packItemDraftId("My", "orcpub.dnd.e5/spells", "fire-pop"));
  expect(magicItemDraftId("keen")).toBe("magicItems/keen");
  // A stored item with the key "new" does not share the draft of the new form.
  expect(magicItemDraftId("new")).not.toBe(newDraftId("magicItem"));
  expect(packItemDraftId("My", "orcpub.dnd.e5/spells", "new")).not.toBe(newDraftId("spell"));
});

test("a draft reads back as written, and a stored record that is not a draft is no draft", async () => {
  await saveFormDraft(draft("new/spell"));
  expect(await readFormDraft("new/spell")).toEqual(draft("new/spell"));
  expect(await readFormDraft("new/feat")).toBeUndefined();
  const notARecord = { id: "new/feat", record: "x", base: {}, updatedAt: "2026-12-18T15:14:00.000Z" };
  await write([{ store: "formDrafts", put: notARecord }]);
  expect(await readFormDraft("new/feat")).toBeUndefined();
  const notATime = { ...draft("new/race"), updatedAt: "yesterday" };
  await write([{ store: "formDrafts", put: notATime }]);
  expect(await readFormDraft("new/race")).toBeUndefined();
});

test("the delete of an item takes only its draft; the delete of a pack takes the drafts of its items only", async () => {
  const ids = [
    packItemDraftId("My", "orcpub.dnd.e5/spells", "fire"),
    packItemDraftId("My", "orcpub.dnd.e5/feats", "fire"),
    packItemDraftId("My", "orcpub.dnd.e5/spells", "ice"),
    packItemDraftId("My Spells", "orcpub.dnd.e5/spells", "ice"),
    newDraftId("spell"),
    magicItemDraftId("fire"),
  ];
  for (const id of ids) await saveFormDraft(draft(id));
  await deleteFormDraft(packItemDraftId("My", "~:orcpub.dnd.e5/spells", "~:fire"));
  const left = () => Promise.all(ids.map(readFormDraft));
  expect(await left()).toEqual([undefined, ...ids.slice(1).map(draft)]);
  await deletePackDrafts("My");
  expect(await left()).toEqual([undefined, undefined, undefined, ...ids.slice(3).map(draft)]);
});
