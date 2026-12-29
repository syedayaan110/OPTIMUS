"""Run against a verified model. Only public synthetic prompts go in this probe."""

import argparse
import json
import time
from pathlib import Path

import psutil

from backend.engine import Config, Engine, Unavailable

QUESTIONS = [
    ("What is 17 times 9? Reply with only the number.", "153"),
    ("In Python, what is the value of len([2,5,8])? Reply with only the number.", "3"),
    (
        "I have 500 rupees and spend 145. How many rupees remain? Reply with only the amount.",
        "355",
    ),
    ("दो और तीन का जोड़ क्या है? Reply with only the number.", "5"),
    ("دو اور تین کا مجموعہ کیا ہے؟ Reply with only the number.", "5"),
]


def run():
    p = argparse.ArgumentParser()
    p.add_argument("server", type=Path)
    p.add_argument("weights", type=Path)
    p.add_argument("--legacy", action="store_true")
    p.add_argument(
        "--repack",
        action="store_true",
        help="Benchmark default llama.cpp weight repacking.",
    )
    args = p.parse_args()
    e = Engine(
        Config(args.server, args.weights, legacy=args.legacy, repack=args.repack)
    )
    print(json.dumps(e.info), flush=True)
    try:
        cases = [(q, a, "fast") for q, a in QUESTIONS]
        if not args.legacy:
            cases += [
                (QUESTIONS[0][0], "153", "thinking"),
                (QUESTIONS[1][0], "3", "standard"),
            ]
        for query, expected, mode in cases:
            start = time.monotonic()
            answer = ""
            peak = 0
            first = None
            try:
                for chunk in e.stream(
                    [
                        {
                            "role": "system",
                            "content": "You are OPTIMUS. Answer directly. No tools or external access.",
                        },
                        {"role": "user", "content": query},
                    ],
                    mode,
                ):
                    if first is None:
                        first = time.monotonic() - start
                    if e.proc:
                        peak = max(
                            peak,
                            psutil.Process(e.proc.pid).memory_info().rss // 1048576,
                        )
                    answer += chunk
                print(
                    json.dumps(
                        dict(
                            mode=mode,
                            expected=expected,
                            correct=answer.strip() == expected,
                            first_s=round(first, 3),
                            total_s=round(time.monotonic() - start, 3),
                            rss_mib=peak,
                            length=len(answer),
                            timings=e.metrics,
                        )
                    ),
                    flush=True,
                )
            except Unavailable as exc:
                print(json.dumps({"mode": mode, "error": str(exc)}), flush=True)
                if not answer:
                    break
    finally:
        e.unload()


if __name__ == "__main__":
    run()
