---
name: "decision-rounds"
description: "Put a round of questions to me on the round page or on thread cards, then read my answers back. Use when a grilling round, an interview, or a wayfinder ticket has questions for me to answer."
disable-model-invocation: false
version: "0.9.0"
---

A **round** is one batch of questions that I can answer now, each with your recommended answer. This skill owns how a round reaches me and how my answers come back. The skill that produced the questions (`grilling`, `wayfinder`, an interview) still owns which questions to ask. A round that comes from a critique, an audit or a review has no such skill, and section "A round from a critique" gives its rule.

## Rules before questions

A **settled** question is one that a written rule answers. I gave the same answer to it many times, and I do not want it again (ORC-515). Sort each question before it goes in a round:

1. Read the rules: `docs/design/page-rules.md`, `docs/design/ui-text.md` (for a text question: make each proposed text pass it before it goes in the round), and in `docs/design/theme.md` the sections "Button weight", "Small screens and motion" and "Type and texture". The list below has the rules for the work itself.
2. A settled question becomes a planned change. Apply the rule, and name the rule beside the change in the list of planned changes ("A round from a critique" gives the form of that list).
3. A question stays a question when no rule answers it, or when the rule does not fit the case. For the second, the `body` names the rule and says why it does not fit.

These are settled for the work itself:

- **"As drawn" and "make all the small fixes".** The parts of a prototype that I did not question, and the small fixes of a critique, are planned changes.
- **A large finding** gets its own ticket in the project. The design of its fix can be a question.
- **The spec changes with the code.** The PR that changes a behaviour changes its spec. The PR that changes a look changes `theme.md`. The issue names each change in its spec changes (`docs/conventions/spec-format.md`).
- **A map** ends with a spec and build tickets, and it makes only prototypes. The spec follows `docs/conventions/spec-format.md`.
- **Editions.** A spec follows the 2014 rules. The shape of its data fits 2024, and the spec lists what 2024 needs.
- **Engine data.** An error in the engine data gets one PubDoor ticket in the fork, and the app keeps no table of corrections. Display text, and data whose shape will change, live in the app.
- **A rare case** stays text, and the spec lists it as later work.
- **The old Dungeon Master's Vault** is not a reason for an option.

These stay questions, and I answer them my way about half of the time. Use the note to set the recommendation:

- **A new text that the user reads.** I often change the words. Give the exact text.
- **A name, a label, or the order of steps or tabs.** My taste decides.
- **A caption, a note or a mark that explains a state.** I often choose less text. Recommend one only when the `why` says what the user cannot see without it.
- **A feature now or later.** I often take more than the small option, when the small option leaves a gap in play.

**A new rule.** When you write a question, look for earlier questions of the same kind: in the `outcome` texts of the rounds on the page, and in the card answers that project memory and the Linear issues record. If three of them have the same answer, ask me one time, on a thread card, if that answer is a rule. The options are "Make it a rule" and "Keep asking". After "Make it a rule", add the rule to `page-rules.md` or to `theme.md` in the PR of your ticket, with the issues of the three answers. The question is then settled.

Done when each question of the round is not settled, and each planned change that comes from a rule names its rule.

## A round from a critique

A critique, an audit or a review gives a list of findings. Most of them do not need my decision (ORC-513). Sort the findings before you write the round:

- **A question** is a finding where the options give the user different results and I could select each of them: a preference, a change of scope, or a change that is hard to undo. A new text that the user reads is also a question, because I approve each such text before its PR is ready.
- **A planned fix** is a finding with one clear fix that is easy to undo. It is not a question. Put the planned fixes in `background`: first the sentence "I will make these changes unless you object in a note or in the thread:", then one paragraph for each fix. Build them while the round is open.
- If you cannot tell which of the two a finding is, make it a question.

A round from a critique usually has three or four questions. When the round meets the rule of step 1 for thread cards, put the list of planned fixes in the message before the cards.

## 1. Pick the form

