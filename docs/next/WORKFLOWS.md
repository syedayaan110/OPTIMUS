# Workflow contract 1

A developer can assemble existing local notebook actions into a reviewable recipe. Use a trusted client on the same machine. Keep the per-session bearer token in that client. A recipe has no credentials, network targets, imports, callbacks or code to load. There is no public endpoint and no general plugin installer.

[Sample revision workflow](../../examples/revision.json) · [Implementation](../../backend/workflows.py) · [Tests](../../tests/test_workflows.py)

## Interface

1. Read authenticated `GET /tools`. It returns the API version, maximum step count, fields, write flag, tier and timeout for each local tool.
2. Use `optimus.workflow/1`, a lowercase hyphenated name, a three-part numeric version, the exact set of tools as permissions and one command per entry. The sample declares task, agenda, total and week because “prepare my week” expands to three operations. Each command is parsed by the existing rules. The combined command must fit 2,000 characters and at most eight expanded steps.
3. Send the manifest as JSON to `POST /workflow`. The server rejects unknown fields, nested command separators, unsupported versions and excess or missing permissions. It executes the same in-memory preview as an interactive owner command. Nothing grants a new tool or a new permission. A manifest identifies its requested version, with no claim that its author has been verified.
4. Present the exact steps and proposed state to the owner. Only a decision from the owner should submit the returned ID to `/approve` or `/cancel`. See [receipt and retry behaviour](API_DOCUMENTATION.md). The server can verify possession of an authenticated session, not physical presence. Keep the token away from plugins.

## Try the validator without a token

Run this from the extracted source root in the configured virtual environment. It prints the combined text without contacting a service, opening the vault or applying any changes.

```sh
python -c "from pathlib import Path; from backend.workflows import Workflow; print(Workflow.model_validate_json(Path('examples/revision.json').read_bytes()).compile())"
```

Paste that text into the private Commands tab to review it. A Python developer can build other manifests using the same model. This contract does not provide isolation for arbitrary executable plugins. That separate feature needs a sandbox, independent grants, signed publisher identities and revocation tests.
