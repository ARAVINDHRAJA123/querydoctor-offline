/* QueryDoctor Offline — loads Pyodide + sqlglot once, then every check runs
   as a local Python call inside this tab. No network round-trip per check. */
"use strict";

const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const btn = $("btn");

let pyodideReady = null;

const PY_HELPER = `
import sqlglot, re

def check(sql, dialect):
    try:
        trees = [t for t in sqlglot.parse(sql, read=dialect) if t is not None]
        if not trees:
            raise sqlglot.errors.ParseError("Empty statement")
    except sqlglot.errors.ParseError as e:
        err = e.errors[0] if getattr(e, "errors", None) else {}
        msg = str(e).split("\\n")[0]
        msg = re.sub(r"<Token token_type[^>]*?text: ([^,>]+)[^>]*>", r"'\\1'", msg)
        msg = re.sub(r"\\.?\\s*Line \\d+, Col: \\d+\\.?\\s*$", "", msg).strip()
        return {"valid": False, "message": msg, "line": err.get("line"), "col": err.get("col")}

    formatted = ";\\n\\n".join(sqlglot.transpile(sql, read=dialect, write=dialect, pretty=True))

    findings = []
    for tree in trees:
        for sel in tree.find_all(sqlglot.exp.Select):
            if any(isinstance(e, sqlglot.exp.Star) for e in sel.expressions):
                findings.append(("medium", "SELECT * used", "Selecting every column costs more than you need on columnar warehouses."))
                break
        for j in tree.find_all(sqlglot.exp.Join):
            if (j.kind or "").upper() != "CROSS" and not j.args.get("on") and not j.args.get("using"):
                findings.append(("high", "JOIN without ON condition", "Behaves like a cross join and multiplies rows."))
        for d in tree.find_all(sqlglot.exp.Delete):
            if not d.args.get("where"):
                findings.append(("high", "DELETE without WHERE", "This deletes every row in the table."))
        for sel in tree.find_all(sqlglot.exp.Select):
            if sel.args.get("limit") and not sel.args.get("order"):
                findings.append(("medium", "LIMIT without ORDER BY", "Results may vary between runs without ORDER BY."))
                break

    return {"valid": True, "formatted": formatted, "findings": findings}
`;

async function init() {
  statusEl.textContent = "Booting Python runtime (Pyodide)…";
  const pyodide = await loadPyodide();
  statusEl.textContent = "Installing sqlglot…";
  await pyodide.loadPackage("micropip");
  const micropip = pyodide.pyimport("micropip");
  await micropip.install("sqlglot");
  pyodide.runPython(PY_HELPER);

  statusEl.textContent = "✅ Ready — 100% client-side, no server involved.";
  btn.disabled = false;
  btn.textContent = "Diagnose my SQL";
  return pyodide;
}

pyodideReady = init().catch((e) => {
  statusEl.textContent = "Failed to load Python runtime: " + e;
  statusEl.className = "err";
});

btn.addEventListener("click", async () => {
  const pyodide = await pyodideReady;
  const sql = $("sql").value;
  const dialect = $("dialect").value;

  btn.disabled = true;
  btn.textContent = "Checking…";
  try {
    const checkFn = pyodide.globals.get("check");
    const resultPy = checkFn(sql, dialect);
    const result = resultPy.toJs({ dict_converter: Object.fromEntries });
    resultPy.destroy();
    render(result);
  } catch (e) {
    $("result").innerHTML = `<p class="err">Unexpected error: ${esc(String(e))}</p>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Diagnose my SQL";
  }
});

function render(r) {
  const out = $("result");
  if (!r.valid) {
    out.innerHTML = `<p class="err">🚑 ${esc(r.message)}${r.line ? ` (line ${r.line}, col ${r.col})` : ""}</p>`;
    return;
  }
  const findingsHtml = (r.findings || []).map(([sev, title, msg]) =>
    `<p><b>[${sev.toUpperCase()}]</b> ${esc(title)} — ${esc(msg)}</p>`).join("") ||
    "<p>No issues found — clean bill of health. ✅</p>";
  out.innerHTML = `<h3 style="margin-top:16px">Diagnosis</h3>${findingsHtml}
    <h3 style="margin-top:16px">Formatted</h3><pre>${esc(r.formatted)}</pre>`;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
