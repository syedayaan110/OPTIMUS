# Integration notes

All three user-supplied archives were inventoried, including nested archives. Tests ran against separate copies before integration. The source trees use the same Python module name with different storage formats, so combining the directories would silently select the wrong implementation.

| Input | Files examined | Reused behaviour and source | Baseline results |
|---|---:|---|---|
| OPTIMUS source | 34 | Original desktop control project, personality, atomic review, encryption and refusal cases. The source code matched the existing Python project. | Design gate passed. 16 tests passed and one Windows test skipped. All 20 scripted outcomes passed, including three expected refusals. |
| Phase 1 bundle | 39 nested files and 2 outer documents | Secret redaction in the private gateway, approved tool boundaries and mock-versus-live benchmark distinction. | 43 tests passed. |
| v0.2 bundle | 60 nested files and 3 outer documents | Adapted Hinglish spelling normalisation, alias handling, opt-in classification and a measured comparison with fallback behaviour. Retained the upstream MIT notice. | 65 tests passed. |

The two alternative suites overlap. Their counts are not independent evidence of product quality. The packaged apps use the encrypted notebook schema. The two uploaded Python stores have no automatic migration. Their SQLite files should stay private and separate. Existing profile work and the Windows tray prototype remain intact.

## Deliberate boundaries

- An unsupported spoken command stays as editable text until the user reviews it. The model never grants itself execution rights.
- A local query reads saved entries. Public research sends only the displayed subject. The server receives only a reviewed question plus two mode flags. A gateway token authenticates that request.
- Version 0.4 adds explicit, time-limited Android microphone sessions and encrypted notebook pairing. No notification reading, unattended browsing, device control or cloud memory collection. Internet permission supports private LAN sync, reviewed online research and optional server queries.
- The original Python project has its own Windows hardware gate. This standalone preview does not certify the desktop control phases or unlock further automation.
