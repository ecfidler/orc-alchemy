@AGENTS.md

## Claude Code

`AGENTS.md` holds the rules of the project for each agent tool. The line
above imports it, because Claude Code reads `CLAUDE.md` and not `AGENTS.md`.
Put a new rule in `AGENTS.md`. Put a rule in this file only when it applies
to Claude Code alone.

The hooks in `.claude/settings.json` are from the Impeccable tag that
`AGENTS.md` names. They run the launcher at the start of a session, after
each Edit or Write, and at the end of a session. The detector examines only
the UI files. `/impeccable hooks off` stops it for the project.

Each agent definition in `.claude/agents/` that belongs to this project has a
`tools:` line (ORC-406). An agent without one loads the definition of each
tool and connector of the session, about 40K tokens on each call.

The `antigravity` agent in `.claude/agents/` runs one task in Google
Antigravity (`agy -p`) in its own context and returns a short report
(ORC-441). Use it for a second review from another model, or for a task in
a separate worktree. The steps are in `.claude/skills/antigravity/SKILL.md`.
