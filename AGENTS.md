# AGENTS.md — QueryDoctor Offline

100% client-side SQL syntax diagnosis, formatting, and lint checks running `sqlglot` inside Pyodide (WebAssembly) — zero backend, works offline after first load.

## Non-Negotiable Rules
1. **Zero network calls per SQL check.** All parsing, formatting, and linting must stay strictly inside the browser Pyodide runtime; never send user SQL to an external API.
2. **XSS-safe rendering.** Always escape dynamic strings with `esc()` before inserting into `innerHTML`.

## Entry Points
- **Static app:** `index.html` + `app.js`.
- **Tests:** `python3 -m unittest discover -s tests -v` and `node --check app.js`.
- **CI & Pages:** `.github/workflows/ci.yml` and `.github/workflows/pages.yml`.
- **Skill Playbook:** `.github/skills/querydoctor-offline/SKILL.md`, mirrored to `.claude/skills/` (Claude Code) and `.agents/skills/` (Codex). Keep the three copies identical.