- **Thread cards**: the round has one to three questions, each with two to four short options and no need for a note. Post one decision card for each question. Each answer comes back to you as its own message. Then go to step 5.
- **Round page**: all other rounds. The page is the Artifact *Decision Rounds*: https://claude.ai/artifact/Eq8BZASrg8dKSy3iLPoQ6H
- **Prototype page**: the round asks about the variants of a prototype page from the kit (`packages/app/prototypes/`, ORC-549). Put the round on that page, not on the round page, so that I see the variants and answer on one page. Use this form for a round of any size, also for one to three questions. Section "A round on a prototype page" gives the changes to steps 2 to 5.
- A question about how a control looks gets a prototype first (`prototype` skill). After I see the prototype, put the question on the round.

Done when each question has a form. Steps 2 to 4 are for the round page and the prototype page.

## 2. Write the round

Write each question so that I can answer it without the other questions and without the thread:

- `title` names the decision in my words. `body` gives the facts that I need, with counts and names.
- `options` are the real choices, two to four, each with a `label` and a `detail` that says what happens. The page adds "Something else" itself.
- `recommended` is the `key` of one option, and `why` is one or two sentences.
- An open question with no fixed choices has an empty `options` list and no `recommended`. I answer it in the note, and the page does not let me send the round without that note.
- **Texts to approve** (new user-facing texts, labels, help lines) go in a texts question, never as quotes inside `body` (ORC-550). Give an empty `options` list and a `texts` list: one entry for each text, with an `id`, a `where` that names the place ("Help line under the Uses rule"), and the exact `text`. On a prototype page, add `variant` to show where the text is. I approve, change or remove each text; Change opens the text in a field, and I write the new text there. A text with no answer is approved when I send. Do not add `recommended`: approve is the default.

Put facts that more than one question needs in `background`, as short paragraphs.

Add the round to the page with `ArtifactData`, action `set`, collection `rounds`. The document id is a slug such as `orc-189-round-1`:

```json
{
  "title": "The control for each group of checkboxes",
  "ticket": "ORC-189",
  "date": "2026-11-09",
  "order": 20261109,
  "background": ["One paragraph for each item."],
  "questions": [
    {
      "id": "q1",
      "title": "Small fixed sets",
      "body": "Six items or fewer, and the items do not change.",
      "options": [
        { "key": "a", "label": "Keep checkboxes", "detail": "One row, with the new styling." },
        { "key": "b", "label": "Toggle chips", "detail": "Buttons that stay pressed." }
      ],
      "recommended": "a",
      "why": "The user sees all the options at one time."
    },
    {
      "id": "q2",
      "title": "The new texts",
      "options": [],
      "texts": [
        { "id": "help", "where": "Help line under the Uses rule", "text": "Each character that has the item gets these uses." },
        { "id": "review-title", "where": "Title of the Review page", "text": "Review uses: Magic items" }
      ],
      "why": "The help line says what the form does not show."
    }
  ]
}
```

`order` is the date as a number, and the page shows the round with the largest `order` first. For a second round on one day, add a digit: `202611092`. An optional `example` sentence shows as a notice at the top of a round that is not a real one. The page shows all text as plain text, so write plain sentences.

Done when the `set` call returns and a `get` of the document shows every question.

## 3. Ask

1. Watch the page: `ArtifactComments`, action `watch`, with the URL of the page. The watch is how my Send reaches you.
2. Tell me in the thread that the round is open. I read messages fast, so the round must show at one look. Attach nothing to the message. The app shows an attachment of the page, or of a link to the page, with the name "Decision Rounds" and an empty preview. A title that you give to the attachment has no effect. The message has three parts:
   - The header: "Decision round ready: 5 questions". For a round of one question, write "1 question".
   - The link: the URL of the page plus `#` and the document id, for example `https://claude.ai/artifact/Eq8BZASrg8dKSy3iLPoQ6H#orc-189-round-1`. The page opens that round. The text of the link is the title of the round.
   - The ticket of the round.

   If your reply tool has `post_widget`, post one widget card (widget `card`) with these blocks:

   ```json
   {
     "blocks": [
       { "type": "header", "text": "Decision round ready: 5 questions" },
       {
         "type": "section",
         "label": "Open the round",
         "text": {
           "type": "link",
           "text": "The control for each group of checkboxes",
           "url": "https://claude.ai/artifact/Eq8BZASrg8dKSy3iLPoQ6H#orc-189-round-1"
         }
       },
       { "type": "context", "text": "ORC-189" }
     ]
   }
   ```

   - If the title is longer than 80 characters, make the text of the link shorter.
   - Set the `text` argument to one sentence with the header, the title, and the link. A notification shows only that sentence.

   If your reply tool does not have `post_widget`, post one message of two lines. The first line is the header in bold. The second line is the link.
