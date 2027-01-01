// The pick sections of the gallery (ORC-417): the selects, the menu, the chips, the tokens and the picker.
import { useState } from "react";
import { AccentSwatch } from "../../AccentSwatch.tsx";
import { Autocomplete } from "../../Autocomplete.tsx";
import { Button } from "../../Button.tsx";
import { AddChip, Chips } from "../../Chips.tsx";
import { Combobox } from "../../Combobox.tsx";
import type { ListItem } from "../../ListModal.tsx";
import { Menu, type MenuItem } from "../../Menu.tsx";
import { NumberToggle } from "../../NumberToggle.tsx";
import { AddButton, Picker } from "../../Picker.tsx";
import { PictureSelect } from "../../PictureSelect.tsx";
import { Select, SelectBox, type SelectOption } from "../../Select.tsx";
import { Sticker } from "../../Sticker.tsx";
import { TextInput } from "../../TextInput.tsx";
import { Token, Tokens } from "../../Token.tsx";
import { ACCENT_COLORS, type AccentColor } from "../../tape-style.ts";
import { Example, Examples, type GallerySection, Said, useFakeBusy } from "../parts.tsx";

const FRUIT: readonly SelectOption<string>[] = [
  ["apple", "Apple"],
  ["pear", "Pear"],
  ["plum", "Plum"],
  ["fig", "Fig"],
  ["quince", "Quince"],
];

const CITIES = ["Amsterdam", "Athens", "Bergen", "Berlin", "Bogota", "Cairo", "Dublin", "Lagos", "Lima", "Lisbon", "Oslo", "Osaka", "Porto", "Quito"];

function Selects() {
  const [fruit, setFruit] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>("pear");
  const [unknown, setUnknown] = useState<string | null>("mango");
  const [size, setSize] = useState<number | null>(2);
  const [color, setColor] = useState<string | null>("red");
  return (
    <Examples>
      <Example label="Nothing picked, a placeholder">
        <Select aria-label="Fruit" value={fruit} options={FRUIT} onValueChange={setFruit} placeholder="Pick a fruit" className="w-44" />
      </Example>
      <Example label="A value picked">
        <Select aria-label="Fruit, picked" value={picked} options={FRUIT} onValueChange={setPicked} className="w-44" />
      </Example>
      <Example label="A value that is no option">
        <Select aria-label="Fruit, unknown" value={unknown} options={FRUIT} onValueChange={setUnknown} placeholder="Not in the list" className="w-44" />
      </Example>
      <Example label="Disabled">
        <Select aria-label="Fruit, locked" value="plum" options={FRUIT} onValueChange={() => {}} disabled className="w-44" />
      </Example>
      <Example label="Select boxes in a row">
        <div className="flex flex-wrap gap-2">
          <SelectBox
            label="Size"
            value={size}
            options={[
              [1, "S"],
              [2, "M"],
              [3, "L"],
            ]}
            onValueChange={setSize}
            className="w-24"
          />
          <SelectBox
            label="Color"
            value={color}
            options={[
              ["red", "Red"],
              ["blue", "Blue"],
            ]}
            onValueChange={setColor}
            className="w-24"
          />
          <SelectBox label="Fruit" value="fig" options={FRUIT} onValueChange={() => {}} disabled className="w-24" />
        </div>
      </Example>
    </Examples>
  );
}

function Comboboxes() {
  const [list, setList] = useState<string[]>([]);
  return (
    <Examples>
      <Example label="Type to filter, pick to add">
        <Combobox
          aria-label="Add a city"
          placeholder="Add a city…"
          options={CITIES.filter((city) => !list.includes(city)).map((city) => [city, city] as const)}
          onPick={(city) => setList([...list, city])}
          className="w-56 max-w-full"
        />
        <p className="mt-1 text-sm text-ink-muted">{list.length === 0 ? "No cities yet." : list.join(", ")}</p>
      </Example>
      <Example label="Empty list: it shows No match">
        <Combobox aria-label="Add a tool" placeholder="Add a tool…" options={[]} onPick={() => {}} className="w-56 max-w-full" />
      </Example>
    </Examples>
  );
}

