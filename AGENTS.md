# Agent Guidelines

Bundle-specific rules for `@miorin/dsh-compact-topbar`, supplementing the enclosing workspace `AGENTS.md`,
`AGENTS.local.md`, `plugins/AGENTS.md`, and `.agents/skills/`.

- Read [DESIGN.md](DESIGN.md) before changing product behavior, and index implementation notes
  and verification records in [docs/README.md](docs/README.md).
- Never reparent React-owned header DOM nodes with `appendChild` / `insertBefore`;
  rearrange header rows strictly with CSS Grid and `display: contents`.
- Never shadow `conversation.header` or `conversation.session.header` (both own child slot declarations).
  Shadow only leaf slots (`shell.leading`, `conversation.session.header.corner`) at `priority: -10` while active.
- Keep `@miorin/dsh-session-list` linked locally while developing on the current workspace version line
  so `@deepseek-ai/*` branded symbols stay unified.
- Keep only rules specific to this bundle here; shared eight-locale, detail-page, lifecycle, build,
  and verification rules live in `plugins/AGENTS.md`.
