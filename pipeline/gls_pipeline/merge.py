"""Combine GraL X with the local lists into one record per lens."""
import re
from collections import defaultdict

from .coords import describe, offsets, parse_sexagesimal, separation
from .references import parse_references
from .sources import number

MATCH_RADIUS = 15.0  # arcsec
CAMBRIDGE = "cambridge"
GRAL = "gral-x"
PAIRS = ("AB", "AC", "AD", "BC", "BD", "CD")
Row = dict[str, str]


def slugify(name: str) -> str:
    """URL part for a name: '+' becomes 'p' and '-' becomes 'm'."""
    text = name.lower().replace("+", "p").replace("-", "m")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def apply_corrections(rows: list[Row], corrections: list[Row]) -> dict[tuple[str, str, str], str]:
    """Edit rows in place. Return {(name, component, field): bibcode}."""
    index = {(row["Name"], row["Comp"]): row for row in rows}
    applied = {}
    for fix in corrections:
        key = (fix["name"], fix["component"])
        row = index.get(key)
        if row is None:
            raise ValueError(f"Correction for unknown component {key}")
        if row[fix["field"]] != fix["old"]:
            raise ValueError(
                f"Correction for {key} expects {fix['field']}={fix['old']!r}, "
                f"the table has {row[fix['field']]!r}"
            )
        row[fix["field"]] = fix["new"]
        applied[(*key, fix["field"])] = fix["bibcode"]
    return applied


def component_kind(label: str) -> str:
    if label.startswith("G"):
        return "galaxy"
    return "system" if label == "S" else "image"


def _unique(items: list[dict]) -> list[dict]:
    result = []
    for item in items:
        if item not in result:
            result.append(item)
    return result


def _redshifts(rows: list[Row], field: str, applied: dict) -> list[dict]:
    """Distinct redshifts of a system in row order: images first, then galaxies."""
    found: dict[float, dict] = {}
    for row in rows:
        value = number(row[field])
        if value is None or value in found:
            continue
        bibcode = applied.get((row["Name"], row["Comp"], field))
        found[value] = {
            "value": value,
            "source": f"correction:{bibcode}" if bibcode else GRAL,
            "uncertain": False,
        }
    return list(found.values())


def _references(rows: list[Row], delay: Row | None) -> list[dict]:
    items = []
    for role, field in (("discovery", "BibCode"), ("discovery", "BibCode2"), ("redshift", "r_zsource")):
        for row in rows:
            items += [{"role": role, **ref} for ref in parse_references(row[field])]
    if delay:
        items += [{"role": "delay", **ref} for ref in parse_references(delay["BibCode"])]
    return _unique(items)


def _lens_redshifts(rows: list[Row], applied: dict, z_source: dict | None) -> list[dict]:
    """Lens redshifts. A galaxy at or behind the quasar is a neighbour, not a lens."""
    found = _redshifts(rows, "zdef", applied)
    return [z for z in found if z_source is None or z["value"] < z_source["value"]]


def _wise(rows: list[Row]) -> list[dict]:
    """AllWISE sources. Wide systems can have more than one."""
    found: dict[str, dict] = {}
    for row in rows:
        if row["AllWISE"] and row["AllWISE"] not in found:
            found[row["AllWISE"]] = {
                "component": row["Comp"],
                "w1": number(row["W1mag"]),
                "w2": number(row["W2mag"]),
                "source": GRAL,
            }
    return list(found.values())


def _component(row: Row, ra0: float, dec0: float) -> dict:
    ra, dec = parse_sexagesimal(row["RAJ2000"], row["DEJ2000"])
    dx, dy = offsets(ra, dec, ra0, dec0)
    return {
        "label": row["Comp"],
        "kind": component_kind(row["Comp"]),
        "ra": round(ra, 8),
        "dec": round(dec, 8),
        "dx": round(dx, 4),
        "dy": round(dy, 4),
        "z": number(row["zdef"] if component_kind(row["Comp"]) == "galaxy" else row["zsource"]),
        "astrometry": row["rpos"],
        "gaia_dr3": row["GaiaDR3"] or None,
        "g": number(row["Gmag"]),
        "bp": number(row["BPmag"]),
        "rp": number(row["RPmag"]),
    }


