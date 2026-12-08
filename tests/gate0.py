"""Mechanical completeness checks complement the threat/design review."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
design = (root / "docs/architecture.md").read_text(encoding="utf-8")
for marker in ["INR", "SQLite", "Android", "Windows", "₹10.80", "idempotency", "Roll back", *[f"| P{i} |" for i in range(8)]]:
    assert marker in design, marker
for file in ["threat-model.md", "personality.txt"]:
    assert (root / "docs" / file).stat().st_size > 300
print("P0 PASS: design, cost model, threat model, personality and eight ordered gates.")
