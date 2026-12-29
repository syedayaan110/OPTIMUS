"""Read-only dataset checks. No extraction, notebook execution, or training."""

import argparse
import csv
import hashlib
import io
import json
import re
import zipfile
from collections import Counter
from pathlib import Path

PII = re.compile(
    r"[\w.+-]{1,60}@[\w.-]{1,90}\.[a-zA-Z]{2,8}|(?:sk-|ghp_)\w{14,}|\+91[ -]?\d{10}"
)
CANDIDATES = (
    "user_query",
    "user_question",
    "instruction",
    "utterance",
    "prompt",
    "question",
    "user_1",
    "patient",
    "text",
    "title",
)


def analyse(folder):
    import pyarrow.parquet as pq

    csv.field_size_limit(10_000_000)
    seen, known, done, sets = {}, {}, set(), {}
    for p in sorted(folder.glob("*.zip"), key=lambda p: (len(p.stem), p.stem)):
        with p.open("rb") as raw:
            digest = hashlib.file_digest(raw, "sha256").hexdigest()
        row = Counter()
        if digest in seen:
            yield (p.name, {"duplicate_archive": seen[digest]})
            continue
        seen[digest] = p.name
        with zipfile.ZipFile(p) as z:
            if (
                len(z.infolist()) > 500
                or sum(m.file_size for m in z.infolist()) > 1_500_000_000
            ):
                raise ValueError("Unexpected archive size")
            for m in z.infolist():
                if (
                    m.flag_bits & 1
                    or m.file_size > 800_000_000
                    or m.compress_size * 200 < m.file_size
                ):
                    raise ValueError("Unaccepted member size or encryption")
                if m.is_dir():
                    continue
                with z.open(m) as f:
                    h = hashlib.file_digest(f, "sha256").hexdigest()
                if h in done:
                    row["duplicate_files"] += 1
                    continue
                done.add(h)
                ext = Path(m.filename).suffix.lower()
                with z.open(m) as f:
                    if ext == ".parquet":
                        obj = pq.ParquetFile(
                            io.BytesIO(f.read()),
                            thrift_string_size_limit=2**24,
                            thrift_container_size_limit=1000000,
                        )
                        for batch in obj.iter_batches(batch_size=2048):
                            row["parquet_rows"] += batch.num_rows
                            row["parquet_null_cells"] += sum(
                                c.null_count for c in batch.columns
                            )
                        continue
                    if ext not in (".csv", ".json", ".jsonl", ".txt", ".ipynb"):
                        continue
                    t = io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")
                    if ext in (".json", ".ipynb"):
                        obj = json.load(t)
                        row["json_containers"] += 1
                        continue
                    if ext == ".jsonl":
                        for line in t:
                            json.loads(line)
                            row["jsonl_rows"] += 1
                        continue
                    if ext == ".txt":
                        row["text_lines"] += sum(1 for line in t if line.strip())
                        continue
                    reader = csv.reader(t)
                    names = [k.lower().strip() for k in next(reader)]
                    idx = next((names.index(c) for c in CANDIDATES if c in names), None)
                    label = (
                        "eval"
                        if any(w in m.filename.lower() for w in ("test", "validation"))
                        else "train"
                        if "train" in m.filename.lower()
                        else "unsplit"
                    )
                    for record in reader:
                        row["csv_rows"] += 1
                        if len(record) != len(names):
                            row["ragged_rows"] += 1
                        if any(not v.strip() for v in record):
                            row["with_blanks"] += 1
                        if idx is None or idx >= len(record):
                            continue
                        text = record[idx]
                        if "�" in text:
                            row["decode_warning"] += 1
                        sample = text[:1000]
                        if any(
                            m in sample for m in ("@", "sk-", "ghp_", "+91")
                        ) and PII.search(sample):
                            row["review_patterns"] += 1
                        key = hashlib.sha256(
                            " ".join(text.casefold().split()).encode()
                        ).digest()
                        if key in known:
                            row["repeated_inputs"] += 1
                        known[key] = 1
                        if label != "unsplit":
                            other = "train" if label == "eval" else "eval"
                            if key in sets.get(other, ()):
                                row["split_matches"] += 1
                            sets.setdefault(label, set()).add(key)
        yield (p.name, dict(row))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("folder", type=Path)
    for name, stats in analyse(ap.parse_args().folder):
        print(json.dumps({"archive": name, **stats}), flush=True)
