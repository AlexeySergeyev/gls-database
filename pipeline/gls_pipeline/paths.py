"""Locations of the project files."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
CORRECTIONS = ROOT / "data" / "corrections.csv"
MERGES = ROOT / "data" / "merges.csv"
NOTES = ROOT / "data" / "notes.csv"
BUILD = ROOT / "data" / "build"
PUBLIC = ROOT / "site" / "public"