3. End the turn.

When I send the round, the page posts a comment that starts with "Round `<document id>` is answered" and sends it to Claude. Each thread that watches the page gets a wake for it.

- The comment names your round: go to step 4.
- The comment names a different round: it is for a different thread. End the turn with no reply and no change to the comment.
- I say "answered" in the thread: the page could not send the comment. Go to step 4.

Done when the watch is on and the widget card is posted, or the message of two lines if your reply tool does not have `post_widget`.

## 4. Read the answers

`get` the document with the same id in collection `answers`. The comment also holds a summary of the answers, but the document is the record:

```json
{
  "submitted": true,
  "submittedAt": "2026-11-18T04:10:00.000Z",
  "notifiedAt": "2026-11-18T04:10:01.000Z",
  "answers": {
    "q1": { "choice": "a", "note": "", "byDefault": true },
    "q2": { "choice": "other", "note": "Only for lists of more than 20 items." }
  }
}
```

- `choice` is the `key` of an option, or `other`. With `other` or with no `choice`, the note is the answer.
- A texts question has `texts` in place of `choice`: `{ "help": { "choice": "change", "text": "The new text." }, "review-title": { "choice": "remove" }, "other-id": { "choice": "approve", "byDefault": true } }`. Use a changed text word for word: it is my text.
- `byDefault: true` means that I sent the round without an answer to that question, so it took the recommendation. Record it as the recommendation.
- A note beside a choice changes or limits that choice. Read each note.
- `submitted: false` means that I have not sent the round. Tell me, and wait.

If a note is not clear, ask about that one question on a thread card or in one message. State your reading and ask me to confirm it.

Done when each question has an answer that you can state in one sentence.

## 5. Record the decisions

1. For a round on the page, write your reading on the page. `update` the round document with the full `questions` list, and add an `outcome` sentence to each question. Pass the `version` from your last read as `if_version`.
2. Record each decision where the calling skill puts it: a comment on the Linear issue, the map, or the spec.
3. Post the decisions in the thread as one numbered list, with the answers that differ from your recommendation first.
4. For a round on the page, close the loop on the page. Reply to the comment with one sentence that says the answers are recorded, and resolve it (`ArtifactComments`, actions `reply` and `resolve`). Then stop the watch (`watch` with `on: false`) if you have no other round open.

Done when the tracker and the thread show the same decisions, and the page does too for a round on the page.

## A round on a prototype page

The prototype page has a Questions panel with the same questions, answers and Send as the round page. The data is in the database of the prototype Artifact, not of the round page. Steps 2 to 5 apply, with these changes:

- **Write.** Write the round document to collection `rounds` of the prototype Artifact (`db_write` with the slug of the prototype, or `ArtifactData` with its URL). The page must have the capabilities `db` and `comments` (`declare_capabilities`). Give an option `"variant": "<variant id>"` when a variant shows it. A question whose options are not variants takes `"variants": ["<id>", ...]`. Use only ids of variants on the page: the panel shows no link for an unknown id.
- **Ask.** Watch the prototype Artifact. The message has the same header, and the link is the URL of the prototype page, with no hash. The panel opens by itself on the round that I have not sent.
- **Read.** Read `answers/<round id>` in the database of the prototype Artifact. The shape is the same as in step 4.
- **Record.** Write the `outcome` sentences to the round document in the same database.

A note on a variant (the "Note on this variant" button) also wakes the thread while the round is open. That comment starts with my note, not with "Round", and names the variant. Answer it, and keep the round open.

## The page

`round-page.html` in this folder is the source of the page. To change the page, edit the file and publish it to the URL above with the capabilities `db` and `comments`. The rounds and answers are in the database and stay through a publish. The page opens in light mode and changes to dark only with its own toggle.

Without a round id in the link, the page opens the newest round that I have not sent. Rounds that I sent are in a closed "Earlier rounds" list.

The page has a list of the questions of the round (ORC-518). Each row has a mark that shows if the question has an answer, and a click on a row goes to the question. A question with no options has a different mark until I write its note. In a window of 1080 pixels or more, the list stays beside the questions. In a narrower window, the "Questions" button in the bottom bar opens the list.
