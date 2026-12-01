# 🌐 QueryDoctor Offline

**The same SQL check-up — but the SQL never leaves your browser tab.**

[![No server](https://img.shields.io/badge/Backend-None-10b981?style=for-the-badge&logo=googlecloud&logoColor=white)](#how-it-works)
[![Pyodide](https://img.shields.io/badge/Runtime-Pyodide_(Python_in_WASM)-4285F4?style=for-the-badge&logo=python&logoColor=white)](https://pyodide.org)

A companion to [QueryDoctor](https://querydoctor-616665622891.asia-south1.run.app), built to
answer one question: **how much of a SQL checker can run with literally no backend at all?**

sqlglot (the same parser QueryDoctor's server uses) is pure Python, so it runs unmodified
inside [Pyodide](https://pyodide.org) — Python compiled to WebAssembly, executing in the
browser tab itself. After the page loads, there is no server left to call. Not "we don't
store your SQL" — there's no request carrying it anywhere in the first place.

## Try it

Open `index.html` in any modern browser (or serve it statically — see below). First load
downloads ~10MB of Pyodide runtime + sqlglot; after that it works with the network off.

## Trade-offs vs. the server version

| | QueryDoctor (server) | QueryDoctor Offline |
|---|---|---|
| First load | Instant | ~5–15s (downloads Python runtime once) |
| Works offline after load | No | **Yes** |
| SQL ever leaves the device | Sent over HTTPS, discarded server-side | **Never sent anywhere** |
| Optimizer, history drawer, dialect translation | Full feature set | Core check only (this is a proof-of-concept, not a full port) |

This is the deliberate v1 scope call from the original build discussion: the server
version optimizes for "grandma-proof, instant" (beginners on a phone shouldn't wait for a
WASM download); this one optimizes for "provably private, works on a plane."

## How it works

```mermaid
flowchart LR
    A["Browser loads index.html"] --> B["Pyodide boots<br/>(Python → WASM)"]
    B --> C["micropip installs sqlglot<br/>from PyPI, once"]
    C --> D["Every 'Diagnose' click<br/>calls Python in-tab"]
    D -.->|"no network call"| D
```

## Stack

`Pyodide` · `sqlglot` (pure Python, runs unmodified in WASM) · vanilla JS · zero build step

---

Built by [Aravindhraja R](https://github.com/ARAVINDHRAJA123) · full-featured version:
[QueryDoctor](https://querydoctor-616665622891.asia-south1.run.app)

---

## Testing & CI

```bash
node --check app.js
python3 -m unittest discover -s tests -v
```

Includes GitHub Actions CI (`.github/workflows/ci.yml`), GitHub Pages auto-deploy (`.github/workflows/pages.yml`), and `AGENTS.md`.

## License

[MIT](LICENSE)