function Autocompletes() {
  const [city, setCity] = useState("");
  const [town, setTown] = useState("Porto");
  const [port, setPort] = useState("Porto");
  return (
    <Examples>
      <Example label="Empty, with a placeholder">
        <Autocomplete aria-label="City" value={city} onValueChange={setCity} suggestions={CITIES} placeholder="Type a city" className="w-56 max-w-full" />
      </Example>
      <Example label="With a text">
        <Autocomplete aria-label="Town" value={town} onValueChange={setTown} suggestions={CITIES} className="w-56 max-w-full" />
      </Example>
      <Example label="openOnClick: a click opens the list, and a text that is a suggestion shows each suggestion">
        <Autocomplete aria-label="Port" value={port} onValueChange={setPort} suggestions={CITIES} openOnClick className="w-56 max-w-full" />
      </Example>
    </Examples>
  );
}

const ACTIONS: readonly MenuItem<string>[] = [
  ["copy", "Copy"],
  ["rename", "Rename"],
  ["export", "Export", "new"],
  ["delete", "Delete"],
];

const SORTS: readonly MenuItem<string>[] = [
  ["name", "By name"],
  ["price", "By price"],
  ["date", "By date"],
];

function Menus() {
  const [said, setSaid] = useState("Pick an item.");
  const [sort, setSort] = useState("name");
  const [colors, setColors] = useState<string[]>(["red"]);
  const toggle = (color: string) => setColors(colors.includes(color) ? colors.filter((c) => c !== color) : [...colors, color]);
  return (
    <>
      <Examples>
        <Example label="Ghost, small (default)">
          <Menu label="Actions" items={ACTIONS} onPick={(value) => setSaid(`You picked "${value}".`)} />
        </Example>
        <Example label="Normal, with an icon and a title">
          <Menu label="Tools" size="normal" icon="pencil" title="Tools of the file" items={ACTIONS} onPick={(value) => setSaid(`You picked "${value}".`)} />
        </Example>
        <Example label="Large">
          <Menu label="More" size="large" items={ACTIONS} onPick={(value) => setSaid(`You picked "${value}".`)} />
        </Example>
        <Example label="Checked: one of its items">
          <Menu label={`Sort: ${SORTS.find(([v]) => v === sort)?.[1]}`} title="Sort" checked={sort} items={SORTS} onPick={setSort} />
        </Example>
        <Example label="Checked values: a filter that stays open">
          <Menu
            label={`Colors (${colors.length})`}
            title="Show colors"
            checkedValues={colors}
            items={[
              ["red", "Red"],
              ["green", "Green"],
              ["blue", "Blue"],
            ]}
            onPick={toggle}
          />
        </Example>
        <Example label="Bare: a box opens it">
          <Menu
            variant="bare"
            label="Change the city"
            items={CITIES.slice(0, 4).map((city) => [city, city] as const)}
            onPick={(city) => setSaid(`City: ${city}.`)}
            className="border border-rule-strong px-3 py-2 text-left"
          >
            <span className="block font-sans text-[11px] text-ink-muted uppercase">City</span>
            Amsterdam
          </Menu>
        </Example>
      </Examples>
      <Said>{said}</Said>
    </>
  );
}

const SHELVES = [1, 2, 3, 4, 5, 6];

function ChipsExamples() {
  const [shelves, setShelves] = useState<number[]>([2, 5]);
  const [full, setFull] = useState<number[]>([1, 2, 3]);
  const [empty, setEmpty] = useState<number[]>([]);
  const [said, setSaid] = useState("");
  return (
    <>
      <Examples>
        <Example label="Chips with names">
          <Chips values={shelves} options={SHELVES} onValuesChange={setShelves} addLabel="Add a shelf" name={(n) => `Shelf ${n}`} />
        </Example>
        <Example label="Empty">
          <Chips values={empty} options={[10, 20, 30]} onValuesChange={setEmpty} addLabel="Add a size" />
        </Example>
        <Example label="Full: no add menu">
          <Chips values={full} options={[1, 2, 3]} onValuesChange={setFull} addLabel="Add a row" name={(n) => `Row ${n}`} />
        </Example>
        <Example label="Add chip">
          <AddChip label="Add a tool" onClick={() => setSaid("The add chip opens a list in the app.")} />
        </Example>
        <Example label="Add chip, disabled">
          <AddChip label="Add a color" disabled />
        </Example>
      </Examples>
      <Said>{said}</Said>
    </>
  );
}

const BASKET = ["Apples", "Pears", "Plums"];

