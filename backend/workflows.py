"""Versioned data-only workflow contract. No imports or execution of plugin code."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from optimus.actions import TOOLS, Rejected, check_text
from optimus.router import rules


class Workflow(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    api: Literal["optimus.workflow/1"]
    name: str = Field(pattern=r"^[a-z][a-z0-9-]{0,47}$")
    version: str = Field(pattern=r"^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$")
    permissions: list[str] = Field(min_length=1, max_length=8)
    commands: list[str] = Field(min_length=1, max_length=8)

    def compile(self) -> str:
        if any("&&" in part or not part.strip() for part in self.commands):
            raise Rejected("Each workflow entry must contain one command.")
        text = " && ".join(part.strip() for part in self.commands)
        check_text(text)
        steps = rules(text)
        if not steps:
            raise Rejected("Use the local command registry.")
        required = {step["tool"] for step in steps}
        if len(self.permissions) != len(required) or set(self.permissions) != required:
            raise Rejected("Declare exactly the tools used.")
        if any(TOOLS[tool].tier != "GREEN" for tool in required):
            raise Rejected("Only private GREEN tools are supported.")
        return text


def capabilities() -> dict:
    return {
        "api": "optimus.workflow/1",
        "max_steps": 8,
        "tools": {
            key: dict(
                fields=spec.fields,
                writes=spec.writes,
                tier=spec.tier,
                timeout_s=spec.timeout_s,
            )
            for key, spec in TOOLS.items()
            if spec.tier == "GREEN"
        },
    }
