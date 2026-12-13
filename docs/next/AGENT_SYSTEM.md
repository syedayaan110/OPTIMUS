# Execution model

The private Commands page accepts a bounded rule grammar and up to eight GREEN operations. Review computes a private state copy, then seals it in memory for up to two minutes. Approval checks the original state and undo revision, commits the same proposal and verifies the stored state and receipt. A change from another client makes a review stale. Stop discards reviews. Undo restores one previous command snapshot after a new review. See [the workflow contract](WORKFLOWS.md).

The **Research** route can collect cited passages. It cannot perform a write on its own. Qwen returns advisory text or proposes quotes that must match the original text. An experimental structured proposal was tested off the execution path. Nothing in a model reply selects an executable, changes permission tiers or implicitly approves a task.

The larger portfolio of specialist agents in the roadmap is planned. The existing desktop controller has a separate supervisor and registry. No access from the public webpage to the supervisor exists.
