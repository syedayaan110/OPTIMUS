# Contributing and reporting issues

[Project overview](README.md)

Please open an issue describing the behavior, expected result, environment and minimal reproduction before proposing a substantial change. Use fictional data and redact credentials, private paths, logs and personal information.

- For Python behavior, use the disposable demo and portable tests described in the [reviewer guide](docs/reviewer-guide.md).
- For Chat 3.2, run `npm test` in `web/`. For shared access changes, run the [two-profile browser check](web/README.md#verification) with port 8787 free. Report simulated replies, live search and live provider calls separately.
- Include the selected engine, the failure message and whether the problem persists in a clean profile. Never include a key, authorization header, environment dump or conversation export.
- For device features, identify the device and distinguish emulator from real hardware results.
- Keep changes focused; explain what you tested and what is still unverified.

These guidelines describe issue reporting and review. They do not grant a new software license or change existing rights.
