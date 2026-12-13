# Read-only candidate data audit

Use an isolated, non-networked analysis environment with a copy of the ZIP files. Files are untrusted. Place archives outside the source tree. The scanner parses common tabular formats without extraction. It reads notebooks as JSON, never executes notebook cells and does not modify weights. Limit memory and CPU for untrusted input.

```sh
python -m pip install "pyarrow==26.0.1"
python ml/audit.py /path/to/archives
```

The output is JSON Lines with local filenames and aggregate signals. Keep it private. The script bounds ZIP member sizes and expansion, checks complete reads and SHA-256 duplicates, counts structural blanks, and compares a selected candidate field where the schema is recognised. It does not validate legality, diagnose medical quality, prove privacy, deduplicate semantic paraphrases, or prove absence of leakage. Use it for triage. [Findings and limits](../docs/next/DATASET_AUDIT.md).

Classifier training and evaluation are documented [separately](../app/training/README.md). None of the newly submitted archives is an approved training set.
