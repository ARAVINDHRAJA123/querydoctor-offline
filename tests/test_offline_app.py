"""Automated integrity and SQL-engine tests for QueryDoctor Offline."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP_JS = ROOT / "app.js"
INDEX_HTML = ROOT / "index.html"


def _extract_py_helper() -> str:
    js = APP_JS.read_text(encoding="utf-8")
    match = re.search(r"const PY_HELPER = `([\s\S]*?)`;", js)
    if not match:
        raise AssertionError("Could not find PY_HELPER template literal in app.js")
    # Unescape JS template-literal double backslashes (\\n -> \n, \\d -> \d, etc.)
    return match.group(1).replace("\\\\", "\\")


class TestQueryDoctorOffline(unittest.TestCase):
    def test_html_contains_all_dom_ids_referenced_by_app_js(self) -> None:
        html = INDEX_HTML.read_text(encoding="utf-8")
        js = APP_JS.read_text(encoding="utf-8")
        referenced_ids = set(re.findall(r'\$\("([a-zA-Z0-9_-]+)"\)', js))
        self.assertTrue(referenced_ids, "Expected DOM ID lookups in app.js")
        for dom_id in sorted(referenced_ids):
            self.assertIn(f'id="{dom_id}"', html, f"index.html missing id='{dom_id}' used by app.js")
        self.assertIn('<script src="app.js"></script>', html)
        self.assertIn("pyodide.js", html)

    def test_py_helper_is_valid_python_syntax(self) -> None:
        py_src = _extract_py_helper()
        compile(py_src, "app.js:PY_HELPER", "exec")

    def test_py_helper_sql_checks_if_sqlglot_installed(self) -> None:
        try:
            import sqlglot  # noqa: F401
        except ImportError:
            self.skipTest("sqlglot not installed in local interpreter (tested in CI)")

        ns: dict = {}
        exec(_extract_py_helper(), ns)
        check = ns["check"]

        # Clean query
        ok = check("SELECT id, name FROM users WHERE id = 1 ORDER BY id LIMIT 10", "bigquery")
        self.assertTrue(ok["valid"])
        self.assertEqual(ok["findings"], [])

        # SELECT * + JOIN without ON
        bad = check("SELECT * FROM orders o JOIN customers c WHERE c.name LIKE '%a%'", "bigquery")
        self.assertTrue(bad["valid"])
        titles = [f[1] for f in bad["findings"]]
        self.assertIn("SELECT * used", titles)
        self.assertIn("JOIN without ON condition", titles)

        # Intentional cross joins and UNNEST / linked comma joins are not flagged
        for sql in (
            "SELECT x FROM t, UNNEST(t.arr) AS x",
            "SELECT x FROM t CROSS JOIN UNNEST(t.arr) x",
            "SELECT a FROM t CROSS JOIN u",
            "SELECT a FROM t NATURAL JOIN u",
            "SELECT a FROM t, u WHERE t.id = u.id",
        ):
            join_titles = [f[1] for f in check(sql, "bigquery")["findings"] if "join" in f[1].lower()]
            self.assertEqual(join_titles, [], sql)
        self.assertIn(
            "Comma join without WHERE condition",
            [f[1] for f in check("SELECT a FROM t, u", "bigquery")["findings"]],
        )

        # DELETE without WHERE
        danger = check("DELETE FROM orders", "postgres")
        self.assertTrue(danger["valid"])
        self.assertIn("DELETE without WHERE", [f[1] for f in danger["findings"]])

        # Invalid SQL
        err = check("SELECT FROM WHERE", "bigquery")
        self.assertFalse(err["valid"])
        self.assertTrue(err.get("message"))


if __name__ == "__main__":
    unittest.main()
