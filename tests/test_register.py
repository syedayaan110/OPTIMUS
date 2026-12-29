"""Mechanical checks of coverage and evidence. Human reviewers still judge the results."""

import re
import unittest
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs/next"


class RegisterTests(unittest.TestCase):
    def test_complete_unique_rows(self):
        rows = [
            s.strip("|").split("|")
            for s in (DOCS / "REQUIREMENTS.md").read_text(encoding="utf8").splitlines()
            if re.match(r"^\| 4[45]\.\d+ ", s)
        ]
        expected = [
            f"{part}.{number}"
            for part, count in ((44, 14), (45, 20))
            for number in range(1, count + 1)
        ]
        self.assertEqual([r[0].strip() for r in rows], expected)
        for row in rows:
            self.assertEqual(len(row), 7, row[0])
            self.assertTrue(all(v.strip() for v in row))
            self.assertIn(
                row[2].strip(),
                {
                    "Tested",
                    "Implemented",
                    "Partial",
                    "Experimental",
                    "Planned",
                    "Blocked",
                },
            )
            self.assertIn("](", row[3])
            for column in row[4:]:
                self.assertGreater(len(column.strip()), 24)

    def test_references(self):
        for name in [
            "REQUIREMENTS",
            "VALIDATION",
            "WORKFLOWS",
            "PROJECT_OVERVIEW",
            "API_DOCUMENTATION",
            "REVIEW_44_45",
        ]:
            for link in re.findall(
                r"\]\(([^)]+)\)", (DOCS / f"{name}.md").read_text(encoding="utf8")
            ):
                if link.startswith(("https://", "#")):
                    continue
                path = (DOCS / link.split("#")[0]).resolve()
                self.assertTrue(
                    path.is_relative_to(DOCS.parents[1]) and path.exists(),
                    f"{name}: {link}",
                )
