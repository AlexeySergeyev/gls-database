"""Write the files used by the site."""
import csv
import json
from pathlib import Path

SYSTEM_COLUMNS = (
    "name", "aliases", "ra_deg", "dec_deg", "type", "max_separation_arcsec",
    "z_source", "z_source_origin", "z_lens", "z_lens_origin",
    "w1_mag", "w2_mag", "wise_origin", "discovery_bibcodes",
)
COMPONENT_COLUMNS = ("name", "component", "ra_deg", "dec_deg", "astrometry", "gaia_dr3", "g_mag", "bp_mag", "rp_mag")
DELAY_COLUMNS = ("name", "pair", "delay_days", "error_days", "bibcode")


def summary(lens: dict) -> dict:
    """The part of a record used by the main page."""
    discovery = next(ref for ref in lens["references"] if ref["role"] == "discovery")
    return {
        "slug": lens["slug"], "name": lens["name"], "aliases": lens["aliases"],
        "ra": lens["ra"], "dec": lens["dec"], "l": lens["l"], "b": lens["b"],
        "ra_str": lens["ra_str"], "dec_str": lens["dec_str"],
        "type": lens["type"], "separation": lens["separation"],
        "z_source": lens["z_source"]["value"] if lens["z_source"] else None,
        "z_lens": [item["value"] for item in lens["z_lens"]],
        "delays": len(lens["delays"]),
        "gaia": any(c["gaia_dr3"] for c in lens["components"]),
        "discovery": f"{lens['discovery'][0]['author']} {lens['discovery'][0]['year']}",
        "bibcode": discovery["bibcode"],
    }


def _dump(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def _table(path: Path, columns: tuple[str, ...], rows: list[tuple]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(rows)


def write_json(lenses: list[dict], folder: Path) -> None:
    _dump(folder / "systems.json", [summary(lens) for lens in lenses])
    _dump(folder / "lenses.json", lenses)


def write_csv(lenses: list[dict], folder: Path) -> None:
    def join(values: list) -> str:
        return ";".join(str(v) for v in values)

    _table(folder / "gls_systems.csv", SYSTEM_COLUMNS, [
        (
            lens["name"], join(lens["aliases"]), lens["ra"], lens["dec"], lens["type"], lens["separation"],
            lens["z_source"]["value"] if lens["z_source"] else None,
            lens["z_source"]["source"] if lens["z_source"] else None,
            join([item["value"] for item in lens["z_lens"]]),
            join([item["source"] for item in lens["z_lens"]]),
            join([w["w1"] for w in lens["wise"]]),
            join(["" if w["w2"] is None else w["w2"] for w in lens["wise"]]),
            join([w["source"] for w in lens["wise"]]),
            join([r["bibcode"] for r in lens["references"] if r["role"] == "discovery" and "bibcode" in r]),
        )
        for lens in lenses
    ])
    _table(folder / "gls_components.csv", COMPONENT_COLUMNS, [
        (lens["name"], c["label"], c["ra"], c["dec"], c["astrometry"], c["gaia_dr3"], c["g"], c["bp"], c["rp"])
        for lens in lenses for c in lens["components"]
    ])
    _table(folder / "gls_time_delays.csv", DELAY_COLUMNS, [
        (
            lens["name"], d["pair"], d["value"], d["error"],
            join([r["bibcode"] for r in lens["references"] if r["role"] == "delay" and "bibcode" in r]),
        )
        for lens in lenses for d in lens["delays"]
    ])
