"""Import the three published read-only datasets into the evidence viewers."""

import argparse
import csv
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("bar", type=Path)
parser.add_argument("physgauge", type=Path)
parser.add_argument("oml_reports", type=Path)
arguments = parser.parse_args()
destination = Path(__file__).resolve().parents[1] / "showcase/evidence-demos/records"
destination.mkdir(exist_ok=True)


def verified(path, expected):
    payload = path.read_bytes()
    actual = hashlib.sha256(payload).hexdigest()
    if actual != expected:
        raise SystemExit(f"Frozen input differs: {path.name} ({actual})")
    return payload


def select_rows(path, digest, columns):
    payload = verified(path, digest).decode("utf-8-sig")
    return [{key: row[key] for key in columns} for row in csv.DictReader(payload.splitlines())]


for slug, source, digest in (
    ("browser-agent-regression", arguments.bar, "040079cb09fcc827f87d08911efb2a359431d69fb185780906380af907b3736a"),
    ("physgauge", arguments.physgauge, "8f2dbc87423a411672409c4907c80b0b4d61cce3818da81007b72f604edd1d9f"),
):
    (destination / f"{slug}.json").write_bytes(verified(source, digest))
runs = select_rows(
    arguments.oml_reports / "run-summary.csv",
    "7cecd89032f1759d1040e07395df33134ab1a6188eece085ef70deb75570973f",
    ("backend", "measurement_attempts", "mean_score", "median_latency_ms"),
)
categories = select_rows(
    arguments.oml_reports / "category-summary.csv",
    "cd8e7af2a8d5318a9b9ea953d9a358d91f66e6cec5e3b50445f3c09bcdc0c61d",
    ("backend", "category", "unique_tasks", "mean_score", "median_latency_ms"),
)
(destination / "openmultimodallab.json").write_text(
    json.dumps({"runs": runs, "categories": categories}, indent=2, ensure_ascii=False) + "\n",
    encoding="utf-8",
    newline="\n",
)