def build_lens(name: str, rows: list[Row], delay: Row | None, applied: dict) -> dict:
    """Build one record from the GraL X rows of a system."""
    rows = sorted(rows, key=lambda r: (component_kind(r["Comp"]) == "galaxy", r["Comp"]))
    first = rows[0]
    ra, dec = float(first["RAcdeg"]), float(first["DEcdeg"])
    source = _redshifts(rows, "zsource", applied)
    if len(source) > 1:
        raise ValueError(f"{name} has several source redshifts")
    delays = []
    if delay:
        for pair in PAIRS:
            value = number(delay[f"t{pair}"])
            if value is not None:
                delays.append({"pair": pair, "value": value, "error": number(delay[f"e_t{pair}"])})
    return {
        "slug": slugify(name),
        "name": name,
        "aliases": [],
        "ra": round(ra, 6),
        "dec": round(dec, 6),
        **describe(ra, dec),
        "type": first["Type"],
        "separation": number(first["MaxSep"]) or None,
        "z_source": source[0] if source else None,
        "z_lens": _lens_redshifts(rows, applied, source[0] if source else None),
        "wise": _wise(rows),
        "discovery": [{"author": first["Author"], "year": int(first["Date"])}],
        "components": [_component(r, ra, dec) for r in rows],
        "delays": delays,
        "references": _references(rows, delay),
        "note": None,
        "image": None,
    }


def absorb_duplicate(keep: dict, drop: dict) -> None:
    """Add the name, discovery and references of a duplicate entry."""
    keep["aliases"].append(drop["name"])
    keep["discovery"] += drop["discovery"]
    keep["references"] = _unique(keep["references"] + drop["references"])


def _nearest(lenses: list[dict], ra: float, dec: float) -> dict | None:
    def distance(lens: dict) -> float:
        return min(separation(ra, dec, c["ra"], c["dec"]) for c in lens["components"])

    best = min(lenses, key=distance)
    return best if distance(best) < MATCH_RADIUS else None


def _add_alias(lens: dict, name: str) -> None:
    alias = name.strip("* ")
    if alias != lens["name"] and alias not in lens["aliases"]:
        lens["aliases"].append(alias)


def fill_gaps(lenses: list[dict], cambridge: list[Row], working: list[Row]) -> dict[str, list]:
    """Add aliases and missing values. Return a report of fills and conflicts."""
    report: dict[str, list] = {"filled": [], "conflicts": [], "unmatched": []}
    for row in working:
        lens = _nearest(lenses, float(row["ra"]), float(row["dec"]))
        if lens:
            _add_alias(lens, row["Name"])
        else:
            report["unmatched"].append(row["Name"])
    for row in cambridge:
        lens = _nearest(lenses, float(row["RA"]), float(row["DEC"]))
        if lens is None:
            continue
        _add_alias(lens, row["Name"])
        for column, field in (("z_qso", "z_source"), ("z_lens", "z_lens")):
            value = number(row[column])
            if value is None:
                continue
            known = lens[field] if field == "z_lens" else [lens[field]] if lens[field] else []
            if not known:
                item = {"value": value, "source": CAMBRIDGE, "uncertain": "*" in row[column]}
                lens[field] = [item] if field == "z_lens" else item
                report["filled"].append([lens["name"], field, row[column]])
            elif min(abs(value - item["value"]) for item in known) > 0.02:
                report["conflicts"].append(
                    [lens["name"], field, [item["value"] for item in known], row[column]]
                )
        if not lens["wise"] and number(row["W1"]) is not None:
            w2 = number(row["W2"])
            lens["wise"] = [{
                "component": None,
                "w1": round(number(row["W1"]), 3),
                "w2": None if w2 is None else round(w2, 3),
                "source": CAMBRIDGE,
            }]
            report["filled"].append([lens["name"], "wise", row["W1"]])
    return report


def build_catalogue(
    components: list[Row],
    delays: list[Row],
    corrections: list[Row],
    merges: list[Row],
    cambridge: list[Row],
    working: list[Row],
    notes: list[Row],
) -> tuple[list[dict], dict[str, list]]:
    """Return the lens records sorted by right ascension, and a report."""
    applied = apply_corrections(components, corrections)
    systems: dict[str, list[Row]] = defaultdict(list)
    for row in components:
        systems[row["Name"]].append(row)
    delay_by_name = {row["Name"]: row for row in delays}
    orphans = set(delay_by_name) - set(systems)
    if orphans:
        raise ValueError(f"Time delays for unknown systems: {sorted(orphans)}")
    lenses = {
        name: build_lens(name, rows, delay_by_name.get(name), applied)
        for name, rows in systems.items()
    }
    for merge in merges:
        absorb_duplicate(lenses[merge["keep"]], lenses.pop(merge["drop"]))
    for row in notes:
        lenses[row["name"]]["note"] = row["note"]
    result = sorted(lenses.values(), key=lambda lens: lens["ra"])
    return result, fill_gaps(result, cambridge, working)
