# Technical debt by consequence

1. **Release blockers.** The x64 packages lack embedded publisher signatures. Android uses a preview key. Verify the distribution signing identity, upgrade and uninstall behaviour, recovery and a clean device scan before any general release.
2. **Missed voice stops.** One of five synthetic stops was missed. Keep a visible manual stop, verify background termination and test real noise and regional speech on devices. Do not tune the threshold on those five clips and call the resulting number independent.
3. **Model lifecycle.** Python’s old Ollama path, the Windows native subprocess and Android JNI have different budgets and templates. Version the new desktop runtime separately. Eliminate stale suggestions that imply access to a notebook the model has not received.
4. **State boundaries.** The Python vault and the installable notebook have different IDs and deletion semantics. Test revocation and conflict handling before bridging them. Avoid seeding a new store with private backups.
5. **Evaluation.** Measure user-approved tasks, citation support, denials, battery use and cold latency separately. The text classifier score cannot stand in for any of those measurements.
