# Reporting a security issue

Do not put private notes, model prompts, screenshots of real accounts, vault copies, signing keys or credentials in GitHub issues. For a suspected vulnerability, use GitHub’s private reporting option if available. If no private channel is offered, request a contact channel from the maintainer without disclosing sensitive details.

This development branch is for one owner. Keep both local servers on loopback. Do not port-forward them. Test on fictional data first. Existing preview installers have not passed publisher signing and hardware acceptance. Keep OS protection enabled.

[Threat model](docs/threat-model.md) · [Rebuild review](docs/next/SECURITY_REPORT.md) · [Release conditions](docs/next/RELEASE_CHECKLIST.md)

## Shared service

The hosted web service is public. Use a dedicated provider key with a spending cap. Configure the shared quota store for limits across server instances. Rotate a disclosed key at its provider and redeploy. Never upload a signing key or model token to a repository. Browser preferences and chat history are stored separately from the encrypted notebook. Disable preference sharing on a shared device and clear local data before handing it over.

The free hosted model requires approval in each new browser session. The deployment identity is sent only to the Vercel AI Gateway endpoint. The provider logs prompts and replies. Avoid confidential data. The local notebook and personal model modes remain separate.
