"""Bibcodes: parsing and ADS metadata."""
import html
import json
import re
from pathlib import Path

import requests

BIBCODE = re.compile(r"(?:1[89]|20)\d{2}[A-Za-z&.][\w&.]{13}[A-Za-z.:]")
ADS = "https://api.adsabs.harvard.edu/v1"
FIELDS = "bibcode,identifier,author,year,title,pub,volume,page"
CHUNK = 40


def parse_references(text: str) -> list[dict[str, str]]:
    """Split a reference cell into {'bibcode': ...} and {'url': ...} items."""
    items = []
    for token in re.split(r"[\s;,]+", text):
        if token in ("", "/"):
            continue
        if token.startswith("http"):
            items.append({"url": token})
        elif BIBCODE.fullmatch(token):
            items.append({"bibcode": token})
        else:
            raise ValueError(f"Unrecognised reference {token!r} in {text!r}")
    return items


def clean_title(title: str) -> str:
    """Remove HTML tags, entities and repeated spaces from an ADS title."""
    return " ".join(html.unescape(re.sub(r"</?[A-Za-z][^>]*>", "", title)).split())


def match_records(bibcodes: list[str], docs: list[dict]) -> dict[str, dict]:
    """Map each requested bibcode to its ADS record.

    ADS replaces preprint bibcodes after publication, so old codes are
    looked up in the 'identifier' list.
    """
    index = {}
    for doc in docs:
        for code in [doc["bibcode"], *doc.get("identifier", [])]:
            index[code] = doc
    found = {}
    for code in bibcodes:
        doc = index.get(code)
        if doc:
            found[code] = {
                "bibcode": doc["bibcode"],
                "authors": doc.get("author", []),
                "year": int(doc["year"]),
                "title": clean_title((doc.get("title") or [""])[0]),
                "journal": clean_title(doc.get("pub", "")),
                "volume": doc.get("volume", ""),
                "page": (doc.get("page") or [""])[0],
            }
    return found


def split_bibtex(text: str) -> dict[str, str]:
    """Split an ADS BibTeX export into entries keyed by bibcode."""
    entries = re.split(r"(?m)^(?=@)", text)
    return {
        match[1].strip(): entry.strip()
        for entry in entries
        if (match := re.match(r"@\w+\{([^,]+),", entry))
    }


def fetch(bibcodes: list[str], token: str) -> tuple[dict[str, dict], list[str]]:
    """Fetch metadata and BibTeX from ADS. Return (records, missing codes)."""
    session = requests.Session()
    session.headers["Authorization"] = f"Bearer {token}"
    records: dict[str, dict] = {}
    for start in range(0, len(bibcodes), CHUNK):
        chunk = bibcodes[start : start + CHUNK]
        query = " OR ".join(f'identifier:"{code}"' for code in chunk)
        reply = session.get(
            f"{ADS}/search/query", params={"q": query, "fl": FIELDS, "rows": 200}, timeout=30
        )
        reply.raise_for_status()
        records |= match_records(chunk, reply.json()["response"]["docs"])
    current = sorted({record["bibcode"] for record in records.values()})
    if current:
        reply = session.post(f"{ADS}/export/bibtex", json={"bibcode": current}, timeout=60)
        reply.raise_for_status()
        bibtex = split_bibtex(reply.json()["export"])
        for record in records.values():
            record["bibtex"] = bibtex.get(record["bibcode"], "")
    return records, [code for code in bibcodes if code not in records]


def read_token(env_file: Path) -> str:
    """Read ADS_DEV_KEY from the local .env file."""
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            key, _, value = line.partition("=")
            if key.strip() == "ADS_DEV_KEY" and value.strip():
                return value.strip().strip("\"'")
    raise SystemExit("ADS_DEV_KEY is missing. Copy .env.example to .env and add your token.")


def load(path: Path) -> dict[str, dict]:
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
