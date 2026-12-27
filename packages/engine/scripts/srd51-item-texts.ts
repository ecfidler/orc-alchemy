// The SRD 5.1 text of the equipment, the armor and the weapon properties for packages/engine/content/srd51.json
// (ORC-555, ORC-543). `srdName` is the name in the SRD text, where the name of the record is different. An item of a
// group, such as a musical instrument, has the key of the group whose text it shows.

import type { ArmorRecord2014, EquipmentRecord2014, Records2014, WeaponRecord2014 } from "../src/format/srd51-schema.ts";

export const EQUIPMENT_GROUPS: Records2014["equipmentGroups"][] = [
  {
    key: "arcane-focus",
    name: "Arcane Focus",
    text: [
      "An arcane focus is a special item—an [[gear:orb|orb]], a [[gear:crystal|crystal]], a [[gear:rod|rod]], a specially constructed [[gear:staff|staff]], a wand-like length of wood, or some similar item—designed to channel the power of arcane spells. A [[classes:sorcerer|sorcerer]], [[classes:warlock|warlock]], or [[classes:wizard|wizard]] can use such an item as a spellcasting focus.",
    ],
  },
  {
    key: "druidic-focus",
    name: "Druidic Focus",
    text: [
      "A druidic focus might be a [[gear:sprig-of-mistletoe|sprig of mistletoe]] or holly, a [[gear:yew-wand|wand]] or scepter made of yew or another special wood, a [[gear:wooden-staff|staff]] drawn whole out of a living tree, or a [[gear:totem|totem]] object incorporating feathers, fur, bones, and teeth from sacred animals. A [[classes:druid|druid]] can use such an object as a spellcasting focus.",
    ],
  },
  {
    key: "holy-symbol",
    name: "Holy Symbol",
    text: [
      'A holy symbol is a representation of a god or pantheon. It might be an [[gear:amulet|amulet]] depicting a symbol representing a deity, the same symbol carefully engraved or inlaid as an [[gear:emblem|emblem]] on a [[armor:shield|shield]], or a tiny box holding a fragment of a sacred relic. Appendix PH-B "Fantasy-Historical Pantheons" lists the symbols commonly associated with many gods in the multiverse. A [[classes:cleric|cleric]] or [[classes:paladin|paladin]] can use a [[gear:holy-symbol|holy symbol]] as a spellcasting focus. To use the symbol in this way, the caster must hold it in hand, wear it visibly, or bear it on a [[armor:shield|shield]].',
    ],
  },
  {
    key: "artisans-tools",
    name: "Artisan’s Tools",
    text: [
      "These special tools include the items needed to pursue a craft or trade. The table shows examples of the most common types of tools, each providing items related to a single craft. Proficiency with a set of artisan’s tools lets you add your proficiency bonus to any ability checks you make using the tools in your craft. Each type of artisan’s tools requires a separate proficiency.",
    ],
  },
  {
    key: "gaming-set",
    name: "Gaming Set",
    text: [
      "This item encompasses a wide range of game pieces, including dice and decks of cards (for games such as Three-Dragon Ante). A few common examples appear on the Tools table, but other kinds of gaming sets exist. If you are proficient with a gaming set, you can add your proficiency bonus to ability checks you make to play a game with that set. Each type of gaming set requires a separate proficiency.",
    ],
  },
  {
    key: "musical-instrument",
    name: "Musical Instrument",
    text: [
      "Several of the most common types of musical instruments are shown on the table as examples. If you have proficiency with a given musical instrument, you can add your proficiency bonus to any ability checks you make to play music with the instrument. A [[classes:bard|bard]] can use a musical instrument as a spellcasting focus. Each type of musical instrument requires a separate proficiency.",
    ],
  },
  {
    key: "vehicle",
    name: "Vehicle Proficiency",
    text: [
      "If you have proficiency with a certain kind of vehicle (land or water), you can add your proficiency bonus to any check you make to control that kind of vehicle in difficult circumstances.",
    ],
  },
];

