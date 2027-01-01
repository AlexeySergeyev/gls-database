"""Readers for the raw tables."""
import csv
import re
from pathlib import Path


def number(text: str | None) -> float | None:
    """Return the leading number of a cell, or None if there is none."""
    match = re.match(r"\s*([-+]?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?)", text or "")
    return float(match[1]) if match else None


def read_vizier_tsv(path: Path) -> list[dict[str, str]]:
    """Read a VizieR TSV file: '#' comments, header, units, dashes, rows."""
    text = path.read_text(encoding="utf-8", errors="replace")
    lines = [line for line in text.split("\n") if line.strip() and not line.startswith("#")]
    header = lines[0].split("\t")
    dashes = next(i for i, line in enumerate(lines) if set(line) <= {"-", "\t"})
    return [
        dict(zip(header, (cell.strip() for cell in line.split("\t")), strict=True))
        for line in lines[dashes + 1 :]
    ]


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))
