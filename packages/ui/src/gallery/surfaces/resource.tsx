// The gallery sections of the resource control (ORC-469, ORC-470): the resource parts of UseBubble, the resource group
// (ResourceGroup, ResourceOption), and the cost buttons (CostButton, CostMenu).
import { useState } from "react";
import { CostButton, CostMenu, type CostUnit, ResourceGroup, ResourceOption } from "../../Resource.tsx";
import { FactLine, UseBubble } from "../../UseBubble.tsx";
import { Example, Examples, type GallerySection, Said } from "../parts.tsx";

const POINT: CostUnit = { one: "steam point", many: "steam points" };
const SPARK: CostUnit = { one: "spark", many: "sparks" };
const DIE: CostUnit = { one: "die", many: "dice" };

/** A count that the example owns, and the line that says what the last cost button did. */
function useCount(start: number) {
  const [spent, setSpent] = useState(start);
  const [said, setSaid] = useState("");
  const spend = (max: number) => (name: string) => (amount: number) => {
    setSpent((now) => Math.min(max, now + amount));
    setSaid(`${name}: ${amount} spent.`);
  };
  return { spent, setSpent, said, setSaid, spend };
}

/** A pool of 20 with a unit and four options; one option costs more than the 3 left. */
function PoolGroup() {
  const steam = useCount(17);
  const left = 20 - steam.spent;
  const spend = steam.spend(20);
  const option = (name: string, cost: number, text: string) => (
    <ResourceOption name={name} mark="Quick" cost={<CostButton name={name} cost={cost} left={left} unit={POINT} onSpend={spend(name)} />}>
      {text}
    </ResourceOption>
  );
  return (
    <>
      <ResourceGroup
        title="Steam"
        tag="Short break"
        pool={20}
        unit="Steam points"
        spent={steam.spent}
        onSpentChange={steam.setSpent}
        options={
          <>
            {option("Vent", 1, "Let out a short jet of steam.")}
            {option("Whistle", 1, "Sound the whistle once.")}
            {option("Glide", 2, "Move twice as far for one minute.")}
            {option("Full purge", 4, "Empty the tank at once. It needs 4 points.")}
            <ResourceOption name="Gauge">Read the gauge. It costs nothing.</ResourceOption>
          </>
        }
      >
        The points of the tank fuel the options of this group.
      </ResourceGroup>
      <Said>{steam.said}</Said>
    </>
  );
}

/** A chosen cost, a two-rule tag, and an option with a free use and a cost. */
function ChosenGroup() {
  const sparks = useCount(0);
  const [free, setFree] = useState(0);
  const left = 5 - sparks.spent;
  return (
    <>
      <ResourceGroup
        title="Sparks"
        tag={["Short break (1)", "Long break"]}
        die="d8"
        uses={5}
        spent={sparks.spent}
        onSpentChange={sparks.setSpent}
        options={
          <>
            <ResourceOption name="Flare" cost={<CostButton name="Flare" cost="choose" left={left} unit={SPARK} onSpend={sparks.spend(5)("Flare")} />}>
              Spend as many sparks as you like. Each one adds a die.
            </ResourceOption>
            <UseBubble
              title="Push"
              mark="Quick"
              tag="Short break"
              uses={1}
              spent={free}
              onSpentChange={setFree}
              action={<CostButton name="Push" cost={1} left={left} unit={DIE} onSpend={sparks.spend(5)("Push")} />}
            >
              One push is free. After that, each push spends a die.
            </UseBubble>
          </>
        }
      >
        Roll a spark die when an option says so.
      </ResourceGroup>
      <Said>{sparks.said}</Said>
    </>
  );
}

const FACTS = [
  { label: "Max size", value: "Small" },
  { label: "Limit", value: "No wings" },
  { label: "Lasts", value: "2 hours" },
];

/** The resource parts of UseBubble: a mark, a unit, a tag of two rules, a die and facts, and the facts alone. */
function BubblePartExamples() {
  const [steam, setSteam] = useState(5);
  const [encore, setEncore] = useState(1);
  const [shape, setShape] = useState(0);
  return (
    <Examples stack>
      <Example label="A mark after the name, a pool with its unit, and a tag of two rules" className="w-full max-w-xl">
        <UseBubble title="Steam" mark="Quick" tag={["Short break (4)", "Long break"]} pool={20} unit="Steam points" spent={steam} onSpentChange={setSteam}>
          The points of the tank.
        </UseBubble>
      </Example>
      <Example label="A die after the circles" className="w-full max-w-xl">
        <UseBubble title="Encore" mark="Quick" tag="Short break" die="d10" uses={4} spent={encore} onSpentChange={setEncore}>
          Give one person an encore die. They add it to one roll in the next ten minutes.
        </UseBubble>
      </Example>
      <Example label="Facts under the text" className="w-full max-w-xl">
        <UseBubble title="Shape change" mark="Slow" tag="Short break" uses={2} spent={shape} onSpentChange={setShape} facts={FACTS}>
          Take the shape of an animal that you have seen.
        </UseBubble>
      </Example>
      <Example label="Facts alone, for an entry with no bubble" className="w-full max-w-xl">
        <FactLine facts={FACTS} />
      </Example>
      <Example label="Unlimited in place of the count" className="w-full max-w-xl">
        <UseBubble title="Hum" tag="At will" unlimited>
          Hum a tune. It never runs out.
        </UseBubble>
      </Example>
    </Examples>
  );
}