function TokensExamples() {
  const [basket, setBasket] = useState(BASKET);
  const [busy, startBusy] = useFakeBusy();
  const [slot, setSlot] = useState("Hammer");
  const [open, setOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [label, setLabel] = useState("Blue");
  const [count, setCount] = useState<number | null>(2);
  const tools = ["Hammer", "Saw", "Chisel", "Wrench"];
  return (
    <Examples stack>
      <Example label="Tokens with an X: remove one, the focus goes to the next">
        <Tokens>
          {basket.map((fruit) => (
            <Token key={fruit} label={fruit} onRemove={() => setBasket(basket.filter((f) => f !== fruit))} />
          ))}
        </Tokens>
        {basket.length === 0 && (
          <Button variant="link" onClick={() => setBasket(BASKET)}>
            Put the fruit back
          </Button>
        )}
      </Example>
      <Example label="Looks">
        <Tokens>
          <Token label="Plain, no X" />
          <Token label="Dashed" look="dashed" note="added by the app" />
          <Token label="Marked" marked note="changed" />
          <Token label="A long text that wraps inside the token on a narrow page" />
        </Tokens>
      </Example>
      <Example label="Page markers: with an X, with no X, with a border, one that the app added, and with a button">
        <Tokens>
          <Token label="Ripe" marker="var(--flag-green)" onRemove={() => {}} />
          <Token label="Read only" marker="var(--flag-purple)" />
          <Token label="Important" marker="var(--flag-yellow)" className="[--marker-border:2px]" onRemove={() => {}} />
          <Token label="Added" marker="var(--flag-orange)" look="dashed" note="by the app" />
          <Token label="On loan" marker="var(--flag-green)" endAction={{ label: "Put back", onClick: () => {} }} />
        </Tokens>
      </Example>
      <Example label="Busy X: click it">
        <Tokens>
          <Token label="Lisbon" busy={busy} onRemove={startBusy} />
        </Tokens>
      </Example>
      <Example label="The text opens: a slot that holds one value">
        <Token
          label={slot}
          openHint="Change"
          openName={`Change tool ${slot}`}
          onOpen={() => setSlot(tools[(tools.indexOf(slot) + 1) % tools.length] ?? "Hammer")}
          removeName={slot === "Hammer" ? undefined : `Put back Hammer`}
          onRemove={slot === "Hammer" ? undefined : () => setSlot("Hammer")}
        />
      </Example>
      <Example label="The text opens a popup">
        <Tokens>
          <Token
            label={label}
            popup={{
              open,
              onOpenChange: setOpen,
              title: "Name of the color",
              children: <TextInput aria-label="Name" value={label} onValueChange={setLabel} width="short" />,
            }}
          />
          <Token
            label="Hover me"
            popupOnHover
            popup={{ open: hoverOpen, onOpenChange: setHoverOpen, title: "A note", children: <p className="text-sm">A mouse over the token opens this.</p> }}
          />
        </Tokens>
      </Example>
      <Example label="A group with a control">
        <Token label="Crates" groupName="Crates">
          <NumberToggle aria-label="Number of crates" size="small" value={count} values={[1, 2, 3]} onValueChange={setCount} />
        </Token>
      </Example>
    </Examples>
  );
}

const PARTS: readonly ListItem<string>[] = [
  { value: "bolt", label: "Bolt", example: "A short metal pin", group: "Metal" },
  { value: "nail", label: "Nail", group: "Metal" },
  { value: "hinge", label: "Hinge", group: "Metal", unavailable: "Out of stock" },
  { value: "screw", label: "Screw", group: "Metal", busy: true },
  { value: "dowel", label: "Dowel", example: "A round wood pin", group: "Wood" },
  { value: "plank", label: "Plank", group: "Wood" },
  { value: "glue", label: "Glue", group: "Other" },
  { value: "tape", label: "Tape", group: "Other" },
];

const MAX_PARTS = 3;

const SPELLS: readonly ListItem<string>[] = [
  { value: "shield", label: "Shield" },
  { value: "light", label: "Light" },
  { value: "shape-water", label: "Shape Water", note: "not in your content" },
];

function Pickers() {
  const [parts, setParts] = useState<string[]>(["nail"]);
  const [first, setFirst] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>(["Oslo"]);
  const [spells, setSpells] = useState<string[]>(["shield", "shape-water"]);
  const [said, setSaid] = useState("");
  const blocked = parts.length >= MAX_PARTS ? "Remove a part first." : undefined;
  return (
    <>
      <Examples stack>
        <Example label={`Picker with groups, a locked row, a busy row and at most ${MAX_PARTS} picks`}>
          <Picker label="Add a part" options={PARTS} value={parts} onValueChange={setParts} blocked={blocked} reserve={1} />
        </Example>
        <Example label="Add button first, with search, empty">
          <Picker
            label="Add a fruit"
            title="Fruit"
            options={FRUIT.map(([value, label]) => ({ value, label }))}
            value={first}
            onValueChange={setFirst}
            search
            addFirst
            reserve={1}
            pickedText={(n) => `${n} in the bowl`}
          />
        </Example>
        <Example label="A token with a note: a stored pick that the list does not have">
          <Picker label="Add a spell" options={SPELLS} value={spells} onValueChange={setSpells} />
        </Example>
        <Example label="Full list: no options remain">
          <Picker label="Add a city" options={[{ value: "Oslo", label: "Oslo" }]} value={cities} onValueChange={setCities} />
        </Example>
        <Example label="Add button alone, with a count">
          <AddButton label="Add a tool" remaining={15} onClick={() => setSaid("The add button opens a list in the app.")} />
        </Example>
        <Example label="Add button with a detail">
          <AddButton label="Add a color" detail="Red, Green, Blue, Teal, Amber and more" onClick={() => setSaid("The add button opens a list in the app.")} />
        </Example>
        <Example label="Add button, blocked">
          <AddButton label="Add a city" remaining={4} blocked="Remove a city first." />
        </Example>
        <Example label="Add button, disabled">
          <AddButton label="Add a shelf" disabled />
        </Example>
        <Example label="Add button, aria-busy">
          <AddButton label="Add a crate" remaining={2} aria-busy />
        </Example>
      </Examples>
      <Said>{said}</Said>
    </>
  );
}

const FEW_ICONS = [
  ["leaf", "Leaf"],
  ["paw", "Paw"],
  ["key", "Key"],
  ["bell", "Bell"],
  ["mug", "Mug"],
] as const;

/** A group with no name, and two groups with names. */
function PictureSelects() {
  const [color, setColor] = useState<AccentColor | undefined>();
  const [icon, setIcon] = useState<(typeof FEW_ICONS)[number][0] | undefined>("paw");
  const icons = FEW_ICONS.map(([value, name]) => ({ value, name, picture: <Sticker icon={value} color="teal" /> }));
  return (
    <Examples>
      <Example label="The default picked, one group" className="w-56">
        <PictureSelect<AccentColor>
          label="Color"
          value={color}
          onValueChange={setColor}
          picture={<AccentSwatch color={color ?? "gray"} />}
          defaultOption={{ name: "Default", picture: <AccentSwatch color="gray" /> }}
          groups={[
            {
              options: (Object.keys(ACCENT_COLORS) as AccentColor[]).map((value) => ({
                value,
                name: ACCENT_COLORS[value].name,
                picture: <AccentSwatch color={value} />,
              })),
            },
          ]}
          columns={7}
        />
      </Example>
      <Example label="A pick, two groups with headings" className="w-56">
        <PictureSelect
          label="Icon"
          value={icon}
          onValueChange={setIcon}
          picture={<Sticker icon={icon ?? "potion"} color="teal" size={24} />}
          defaultOption={{ name: "Default", picture: <Sticker icon="potion" color="teal" /> }}
          groups={[
            { name: "Outside", options: icons.slice(0, 2) },
            { name: "Inside", options: icons.slice(2) },
          ]}
          columns={5}
        />
      </Example>
    </Examples>
  );
}

export const PICK_SECTIONS: readonly GallerySection[] = [
  { id: "select", title: "Select and select box", shows: ["Select", "SelectBox"], Body: Selects },
  { id: "picture-select", title: "Picture select", shows: ["PictureSelect", "AccentSwatch"], Body: PictureSelects },
  { id: "combobox", title: "Combobox", shows: ["Combobox"], Body: Comboboxes },
  { id: "autocomplete", title: "Autocomplete", shows: ["Autocomplete"], Body: Autocompletes },
  { id: "menu", title: "Menu", shows: ["Menu"], Body: Menus },
  { id: "chips", title: "Chips and add chip", shows: ["Chips", "AddChip"], Body: ChipsExamples },
  { id: "token", title: "Token and tokens", shows: ["Token", "Tokens"], Body: TokensExamples },
  { id: "picker", title: "Picker and add button", shows: ["Picker", "AddButton"], Body: Pickers },
];
