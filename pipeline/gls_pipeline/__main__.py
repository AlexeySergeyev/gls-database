"""Command line: python -m gls_pipeline {build,references,images,sky}."""
import argparse
import json
import time
from concurrent.futures import ThreadPoolExecutor

import requests

from . import export, images, references
from .merge import build_catalogue
from .paths import BUILD, CORRECTIONS, MERGES, NOTES, PUBLIC, RAW, ROOT
from .sources import read_csv, read_vizier_tsv
from .sky import save_sky
from .validate import EXPECTED, count, find_problems

IMAGE_INDEX = BUILD / "images.json"
REFERENCES = BUILD / "references.json"


def load_catalogue() -> tuple[list[dict], dict[str, list]]:
    lenses, report = build_catalogue(
        components=read_vizier_tsv(RAW / "gral-x" / "tablea1.tsv"),
        delays=read_vizier_tsv(RAW / "gral-x" / "tableb1.tsv"),
        corrections=read_csv(CORRECTIONS),
        merges=read_csv(MERGES),
        cambridge=read_csv(RAW / "local" / "known_gls.csv"),
        working=read_csv(RAW / "local" / "my_gls.csv"),
        notes=read_csv(NOTES),
    )
    problems = find_problems(lenses, EXPECTED)
    if problems:
        raise SystemExit("Data check failed:\n- " + "\n- ".join(problems))
    return lenses, report


def build() -> None:
    lenses, report = load_catalogue()
    index = json.loads(IMAGE_INDEX.read_text()) if IMAGE_INDEX.is_file() else {}
    for lens in lenses:
        lens["image"] = index.get(lens["slug"])
    export.write_json(lenses, BUILD)
    export.write_csv(lenses, PUBLIC / "data")
    (BUILD / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    print(count(lenses), {key: len(value) for key, value in report.items()})


def fetch_references() -> None:
    lenses, _ = load_catalogue()
    codes = sorted({r["bibcode"] for lens in lenses for r in lens["references"] if "bibcode" in r})
    records, missing = references.fetch(codes, references.read_token(ROOT / ".env"))
    BUILD.mkdir(parents=True, exist_ok=True)
    REFERENCES.write_text(json.dumps(records, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    print(f"{len(records)} of {len(codes)} bibcodes found in ADS")
    if missing:
        raise SystemExit("Not found in ADS:\n- " + "\n- ".join(missing))


def fetch_images() -> None:
    """Download missing cutouts. Safe to run again after a failure."""
    lenses, _ = load_catalogue()
    index = json.loads(IMAGE_INDEX.read_text()) if IMAGE_INDEX.is_file() else {}
    todo = [lens for lens in lenses if lens["slug"] not in index]
    session = requests.Session()

    def work(lens: dict) -> tuple[str, dict | None, str]:
        for attempt in range(3):
            try:
                return lens["slug"], images.save_cutout(lens, PUBLIC / "images", session), ""
            except (requests.RequestException, OSError) as error:
                message = str(error)
                time.sleep(2 * (attempt + 1))
        return lens["slug"], None, message

    failed = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for slug, image, error in pool.map(work, todo):
            if error:
                failed.append(f"{slug}: {error}")
            else:
                index[slug] = image
    BUILD.mkdir(parents=True, exist_ok=True)
    IMAGE_INDEX.write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    print(f"{sum(v is not None for v in index.values())} images, {len(failed)} failed")
    if failed:
        raise SystemExit("\n".join(failed))


def main() -> None:
    commands = {"build": build, "references": fetch_references, "images": fetch_images, "sky": lambda: save_sky(PUBLIC)}
    parser = argparse.ArgumentParser(prog="gls_pipeline")
    parser.add_argument("command", choices=commands)
    commands[parser.parse_args().command]()


if __name__ == "__main__":
    main()