/** A name that opens something: the chevron alone closes the group. */
function NameButtonGroup() {
  const [open, setOpen] = useState(true);
  const [said, setSaid] = useState("");
  return (
    <>
      <ResourceGroup
        title="Kettle"
        tag="Each week"
        uses={3}
        open={open}
        onOpenChange={setOpen}
        onOpenPopup={() => setSaid("Kettle: its page opens.")}
        options={<ResourceOption name="Pour">Pour one cup.</ResourceOption>}
      />
      <Said>{said}</Said>
    </>
  );
}

/** The resource group and its options: a pool, Unlimited, all spent, and a name that opens something. */
function GroupExamples() {
  const [said, setSaid] = useState("");
  return (
    <Examples stack>
      <Example label="A pool with its unit, and options with cost buttons; one is disabled" className="w-full max-w-xl">
        <PoolGroup />
      </Example>
      <Example label="Unlimited: the cost buttons stay on and change no count" className="w-full max-w-xl">
        <ResourceGroup
          title="Shape change"
          tag="Short break"
          unlimited
          facts={FACTS.slice(0, 1)}
          options={
            <ResourceOption
              name="Quick shape"
              cost={<CostButton name="Quick shape" cost={1} left="unlimited" onSpend={(n) => setSaid(`Quick shape: ${n} use spent.`)} />}
            >
              Change shape as a quick action.
            </ResourceOption>
          }
        >
          Take the shape of an animal that you have seen.
        </ResourceGroup>
        <Said>{said}</Said>
      </Example>
      <Example label="Spent: the bubble and the line are dashed" className="w-full max-w-xl">
        <ResourceGroup
          title="Tokens"
          tag="Each week"
          pool={10}
          unit="Tokens"
          spent={10}
          options={
            <ResourceOption name="Ride" cost={<CostButton name="Ride" cost={1} left={0} unit={{ one: "token", many: "tokens" }} onSpend={() => {}} />}>
              One ride on the tram.
            </ResourceOption>
          }
        >
          The tokens come back each week.
        </ResourceGroup>
      </Example>
      <Example label="A cost with one more rule: disabled with the reason in a tooltip" className="w-full max-w-xl">
        <ResourceOption name="Glide" cost={<CostButton name="Glide" cost={1} left={2} reason="You cannot glide on the ground." onSpend={() => {}} />}>
          Glide from a high place.
        </ResourceOption>
      </Example>
      <Example label="A cost whose click opens a dialog: the name says what the user does there" className="w-full max-w-xl">
        <ResourceOption name="Paint" cost={<CostButton name="Paint" cost={2} left={3} opens="choose a color" onSpend={() => {}} />}>
          Paint a wall in one of the colors.
        </ResourceOption>
      </Example>
      <Example label="A name that opens something: the chevron alone closes the group" className="w-full max-w-xl">
        <NameButtonGroup />
      </Example>
    </Examples>
  );
}

/** A cost menu over two pools of charges, each with its count left; a pick spends one, and with none left the button is disabled. */
function ChargeMenu() {
  const [left, setLeft] = useState({ small: 0, large: 2 });
  const [said, setSaid] = useState("");
  const items = [
    { value: "small" as const, label: "Small charge", aside: left.small ? `${left.small} left` : "none left", disabled: left.small === 0 },
    { value: "large" as const, label: "Large charge", aside: left.large ? `${left.large} left` : "none left", disabled: left.large === 0 },
  ];
  return (
    <>
      <CostMenu
        name="Flash"
        label="Spend a charge"
        icon="sparkles"
        items={items}
        disabled={left.small + left.large === 0}
        onPick={(value) => {
          setLeft((now) => ({ ...now, [value]: now[value] - 1 }));
          setSaid(`Flash: ${value} charge spent.`);
        }}
      />
      <Said>{said}</Said>
    </>
  );
}

/** The cost buttons: a chosen cost with its popup, a free use with a cost, and the cost menu. */
function CostExamples() {
  return (
    <Examples stack>
      <Example label="A chosen cost opens a popup; a free use with a cost has its button under the tag" className="w-full max-w-xl">
        <ChosenGroup />
      </Example>
      <Example label="A cost menu: each item with its count left; with none left, it is disabled and keeps the focus" className="w-full max-w-xl">
        <ChargeMenu />
      </Example>
    </Examples>
  );
}

export const RESOURCE_SECTIONS: readonly GallerySection[] = [
  { id: "use-bubble-parts", title: "Use bubble: resource parts", shows: ["UseBubble", "FactLine"], Body: BubblePartExamples },
  { id: "resource-group", title: "Resource group", shows: ["ResourceGroup", "ResourceOption"], Body: GroupExamples },
  { id: "cost-button", title: "Cost button", shows: ["CostButton", "CostMenu"], Body: CostExamples },
];
