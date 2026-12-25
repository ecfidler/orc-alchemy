---
type: Reference
title: UI text rules
description: The rules for the labels and other user-facing text of Alchemy 5e - name the action and the thing, say what a count counts, the words of the user and of the game, one word for one concept, empty states, warnings and errors, examples, the effect and not the mechanism, no personification, short forms, screen reader names, and what stays a question - each with the decisions of the owner that it comes from.
tags: [design, rules, text]
status: stable
generated: { by: claude-code/agent, at: 2026-12-25T19:17:42Z }
resource: https://linear.app/orc-alchemy/issue/ORC-573
---

# Purpose

The owner's rule for each label (ORC-572): "I really want to avoid vague
or non-specific language like that. A user new to the site or to the 5e
rules will have no idea what these labels mean."

The rules below come from that rule, from the site-wide text pass of
ORC-573 and ORC-547, from the texts that the owner changed in round
`orc-573-round-1`, and from the texts that the owner corrected in
ORC-543. Apply them when you write a new text or change one:
a label, a button, a heading, a placeholder, a note, a toast, an empty
state, an error, and the name of a control for a screen reader.

These rules make a draft good before the owner sees it. A new
user-facing text is still a question for the owner (see
[What stays a question](#what-stays-a-question)).

The [Page rules](page-rules.md) apply to text too: no text that repeats,
a text that comes and goes is a toast, and a control that cannot act
says why. The [writing standard](../conventions/writing-standard.md)
applies to PR bodies, not to the text of the app.

# The test

Read the text as a user who is new to the site and to the 5e rules. The
user sees only the page, not the code, the spec or the history of the
app. If that user cannot say what the text means, or what to do next,
the text fails.

# The rules

## Name the action and the thing

A label that asks for an action says the action. A label that shows a
state says the state and the thing.

| Not this | This | Issue |
|---|---|---|
| 2 left | Choose 2 | ORC-572 |
| - (a placeholder) | Pick a level, Pick a number | ORC-573 |
| Set | Set to | ORC-573 |
| Spend… | Spend ki points… | ORC-573 |
| Strict: if an item is invalid, import nothing from the file | Import nothing from the file if one item is invalid | ORC-573 |

* A checkbox says what happens when it is on. It does not name a mode
  ("Strict").
* A cost or a spend button names its unit.

## Say what a count counts

A number has its noun, or a word that says what the number is.

| Not this | This | Issue |
|---|---|---|
| 15 more | 15 options | ORC-572 |
| Class (2) | Class (2 set) | ORC-573 |
| Spells 23 | Spells, 23 matches | ORC-573 |
| Review 3 | Review 3 features | ORC-573 |

* Write the singular for 1: "1 option", "1 feature".
* "N left" is correct when N names a thing to spend and the noun is
  there or beside it: "27 of 27 points left", the slots and uses of the
  sheet. A pick in the builder is not a thing to spend: it says "Choose
  N".
* A bare number is correct where its label is beside it and says what it
  counts: the badge of the step rail beside the step name, the folded
  "+3 more" tag of an ability box (the owner's decision, ORC-573).

## The words of the user and of the game

Use the names that the user sees in the app and the terms of the SRD.
Do not use the names of the code, of the data or of the history of the
app.

| Not this | This | Issue |
|---|---|---|
| the old app | Dungeon Master's Vault | ORC-573 |
| nil, option-pack | empty, pack name | ORC-573 |
| use bubbles | clickable usage trackers | ORC-573 |

* Name the product, the page or the button that the user can find:
  "Export them regularly from the Characters page".
* Keep a term that the user knows from the game or from the app. Do not
  change it only to make it different. The owner kept "Key ability" in
  place of "Main ability" (ORC-573).

## One word for one concept

Give each concept one word, and use that word on each page. Put a new
term in `GLOSSARY.md`.

* **Interactivity** is what a feature, a trait or an item does on the
  sheet: its count, its rests and its costs. **Use** is the unit of a
  count: "3 uses", "1 use spent" (ORC-547, Q1 of `orc-573-round-1`).
* Before you add a word, look in `GLOSSARY.md` and in the specs for the
  word that the app already uses.

## Empty states

An empty state says what is missing, where, and what the user can do.

| Not this | This | Issue |
|---|---|---|
| No choice at this level. | This class has nothing to choose at this level. | ORC-573 |
| No features in this pack may have uses. | No feature in this pack has interactivity to be reviewed. | ORC-573 |
| No feats agree with the filters. | No feats match. Change the search or clear the filters. | ORC-573 |

* Name the scope: the class, the pack, the level.
* When the user can change the result, say how.

## Warnings and errors

A warning or an error says the cause, the result, and the next step. A
reason is a fact, not a judgement.

| Not this | This | Issue |
|---|---|---|
| Please use with caution and export as needed. | Your saved characters and content here are stored only in your browser. Clearing the browser data deletes them, so export them regularly from the Characters page. | ORC-573 |
| The level table could not be made. | The level table could not load. Reload the page to try again. | ORC-573 |
| …because the old app has no magic-item homebrew. | …because Dungeon Master's Vault does not support them. | ORC-573 |

* Leave out a cause that the user cannot act on, when the text is clear
  without it. "Some details of the custom item Lamp were left out, because
  the app has no place for them: color." became "Some details of the custom
  item Lamp were left out: color." "Driftglobe is now a custom item, because
  it is not in the SRD 5.1 rules." became "Driftglobe is now a custom item."
  (ORC-543)
* Do not write "use with caution", "as needed" or "something went
  wrong". Say what can happen and what to do.
* A badge that names the tone of a note is a word, not a letter:
  "Action needed", "Failed", "Note" (ORC-573).

## Give an example of an abstract term

When a text names an idea that a new user may not know, add a short
example from the game.

* "Their text may describe some, such as a certain number of actions
  per rest." (ORC-573)
* "The text of each one names a number of uses, for example "once per
  long rest"." (ORC-573)

## The effect, not the mechanism

Say what the user gets or sees. Do not say how the app does it.

* "With interactivity, a feature has clickable usage trackers on the
  sheet", not "a feature gets its use bubbles" (ORC-573).
* "It fills in the missing fields with placeholders and repairs the
  items, so Dungeon Master's Vault accepts the file" says the result for
  the user (ORC-573).

## Do not personify the app

The app, a page and a file are not people. Do not write a text in which one
of them has a human ability, knowledge or intention: it reads, works out,
has a place for, knows, wants, tries or decides something. The owner's
reason: text that personifies the parts of a page "reads as very 'AI'"
(ORC-620).

The owner corrected these texts of the character import (ORC-543):

| Not this | This |
|---|---|
| This character file is damaged, so the app cannot import it. Export the character again, then import the new file. | This character file is damaged, so it can't be imported. Export the character again, then import the new file. |
| The custom feats were left out, because the file has them in a form that the app cannot read. | The custom feats were left out because they could not be imported. |
| The app cannot work out the sheet of this character, so it did not import it. Export the character again, then import the new file. | There was an error with the character sheet, so it did not import. Export the character again, then import the new file. |
| Some details of the custom item Lamp were left out, because the app has no place for them: color. | Some details of the custom item Lamp were left out: color. |

To rewrite such a text, first cut each clause that only explains the app, as
in the Lamp text. Then use one of these patterns for what is left:

* **Make the user's thing the subject.** Say what happened to the feat, the
  item or the file: "The custom feats were left out". The passive is correct
  here. Do not change "it can't be imported" back to "the app cannot import
  it" to get an active verb.
* **Name the event and where it happened.** "There was an error with the
  character sheet" names the sheet, and the next step comes after it.
  "Something went wrong" names nothing.
* **Talk to the user.** Say what the user has or can do: "You already have
  expertise in Stealth." (ORC-543)

A thing can still be the subject of a plain verb. These texts are correct:

* What the user sees on a part of the page: "The sheet shows a mark beside
  the weight." (ORC-564)
* What happened to a part of the page: "The level table could not load."
  (ORC-573)
* What a class, a spell or another part of the game has or requires: "This
  class has nothing to choose at this level." (ORC-573), "It needs the
  spell in your spellbook." (ORC-543)
* What another product supports or accepts: "Dungeon Master's Vault does not
  support them." (ORC-573)

## Short forms

When the full text does not fit a fixed width, a short form can show on
a narrow page. The name of the control stays the full text.

* The Spells panel link shows "Edit" on a phone, and its name is "Edit
  spells in the builder" (ORC-573).
* A short form is never a bare count or a bare symbol: the rules above
  apply to it too.
* A longer label must not move other parts of the page. See
  [No layout shift](page-rules.md#no-layout-shift).

## Screen reader names

The name of a control starts with its visible text (WCAG 2.5.3, Label in
Name). It can add words after it, such as the name of the pack.

* The link "Review them" has the name "Review them in Tome of Tricks".
* The link "Review 3 features" has the name "Review 3 features in Tome
  of Tricks".
* A list or a region has the name of its visible heading: "Missing
  choices for Unit Seven".

## Do not add text to explain a clear label

Do not add a prefix or a caption that repeats what the label or the
heading beside it says. The owner removed "Slots left:" from the folded
Spell slots bar: the bar already has the label "Spell slots", and the
numbers show what is left (ORC-573). See
[No text that repeats](page-rules.md#no-text-that-repeats).

# What stays a question

The owner rewords many new texts, so a new user-facing text goes to the
owner in a decision round before its PR is ready (ORC-490). In round
`orc-573-round-1` the owner approved about 9 of 10 proposed texts. These
rules make the proposals better. They do not replace the question.

* Ask about each new or changed text, with the old text, the new text
  and where it shows.
* Do not ask about a text that only corrects a word to the glossary term,
  or that a rule here makes certain, for example a missing noun in a
  count. That is a planned change. Say it in the PR body.
* A change to a name of a page, a tab or a step stays a question.

# A new rule

When the owner changes the same kind of text in the same way three
times, add the rule here, with the issues of the answers. The
`decision-rounds` skill says how ("A new rule").
