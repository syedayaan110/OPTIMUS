"""Measure the authenticated review path with a new temporary vault and synthetic inputs."""

import json
import platform
import statistics
import tempfile
import time
from pathlib import Path

from fastapi.testclient import TestClient

from backend.service import Owner, Settings, create_app


def main() -> None:
    times = []
    with tempfile.TemporaryDirectory() as temp:
        settings = Settings(Path(temp))
        owner = Owner(settings, "temporary benchmark only")
        with TestClient(
            create_app(owner),
            base_url=settings.endpoint,
            headers={"Authorization": "Bearer " + owner.key},
        ) as client:
            for i in range(20):
                start = time.perf_counter()
                draft = client.post(
                    "/command", json={"text": f"task Revision {i} && expense 5 tea"}
                )
                draft.raise_for_status()
                handle = {"plan_id": draft.json()["plan_id"]}
                first = client.post("/approve", json=handle)
                first.raise_for_status()
                times.append((time.perf_counter() - start) * 1000)
                if first.json()["receipt"]["status"] != "verified":
                    raise RuntimeError("Approval failed.")
                if not client.post("/approve", json=handle).json()["replayed"]:
                    raise RuntimeError("Replay failed.")
            with owner.vault() as db:
                state = db.read()
                if (
                    len(state["tasks"]),
                    len(state["expenses"]),
                    sum(e["paise"] for e in state["expenses"]),
                ) != (20, 20, 10000):
                    raise RuntimeError("Verification failed.")
                events = db.verify_audit()
    print(
        json.dumps(
            dict(
                python=platform.python_version(),
                arch=platform.machine(),
                n=len(times),
                median_ms=round(statistics.median(times), 2),
                p95_nearest_rank_ms=round(sorted(times)[18], 2),
                max_ms=round(max(times), 2),
                events=events,
                verified_replays=20,
            ),
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
