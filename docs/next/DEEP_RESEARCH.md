# Research in the private workspace

Select **Deep Research** (the initial mode). Try a fictional syllabus, such as “The algorithms class starts at 11 am in room 12.” Save it under **Private sources**, then ask when the algorithms class starts. The app returns a versioned passage. With Qwen installed, choose **Ask Qwen to select quotes**. Only text contained verbatim in a retrieved passage is accepted as a selection.

- **Offline.** Search indexed sources, private notebook notes and profile facts. Retrieval uses normalised words, a small curated synonym map and character trigrams. It is appropriate for a small notebook. No neural embedding service runs.
- **Web.** Review the exact query before sending it to English Wikipedia and Crossref. Only that query goes to the two fixed endpoints. Redirects are refused. No personal source body is automatically included. The switch resets after a submission. Public sources can record the request. If a managed network requires it, OPTIMUS_USE_SYSTEM_PROXY=1 opts these calls into system proxy settings. The local model transport remains proxy-free.
- **Review.** A DOI is a publication lead. Follow it to examine the paper. The app flags differing numbers in otherwise matching sentences and dates older than five years for some publication records. These heuristics do not verify arbitrary claims or resolve disagreements. Read the originals before submitting work.
- **Export.** DOCX saves the currently displayed report and link targets. Print / PDF opens the browser’s print flow. Exported files are outside the encrypted vault. Protect and delete them yourself.

## Import a document

A small plain text, Markdown or CSV file can be inspected in the browser. For extraction of text from a trusted local file, run the following from a second activated terminal.

```sh
python -m scripts.import_document my-notes.pdf
```

Use the private session token only at the local prompt. The importer reads one selected local file. It also accepts DOCX, XLSX, HTML, TXT, Markdown and CSV. It does not run scripts, evaluate spreadsheet formulas, fetch links, open repositories or crawl folders. PDF text order, images, floating elements and complex tables can be missing. Large, encrypted or scanned PDFs require a separate review. Local parsers have size limits but are not a sandbox for hostile files. Avoid untrusted documents. No email or cloud drive is connected.
