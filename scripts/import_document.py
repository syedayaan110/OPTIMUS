"""Read a chosen owner file into the local vault. No remote URLs or folder crawling."""

import argparse
import csv
import io
from getpass import getpass
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZipFile

import httpx


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.out = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "template"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "template"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def extract(path):
    if not path.is_file() or path.is_symlink() or path.stat().st_size > 8 * 1024**2:
        raise ValueError("Choose a regular file under 8 MiB.")
    ext = path.suffix.casefold()
    if ext in (".txt", ".md", ".csv", ".html", ".htm"):
        content = path.read_text(encoding="utf-8-sig")
        if ext in (".html", ".htm"):
            html = Visible()
            html.feed(content)
            content = "\n".join(html.out)
        if ext == ".csv":
            content = "\n".join(
                " | ".join(row) for row in csv.reader(io.StringIO(content))
            )
    elif ext in (".docx", ".xlsx"):
        with ZipFile(path) as archive:
            if (
                len(archive.infolist()) > 500
                or sum(f.file_size for f in archive.infolist()) > 24 * 1024**2
            ):
                raise ValueError("Office document exceeds extraction limit.")
            if any(s.lower().endswith("vbaproject.bin") for s in archive.namelist()):
                raise ValueError("Macros are unsupported.")
        if ext == ".docx":
            from docx import Document

            doc = Document(path)
            content = "\n".join(
                [p.text for p in doc.paragraphs]
                + [
                    " | ".join(c.text for c in r.cells)
                    for t in doc.tables
                    for r in t.rows
                ]
            )
        else:
            from openpyxl import load_workbook

            book = load_workbook(path, read_only=True, data_only=True, keep_links=False)
            try:
                rows = []
                for ws in book:
                    if (
                        not ws.max_row
                        or not ws.max_column
                        or ws.max_row * ws.max_column > 50000
                    ):
                        raise ValueError("Sheet is too large or lacks dimensions.")
                    rows.append(ws.title)
                    for row in ws.values:
                        rows.append(" | ".join(str(v) for v in row if v is not None))
                        if len(rows) > 15000:
                            raise ValueError("Too many rows.")
                content = "\n".join(rows)
            finally:
                book.close()
    elif ext == ".pdf":
        from pypdf import PdfReader

        doc = PdfReader(path, strict=True)
        if doc.is_encrypted or len(doc.pages) > 100:
            raise ValueError("Use an unlocked PDF with at most 100 pages.")
        content = "\n".join(
            f"Page {n}\n{text}"
            for n, page in enumerate(doc.pages, 1)
            if (text := page.extract_text() or "").strip()
        )
    else:
        raise ValueError("Use TXT, Markdown, CSV, HTML, PDF, DOCX or XLSX.")
    content = content.strip()
    if not content or len(content) > 120000:
        raise ValueError(
            "Choose a document containing between 1 and 120,000 text characters."
        )
    return content


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file", type=Path)
    p.add_argument("--port", type=int, default=8731)
    p.add_argument("--version", type=int, default=0)
    args = p.parse_args()
    body = extract(args.file)
    print(
        f"{len(body)} characters from {args.file.name}. Destination is your local encrypted library."
    )
    if input("Index this document? [y/N] ").casefold() != "y":
        return
    with httpx.Client(trust_env=False, follow_redirects=False, timeout=20) as client:
        response = client.post(
            f"http://127.0.0.1:{args.port}/sources",
            json={"name": args.file.name, "body": body, "version": args.version},
            headers={"Authorization": "Bearer " + getpass("Session token: ")},
        )
        if response.status_code != 200:
            raise SystemExit(
                f"Import was refused (HTTP {response.status_code}). Check your source, session and version."
            )
        print("Indexed version", response.json()["version"])


if __name__ == "__main__":
    main()
