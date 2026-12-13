# Release checklist

- [x] Preserve earlier commits, package checksums and the training split.
- [x] Pass the Linux portable suite and public browser flow.
- [x] Verify the pinned CPU weights, interruption and restart locally.
- [x] Keep raw candidate data, model binaries, private receipts and keys outside Git.
- [ ] Reproduce on the target laptop and Redmi Note 10S. Complete the [field trial](FIELD_TRIAL.md).
- [ ] Resolve missed voice stops and check noise, permissions and privacy indicators.
- [ ] Measure the 8 GB laptop, GPU and phone separately, including long-session and sleep tests.
- [ ] Complete a signed Android update trial and Windows publisher signing, Defender scan, clean install and uninstall.
- [ ] Verify backup recovery, device revocation, conflict handling and data retention with a reviewer.
- [ ] Audit transitive licences and security independently. Agree on an explicit licence for project-owned code before redistribution.
- [ ] Approve a specific release commit, publish signed checksums and verify independent downloads.

The branch ZIP is development source. It does not include Python, pretrained weights, private training data or installable phone binaries.
