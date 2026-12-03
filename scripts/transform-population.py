import argparse
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/source/owid-un-wpp-2024.csv"
OUTPUT = ROOT / "public/data/population-un-wpp-2024.json"
START, END = 1950, 2023
VALUE = "Population (historical estimates)"


def transform():
    entities = {}
    seen = set()
    with SOURCE.open(encoding="utf-8", newline="") as file:
        rows = csv.DictReader(file)
        if rows.fieldnames != ["Entity", "Code", "Year", VALUE]:
            raise ValueError(f"Unexpected source header: {rows.fieldnames}")
        for row in rows:
            code, name = row["Code"], row["Entity"]
            if not (re.fullmatch(r"[A-Z]{3}", code) or code == "OWID_KOS"):
                continue
            year = int(row["Year"])
            if not START <= year <= END or (code, year) in seen:
                raise ValueError(f"Duplicate or out-of-range record: {code} {year}")
            seen.add((code, year))
            entity = entities.setdefault(code, {
                "id": code, "name": name, "values": [None] * (END - START + 1)
            })
            if entity["name"] != name:
                raise ValueError(f"Inconsistent source label for {code}")
            value = row[VALUE].strip()
            if value and not re.fullmatch(r"[0-9]+", value):
                raise ValueError(f"Invalid population: {code} {year} {value}")
            entity["values"][year - START] = int(value) if value else None
    revision = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    return {
        "id": "owid-un-wpp-2024",
        "schemaVersion": 1,
        "sourceSha256": revision,
        "startYear": START,
        "endYear": END,
        "unit": "people",
        "entities": [entities[code] for code in sorted(entities)],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = json.dumps(transform(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if args.check:
        if OUTPUT.read_text(encoding="utf-8") != content:
            raise SystemExit("Data asset does not match the pinned source. Run npm run data:build.")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(content, encoding="utf-8")