export const EQUIPMENT_TEXTS: Readonly<Record<string, Pick<EquipmentRecord2014, "srdName" | "text" | "textGroup">>> = {
  bagpipes: {
    textGroup: "musical-instrument",
  },
  drum: {
    textGroup: "musical-instrument",
  },
  dulcimer: {
    textGroup: "musical-instrument",
  },
  flute: {
    textGroup: "musical-instrument",
  },
  lute: {
    textGroup: "musical-instrument",
  },
  lyre: {
    textGroup: "musical-instrument",
  },
  horn: {
    textGroup: "musical-instrument",
  },
  "pan-flute": {
    textGroup: "musical-instrument",
  },
  shawm: {
    textGroup: "musical-instrument",
  },
  viol: {
    textGroup: "musical-instrument",
  },
  "alchemists-supplies": {
    textGroup: "artisans-tools",
  },
  "brewers-supplies": {
    textGroup: "artisans-tools",
  },
  "calligraphers-supplies": {
    textGroup: "artisans-tools",
  },
  "carpenters-tools": {
    textGroup: "artisans-tools",
  },
  "cartographers-tools": {
    textGroup: "artisans-tools",
  },
  "cobblers-tools": {
    textGroup: "artisans-tools",
  },
  "cooks-utensils": {
    textGroup: "artisans-tools",
  },
  "glassblowers-tools": {
    textGroup: "artisans-tools",
  },
  "jewelers-tools": {
    textGroup: "artisans-tools",
  },
  "leatherworkers-tools": {
    textGroup: "artisans-tools",
  },
  "masons-tools": {
    textGroup: "artisans-tools",
  },
  "painters-supplies": {
    textGroup: "artisans-tools",
  },
  "potters-tools": {
    textGroup: "artisans-tools",
  },
  "smiths-tools": {
    textGroup: "artisans-tools",
  },
  "tinkers-tools": {
    textGroup: "artisans-tools",
  },
  "weavers-tools": {
    textGroup: "artisans-tools",
  },
  "woodcarvers-tools": {
    textGroup: "artisans-tools",
  },
  "disguise-kit": {
    text: [
      "This pouch of cosmetics, hair dye, and small props lets you create disguises that change your physical appearance. Proficiency with this kit lets you add your proficiency bonus to any ability checks you make to create a visual disguise.",
    ],
  },
  "forgery-kit": {
    text: [
      "This small box contains a variety of [[gear:paper|papers]] and [[gear:parchment|parchments]], pens and [[gear:ink|inks]], seals and [[gear:sealing-wax|sealing wax]], gold and silver leaf, and other supplies necessary to create convincing forgeries of physical documents. Proficiency with this kit lets you add your proficiency bonus to any ability checks you make to create a physical forgery of a document.",
    ],
  },
  "herbalism-kit": {
    text: [
      "This kit contains a variety of instruments such as clippers, mortar and pestle, and [[gear:pouch|pouches]] and [[gear:vial|vials]] used by herbalists to create remedies and potions. Proficiency with this kit lets you add your proficiency bonus to any ability checks you make to identify or apply herbs. Also, proficiency with this kit is required to create [[gear:antitoxin|antitoxin]] and [[gear:potion-of-healing|potions of healing]].",
    ],
  },
  "navigators-tools": {
    srdName: "Navigator’s Tools",
    text: [
      "This set of instruments is used for navigation at sea. Proficiency with navigator's tools lets you chart a ship's course and follow navigation charts. In addition, these tools allow you to add your proficiency bonus to any ability check you make to avoid getting lost at sea.",
    ],
  },
  "poisoners-kit": {
    srdName: "Poisoner’s Kit",
    text: [
      "A poisoner’s kit includes the [[gear:vial|vials]], chemicals, and other equipment necessary for the creation of poisons. Proficiency with this kit lets you add your proficiency bonus to any ability checks you make to craft or use poisons.",
    ],
  },
  "thieves-tools": {
    srdName: "Thieves’ Tools",
    text: [
      "This set of tools includes a small file, a set of lock picks, a small mirror mounted on a metal handle, a set of narrow-bladed scissors, and a pair of pliers. Proficiency with these tools lets you add your proficiency bonus to any ability checks you make to disarm traps or open locks.",
    ],
  },
  "dice-set": {
    textGroup: "gaming-set",
  },
  "dragonchess-set": {
    textGroup: "gaming-set",
  },
  "playing-card-set": {
    textGroup: "gaming-set",
  },
  "three-dragon-ante-set": {
    textGroup: "gaming-set",
  },
  "water-vehicles": {
    textGroup: "vehicle",
  },
  "land-vehicles": {
    textGroup: "vehicle",
  },
  arrow: {
    srdName: "Arrows (20)",
  },
  "blowgun-needle": {
    srdName: "Blowgun needles (50)",
  },
  "crossbow-bolt": {
    srdName: "Crossbow bolts (20)",
  },
  "sling-bullet": {
    srdName: "Sling bullets (20)",
  },
  crystal: {
    textGroup: "arcane-focus",
  },
  orb: {
    textGroup: "arcane-focus",
  },
  rod: {
    textGroup: "arcane-focus",
  },
  staff: {
    textGroup: "arcane-focus",
  },
  wand: {
    textGroup: "arcane-focus",
  },
  "sprig-of-mistletoe": {
    textGroup: "druidic-focus",
  },
  totem: {
    textGroup: "druidic-focus",
  },
  "wooden-staff": {
    textGroup: "druidic-focus",
  },
  "yew-wand": {
    textGroup: "druidic-focus",
  },
  amulet: {
    textGroup: "holy-symbol",
  },
  emblem: {
    textGroup: "holy-symbol",
  },
  reliquary: {
    textGroup: "holy-symbol",
  },
  mule: {
    srdName: "Donkey or mule",
  },
  acid: {
    text: [
      "As an action, you can splash the contents of this vial onto a creature within 5 feet of you or throw the vial up to 20 feet, shattering it on impact. In either case, make a ranged attack against a creature or object, treating the acid as an improvised weapon. On a hit, the target takes 2d6 acid damage.",
    ],
  },
  "alchemist-s-fire": {
    srdName: "Alchemist’s Fire",
    text: [
      "This sticky, adhesive fluid ignites when exposed to air. As an action, you can throw this flask up to 20 feet, shattering it on impact. Make a ranged attack against a creature or object, treating the alchemist's fire as an improvised weapon. On a hit, the target takes 1d4 fire damage at the start of each of its turns. A creature can end this damage by using its action to make a DC 10 Dexterity check to extinguish the flames.",
    ],
  },
  antitoxin: {
    text: [
      "A creature that drinks this vial of liquid gains advantage on saving throws against poison for 1 hour. It confers no benefit to undead or constructs.",
    ],
  },
  "ball-bearings": {
    srdName: "Ball Bearings",
    text: [
      "As an action, you can spill these tiny metal balls from their pouch to cover a level, square area that is 10 feet on a side. A creature moving across the covered area must succeed on a DC 10 Dexterity saving throw or fall prone. A creature moving through the area at half speed doesn’t need to make the save.",
    ],
  },
  "block-and-tackle": {
    srdName: "Block and Tackle",
    text: [
      "A set of pulleys with a cable threaded through them and a hook to attach to objects, a block and tackle allows you to hoist up to four times the weight you can normally lift.",
    ],
  },
  book: {
    text: [
      "A book might contain poetry, historical accounts, information pertaining to a particular field of lore, diagrams and notes on gnomish contraptions, or just about anything else that can be represented using text or pictures. A book of spells is a [[gear:spellbook|spellbook]] (described later in this section).",
    ],
  },
  caltrops: {
    text: [
      "As an action, you can spread a bag of caltrops to cover a square area that is 5 feet on a side. Any creature that enters the area must succeed on a DC 15 Dexterity saving throw or stop moving this turn and take 1 piercing damage. Taking this damage reduces the creature’s walking speed by 10 feet until the creature regains at least 1 hit point. A creature moving through the area at half speed doesn’t need to make the save.",
    ],
  },
  candle: {
    text: ["For 1 hour, a candle sheds bright light in a 5-foot radius and dim light for an additional 5 feet."],
  },
  "case-crossbow-bolt": {
    srdName: "Case, Crossbow Bolt",
    text: ["This wooden case can hold up to twenty [[gear:crossbow-bolt|crossbow bolts]]."],
  },
  "case-map-or-scroll": {
    srdName: "Case, Map or Scroll",
    text: [
      "This cylindrical leather case can hold up to ten rolled-up sheets of [[gear:paper|paper]] or five rolled-up sheets of [[gear:parchment|parchment]].",
    ],
  },
  chain: {
    text: ["A chain has 10 hit points. It can be burst with a successful DC 20 Strength check."],
  },
  chalk: {
    srdName: "Chalk (1 piece)",
  },
  "climber-s-kit": {
    srdName: "Climber’s Kit",
    text: [
      "A climber’s kit includes special pitons, boot tips, gloves, and a harness. You can use the climber’s kit as an action to anchor yourself; when you do, you can’t fall more than 25 feet from the point where you anchored yourself, and you can’t climb more than 25 feet away from that point without undoing the anchor.",
    ],
  },
  "component-pouch": {
    srdName: "Component Pouch",
    text: [
      "A component pouch is a small, watertight leather belt pouch that has compartments to hold all the material components and other special items you need to cast your spells, except for those components that have a specific cost (as indicated in a spell's description).",
    ],
  },
  crowbar: {
    text: ["Using a crowbar grants advantage to Strength checks where the crowbar’s leverage can be applied."],
  },
  "fishing-tackle": {
    srdName: "Fishing Tackle",
    text: ["This kit includes a wooden rod, silken line, corkwood bobbers, steel hooks, lead sinkers, velvet lures, and narrow netting."],
  },
  "healer-s-kit": {
    srdName: "Healer’s Kit",
    text: [
      "This kit is a leather pouch containing bandages, salves, and splints. The kit has ten uses. As an action, you can expend one use of the kit to stabilize a creature that has 0 hit points, without needing to make a Wisdom (Medicine) check.",
    ],
  },
  "holy-water": {
    srdName: "Holy Water",
    text: [
      "As an action, you can splash the contents of this flask onto a creature within 5 feet of you or throw it up to 20 feet, shattering it on impact. In either case, make a ranged attack against a target creature, treating the holy water as an improvised weapon. If the target is a fiend or undead, it takes 2d6 radiant damage. A [[classes:cleric|cleric]] or [[classes:paladin|paladin]] may create holy water by performing a special ritual. The ritual takes 1 hour to perform, uses 25 gp worth of powdered silver, and requires the caster to expend a 1st-level spell slot.",
    ],
  },
  "holy-symbol": {
    textGroup: "holy-symbol",
  },
  "hunting-trap": {
    srdName: "Hunting Trap",
    text: [
      "When you use your action to set it, this trap forms a saw-toothed steel ring that snaps shut when a creature steps on a pressure plate in the center. The trap is affixed by a heavy chain to an immobile object, such as a tree or a spike driven into the ground. A creature that steps on the plate must succeed on a DC 13 Dexterity saving throw or take 1d4 piercing damage and stop moving. Thereafter, until the creature breaks free of the trap, its movement is limited by the length of the chain (typically 3 feet long). A creature can use its action to make a DC 13 Strength check, freeing itself or another creature within its reach on a success. Each failed check deals 1 piercing damage to the trapped creature.",
    ],
  },
  ink: {
    srdName: "Ink (1 ounce bottle)",
  },
  lamp: {
    text: [
      "A lamp casts bright light in a 15-foot radius and dim light for an additional 30 feet. Once lit, it burns for 6 hours on a flask (1 pint) of [[gear:oil|oil]].",
    ],
  },
  "lantern-bullseye": {
    srdName: "Lantern, Bullseye",
    text: [
      "A bullseye lantern casts bright light in a 60-foot cone and dim light for an additional 60 feet. Once lit, it burns for 6 hours on a flask (1 pint) of [[gear:oil|oil]].",
    ],
  },
  "lantern-hooded": {
    srdName: "Lantern, Hooded",
    text: [
      "A hooded lantern casts bright light in a 30-foot radius and dim light for an additional 30 feet. Once lit, it burns for 6 hours on a flask (1 pint) of [[gear:oil|oil]]. As an action, you can lower the hood, reducing the light to dim light in a 5-foot radius.",
    ],
  },
  lock: {
    text: [
      "A key is provided with the lock. Without the key, a creature proficient with [[gear:thieves-tools|thieves’ tools]] can pick this lock with a successful DC 15 Dexterity check. Your GM may decide that better locks are available for higher prices.",
    ],
  },
  "magnifying-glass": {
    srdName: "Magnifying Glass",
    text: [
      "This lens allows a closer look at small objects. It is also useful as a substitute for flint and steel when starting fires. Lighting a fire with a magnifying glass requires light as bright as sunlight to focus, tinder to ignite, and about 5 minutes for the fire to ignite. A magnifying glass grants advantage on any ability check made to appraise or inspect an item that is small or highly detailed.",
    ],
  },
  manacles: {
    text: [
      "These metal restraints can bind a Small or Medium creature. Escaping the manacles requires a successful DC 20 Dexterity check. Breaking them requires a successful DC 20 Strength check. Each set of manacles comes with one key. Without the key, a creature proficient with [[gear:thieves-tools|thieves’ tools]] can pick the manacles’ lock with a successful DC 15 Dexterity check. Manacles have 15 hit points.",
    ],
  },
  "mess-kit": {
    srdName: "Mess Kit",
    text: [
      "This tin box contains a cup and simple cutlery. The box clamps together, and one side can be used as a cooking pan and the other as a plate or shallow bowl.",
    ],
  },
  oil: {
    text: [
      "Oil usually comes in a clay flask that holds 1 pint. As an action, you can splash the oil in this flask onto a creature within 5 feet of you or throw it up to 20 feet, shattering it on impact. Make a ranged attack against a target creature or object, treating the oil as an improvised weapon. On a hit, the target is covered in oil. If the target takes any fire damage before the oil dries (after 1 minute), the target takes an additional 5 fire damage from the burning oil. You can also pour a flask of oil on the ground to cover a 5-foot-square area, provided that the surface is level. If lit, the oil burns for 2 rounds and deals 5 fire damage to any creature that enters the area or ends its turn in the area. A creature can take this damage only once per turn.",
    ],
  },
  paper: {
    srdName: "Paper (one sheet)",
  },
  parchment: {
    srdName: "Parchment (one sheet)",
  },
  perfume: {
    srdName: "Perfume (vial)",
  },
  "poison-basic": {
    srdName: "Poison, Basic",
    text: [
      "You can use the poison in this vial to coat one slashing or piercing weapon or up to three pieces of ammunition. Applying the poison takes an action. A creature hit by the poisoned weapon or ammunition must make a DC 10 Constitution saving throw or take 1d4 poison damage. Once applied, the poison retains potency for 1 minute before drying.",
    ],
  },
  "potion-of-healing": {
    srdName: "Potion of Healing",
    text: ["A character who drinks the magical red fluid in this vial regains 2d4 + 2 hit points. Drinking or administering a potion takes an action."],
  },
  pouch: {
    text: [
      "A cloth or leather pouch can hold up to 20 [[gear:sling-bullet|sling bullets]] or 50 [[gear:blowgun-needle|blowgun needles]], among other things. A compartmentalized pouch for holding spell components is called a [[gear:component-pouch|component pouch]] (described earlier in this section).",
    ],
  },
  quiver: {
    text: ["A quiver can hold up to 20 [[gear:arrow|arrows]]."],
  },
  "ram-portable": {
    srdName: "Ram, Portable",
    text: [
      "You can use a portable ram to break down doors. When doing so, you gain a +4 bonus on the Strength check. One other character can help you use the ram, giving you advantage on this check.",
    ],
  },
  "rations-1-day-": {
    srdName: "Rations",
    text: ["Rations consist of dry foods suitable for extended travel, including jerky, dried fruit, hardtack, and nuts."],
  },
  "rope-hempen": {
    srdName: "Rope",
    text: ["Rope, whether made of hemp or silk, has 2 hit points and can be burst with a DC 17 Strength check."],
  },
  "rope-silk": {
    srdName: "Rope",
    text: ["Rope, whether made of hemp or silk, has 2 hit points and can be burst with a DC 17 Strength check."],
  },
  "scale-merchant-s": {
    srdName: "Scale, Merchant’s",
    text: [
      "A scale includes a small balance, pans, and a suitable assortment of weights up to 2 pounds. With it, you can measure the exact weight of small objects, such as raw precious metals or trade goods, to help determine their worth.",
    ],
  },
  spellbook: {
    text: ["Essential for [[classes:wizard|wizards]], a spellbook is a leather-bound tome with 100 blank vellum pages suitable for recording spells."],
  },
  "spikes-iron": {
    srdName: "Spikes, iron (10)",
  },
  spyglass: {
    text: ["Objects viewed through a spyglass are magnified to twice their size."],
  },
  "tent-two-person": {
    srdName: "Tent",
    text: ["A simple and portable canvas shelter, a tent sleeps two."],
  },
  tinderbox: {
    text: [
      "This small container holds flint, fire steel, and tinder (usually dry cloth soaked in light oil) used to kindle a fire. Using it to light a [[gear:torch|torch]]—or anything else with abundant, exposed fuel—takes an action. Lighting any other fire takes 1 minute.",
    ],
  },
  torch: {
    text: [
      "A torch burns for 1 hour, providing bright light in a 20-foot radius and dim light for an additional 20 feet. If you make a melee attack with a burning torch and hit, it deals 1 fire damage.",
    ],
  },
};

