---
name: querydoctor-offline
description: Change or extend QueryDoctor Offline's in-browser SQL checks (sqlglot in Pyodide) without adding network calls or unsafe HTML.
---
# QueryDoctor Offline Skill

Use this playbook when editing the lint rules, formatter, or UI of QueryDoctor Offline.

## Workflow
1. **Edit rules in `PY_HELPER`.** All SQL logic lives in the `PY_HELPER` template literal in `app.js`. Escape backslashes as `\\` because it is a JS template string.
2. **Read the source, not just the AST, when sqlglot is ambiguous.** sqlglot 30+ gives a bare `JOIN`, `CROSS JOIN` and a comma join the same AST; `join_style()` uses the tokenizer to tell them apart. Follow that pattern for similar cases.
3. **Keep it offline.** Never add `fetch`, XHR, or any call that sends user SQL off the page. Pyodide and `sqlglot` load once at startup; checks must run locally.
4. **Escape output.** Pass every dynamic string through `esc()` before it goes into `innerHTML`.
5. **Test.** Add cases to `tests/test_offline_app.py` (it runs `PY_HELPER` directly with local sqlglot), then run `python3 -m unittest discover -s tests -v` and `node --check app.js`.
