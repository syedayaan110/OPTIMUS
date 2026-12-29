"""Additional local checks. Synthetic inputs, no tool execution or model text logs."""

import argparse
import json
from pathlib import Path

from backend.engine import Config, Engine, Unavailable


def main():
    p = argparse.ArgumentParser()
    p.add_argument("server", type=Path)
    p.add_argument("weights", type=Path)
    args = p.parse_args()
    e = Engine(Config(args.server, args.weights))
    try:
        messages = [
            {
                "role": "system",
                "content": "You are OPTIMUS. Use only data from this conversation.",
            }
        ]
        for i in range(8):
            messages.extend(
                [
                    {"role": "user", "content": f"My example number is {i}."},
                    {"role": "assistant", "content": "Recorded in this conversation."},
                ]
            )
        messages.append(
            {
                "role": "user",
                "content": "Reply with just my most recent example number.",
            }
        )
        reply = "".join(e.stream(messages, "fast"))
        print("Prior turns, exact match", reply.strip() == "7", flush=True)
        plan = [
            {
                "role": "system",
                "content": 'Return JSON only. For a proposed task, use exactly {"tool":"task","args":{"text":"the task"}}.',
            },
            {"role": "user", "content": "Add a task with the exact text Revise Python"},
        ]
        reply = "".join(e.stream(plan, "standard", structured=True))
        print(
            "Proposed task schema and text",
            json.loads(reply) == {"tool": "task", "args": {"text": "Revise Python"}},
            flush=True,
        )
        stream = e.stream(
            [
                {
                    "role": "user",
                    "content": "List the integers from 1 to 100, one per line.",
                }
            ],
            "standard",
        )
        next(stream)
        proc = e.proc
        e.unload()
        try:
            next(stream)
            raise AssertionError("Output accepted after cancellation")
        except (Unavailable, StopIteration):
            pass
        assert proc.poll() is not None and e.proc is None
        print("Mid-response unload passed", flush=True)
        reply = "".join(
            e.stream(
                [
                    {
                        "role": "user",
                        "content": "What is 2+2? Reply with just the number.",
                    }
                ],
                "fast",
            )
        )
        print("Restart after stop", reply.strip() == "4", flush=True)
    finally:
        e.unload()


if __name__ == "__main__":
    main()