export const ARMOR_TEXTS: Readonly<Record<string, Pick<ArmorRecord2014, "srdName" | "text">>> = {
  padded: {
    text: ["Padded armor consists of quilted layers of cloth and batting."],
  },
  leather: {
    text: [
      "The breastplate and shoulder protectors of this armor are made of leather that has been stiffened by being boiled in oil. The rest of the armor is made of softer and more flexible materials.",
    ],
  },
  studded: {
    srdName: "Studded Leather",
    text: ["Made from tough but flexible leather, studded leather is reinforced with close-set rivets or spikes."],
  },
  hide: {
    text: [
      "This crude armor consists of thick furs and pelts. It is commonly worn by barbarian tribes, evil humanoids, and other folk who lack access to the tools and materials needed to create better armor.",
    ],
  },
  "chain-shirt": {
    text: [
      "Made of interlocking metal rings, a chain shirt is worn between layers of clothing or leather. This armor offers modest protection to the wearer’s upper body and allows the sound of the rings rubbing against one another to be muffled by outer layers.",
    ],
  },
  "scale-mail": {
    srdName: "Scale Mail",
    text: [
      "This armor consists of a coat and leggings (and perhaps a separate skirt) of leather covered with overlapping pieces of metal, much like the scales of a fish. The suit includes gauntlets.",
    ],
  },
  breastplate: {
    text: [
      "This armor consists of a fitted metal chest piece worn with supple leather. Although it leaves the legs and arms relatively unprotected, this armor provides good protection for the wearer’s vital organs while leaving the wearer relatively unencumbered.",
    ],
  },
  "half-plate": {
    srdName: "Half Plate",
    text: [
      "Half plate consists of shaped metal plates that cover most of the wearer’s body. It does not include leg protection beyond simple greaves that are attached with leather straps.",
    ],
  },
  "ring-mail": {
    srdName: "Ring Mail",
    text: [
      "This armor is [[armor:leather|leather armor]] with heavy rings sewn into it. The rings help reinforce the armor against blows from swords and axes. Ring mail is inferior to [[armor:chain-mail|chain mail]], and it's usually worn only by those who can’t afford better armor.",
    ],
  },
  "chain-mail": {
    srdName: "Chain Mail",
    text: [
      "Made of interlocking metal rings, chain mail includes a layer of quilted fabric worn underneath the mail to prevent chafing and to cushion the impact of blows. The suit includes gauntlets.",
    ],
  },
  splint: {
    text: [
      "This armor is made of narrow vertical strips of metal riveted to a backing of leather that is worn over cloth padding. Flexible chain mail protects the joints.",
    ],
  },
  plate: {
    text: [
      "Plate consists of shaped, interlocking metal plates to cover the entire body. A suit of plate includes gauntlets, heavy leather boots, a visored helmet, and thick layers of padding underneath the armor. Buckles and straps distribute the weight over the body.",
    ],
  },
  shield: {
    text: [
      "A shield is made from wood or metal and is carried in one hand. Wielding a shield increases your Armor Class by 2. You can benefit from only one shield at a time.",
    ],
  },
};

