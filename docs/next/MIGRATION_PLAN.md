# Reversible migration

1. Preserve the old builds, source pins and checksums. Create a Git bundle with all refs and verify it. Use a new branch from d918ede. Work only with disposable vaults for development.
2. Keep old clients operable. Place the new local service in an independent data directory. Use explicit paths for weights. Refuse to overwrite a model or to load a mismatched digest. Leave existing installers unchanged.
3. With every existing client closed, make a private encrypted export or a complete copy of the vault directory on the owner’s device. Restore to a separate directory on the same account. Verify unlock, sample counts and a known entry. Keep both copies. A Windows DPAPI vault may depend on the original user account.
4. Validate local commands, authentication, lockout, model cancellation and resource limits. Keep generated text advisory. Compare both models in an identical runtime before recommending a migration.
5. For a rollback, stop the new local process, preserve the new encrypted state separately and relaunch the earlier client with its original data. No automatic schema conversion or data deletion is part of this trial.

A native rollout additionally needs real Android and Windows acceptance, signed packages, a threat review and a verified backup restore. Stop if any required device check fails.
