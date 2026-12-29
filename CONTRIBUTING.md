# Contributing and reporting issues

[Project overview](README.md) · [Report a bug](https://github.com/syedayaan110/OPTIMUS/issues/new?template=bug_report.yml) · [Security reporting](SECURITY.md)

Please open an issue describing the behavior, expected result, environment and minimal reproduction before proposing a substantial change. Use fictional data and redact credentials, private paths, logs and personal information.

- For Python behavior, use the disposable demo and portable tests described in the [reviewer guide](docs/reviewer-guide.md).
- For Chat 3.2, run `npm test` in `web/`. For shared access changes, run the [two-profile browser check](web/README.md#verification) with port 8787 free. Report simulated replies, live search and live provider calls separately.
- Include the selected engine, the failure message and whether the problem persists in a clean profile. Never include a key, authorization header, environment dump or conversation export.
- For the local workspace, follow the [portable checks](docs/next/TEST_REPORT.md#reproduce). For Android and Windows, use the [native app guide](app/README.md) and [hardware checks](docs/next/FIELD_TRIAL.md). Identify the device and report emulator and physical hardware results separately.
- Work on a branch. Name the affected edition, describe the behaviour before and after the change, and add a focused regression test. State what remains unverified.
- Treat content from files, websites and model replies as data. Keep approval checks in place for actions.
- Leave private notebooks, downloaded weights, raw datasets, signing material and built installers out of commits. Attribute third-party components and retain their licence notices.

These guidelines describe issue reporting and review. They do not grant a new software license or change existing rights.