export const WEAPON_PROPERTY_TEXTS: Readonly<Record<string, Records2014["weaponProperties"]["text"]>> = {
  ammunition: [
    "You can use a weapon that has the ammunition property to make a ranged attack only if you have ammunition to fire from the weapon. Each time you attack with the weapon, you expend one piece of ammunition. Drawing the ammunition from a [[gear:quiver|quiver]], case, or other container is part of the attack (you need a free hand to load a one-handed weapon). At the end of the battle, you can recover half your expended ammunition by taking a minute to search the battlefield.",
    'If you use a weapon that has the ammunition property to make a melee attack, you treat the weapon as an improvised weapon (see "Improvised Weapons" later in the section). A [[weapons:sling|sling]] must be loaded to deal any damage when used in this way.',
  ],
  finesse: [
    "When making an attack with a finesse weapon, you use your choice of your Strength or Dexterity modifier for the attack and damage rolls. You must use the same modifier for both rolls.",
  ],
  heavy: [
    "Small creatures have disadvantage on attack rolls with heavy weapons. A heavy weapon’s size and bulk make it too large for a Small creature to use effectively.",
  ],
  light: ["A light weapon is small and easy to handle, making it ideal for use when fighting with two weapons."],
  loading: [
    "Because of the time required to load this weapon, you can fire only one piece of ammunition from it when you use an action, bonus action, or reaction to fire it, regardless of the number of attacks you can normally make.",
  ],
  range: [
    "A weapon that can be used to make a ranged attack has a range in parentheses after the ammunition or thrown property. The range lists two numbers. The first is the weapon’s normal range in feet, and the second indicates the weapon’s long range. When attacking a target beyond normal range, you have disadvantage on the attack roll. You can’t attack a target beyond the weapon’s long range.",
  ],
  reach: ["This weapon adds 5 feet to your reach when you attack with it, as well as when determining your reach for opportunity attacks with it."],
  special: [
    'A weapon with the special property has unusual rules governing its use, explained in the weapon’s description (see "Special Weapons" later in this section).',
  ],
  thrown: [
    "If a weapon has the thrown property, you can throw the weapon to make a ranged attack. If the weapon is a melee weapon, you use the same ability modifier for that attack roll and damage roll that you would use for a melee attack with the weapon. For example, if you throw a [[weapons:handaxe|handaxe]], you use your Strength, but if you throw a [[weapons:dagger|dagger]], you can use either your Strength or your Dexterity, since the [[weapons:dagger|dagger]] has the finesse property.",
  ],
  "two-handed": ["This weapon requires two hands when you attack with it."],
  versatile: [
    "This weapon can be used with one or two hands. A damage value in parentheses appears with the property—the damage when the weapon is used with two hands to make a melee attack.",
  ],
};

/** The text of the weapons with the property "special". */
export const WEAPON_TEXTS: Readonly<Record<string, Pick<WeaponRecord2014, "text">>> = {
  lance: {
    text: [
      "You have disadvantage when you use a lance to attack a target within 5 feet of you. Also, a lance requires two hands to wield when you aren’t mounted.",
    ],
  },
  net: {
    text: [
      "A Large or smaller creature hit by a net is restrained until it is freed. A net has no effect on creatures that are formless, or creatures that are Huge or larger. A creature can use its action to make a DC 10 Strength check, freeing itself or another creature within its reach on a success. Dealing 5 slashing damage to the net (AC 10) also frees the creature without harming it, ending the effect and destroying the net.",
      "When you use an action, bonus action, or reaction to attack with a net, you can make only one attack regardless of the number of attacks you can normally make.",
    ],
  },
};
