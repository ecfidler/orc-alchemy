// The ids of features and of pick groups (ORC-466, docs/design/features-and-traits.md, "The id of a feature").
import { expect, test } from "vitest";
import { featureId, pickGroup } from "./feature-path.ts";

test("featureId and pickGroup", () => {
  expect(featureId({ kind: "class", key: "cleric", subclass: "life-domain" }, "Channel Divinity")).toBe("class/cleric/Channel Divinity");
  expect(featureId({ kind: "feat", key: "grappler" }, "Grappler")).toBe("feat/grappler/Grappler");
  expect(featureId({ kind: "background" }, "Shelter of the Faithful")).toBe("background/Shelter of the Faithful");
  expect(featureId({ kind: "item", key: "other-magic-items/alchemy-jug" }, "Pour Liquid")).toBe("other/Pour Liquid");
  expect(pickGroup("warlock", { key: "eldritch-invocations", name: "Eldritch Invocations" })).toEqual({
    kind: "pick",
    id: "pick/warlock/eldritch-invocations",
    key: "eldritch-invocations",
    name: "Eldritch Invocations",
  });
});
