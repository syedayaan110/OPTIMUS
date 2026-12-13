# Input data review · 13 December 2026

I screened the 19 candidate archives outside the repository. No archive contents, identifiers or raw conversations were added to the repository, sent to an external model or used to update model weights. The existing multilingual classifier uses a separately documented [MASSIVE split](../../app/training/README.md).

## Integrity and selection

All 53 ZIP members were read through the end with CRC checking. There were 47 different member hashes. The archives totalled 579,269,053 bytes and their declared unpacked size was 2,002,005,333 bytes before deduplication. Two archive pairs were byte-identical. Each member was hashed and compared without running any embedded code.

| Input number | Content | Disposition |
|---|---|---|
| 1 | Agent catalogue | Metadata only. External repositories require separate review. |
| 2 | Prompt pools, generated text, fidelity statistics and removal logs | Mixed sources, including unverified rows. Preserve splits and exclusions. |
| 3 | Synthetic prompts and passages | README states CC BY 4.0. Assess scope and retain attribution before considering an evaluation. |
| 4 | Intent and customer service utterances | Two CDLA Sharing 1.0 notices. Keep separate for licensing review. |
| 5 | Support instructions and replies | No matching grant established from this archive. |
| 6 | Multiple choice questions | Hold for contamination and provenance checks. |
| 7 | Long text CSV | 116,251 parsed rows. Eight input fields carried replacement characters. Review source encoding. |
| 8, 9, 10 | Conversations, paired input and label files | Repeated questions and unclear permission to reuse. Keep turns together. |
| 11, 17 | Flight function calls, identical archives | Noncommercial share-alike terms stated by publisher. Exclude from a commercial model. CSV and JSONL are alternate representations. |
| 12 | Utility function calls | Same noncommercial terms. Keep out of production. Never turn examples into live transactions. |
| 13 | Notebook | Parsed JSON structure only. Code was not executed. |
| 14, 18 | OpenAssistant train and validation exports, identical archives | Review identifiers and overlaps. Verify upstream licence and export provenance. |
| 15 | Prediction train, test and submission files | Preserve test partition. Shared prompts make row-random splitting misleading. |
| 16 | Medical conversations | Exclude. Sensitive subject, uncertain consent, replacement character and possible identifiers. |
| 19 | Intent JSON | Syntax valid. Needs a class mapping and provenance review. |

## Quality checks

After exact archive and member deduplication, parsers counted 791,324 CSV rows, 403,034 Parquet rows and 153,954 JSONL objects. These are format counts, with overlap across files. They must not be added into a training-example count. CSV checks found 90,373 rows containing a blank field, including optional fields. The selected input field repeated 123,549 times after lowercasing and whitespace normalization. There were 768 matches across filename-derived training and evaluation groups. Shared prompts warrant review even when the response or label differs.

The limited detector flagged 538 inputs in the first 1,000 characters of selected CSV fields. These are review candidates, not verified disclosures. It cannot clear the other fields, medical text, nested payloads, Parquet strings or near-duplicates for public use. No training rights are inferred from public availability or possession. Do not merge the archives. Before any fine-tune, document rights and consent, redact and review, split by source and user, compare with the frozen evaluation set, and evaluate a new checkpoint without replacing production weights.
