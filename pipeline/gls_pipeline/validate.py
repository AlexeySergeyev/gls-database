"""Checks that stop the build when the data are wrong."""
from collections import Counter

EXPECTED = {"systems": 363, "components": 1089, "delays": 195, "systems_with_delays": 73}


def count(lenses: list[dict]) -> dict[str, int]:
    return {
        "systems": len(lenses),
        "components": sum(len(lens["components"]) for lens in lenses),
        "delays": sum(len(lens["delays"]) for lens in lenses),
        "systems_with_delays": sum(bool(lens["delays"]) for lens in lenses),
    }


def find_problems(lenses: list[dict], expected: dict[str, int] | None = None) -> list[str]:
    """Return a description of every problem found."""
    problems = []
    if expected is not None and count(lenses) != expected:
        problems.append(f"counts {count(lenses)} differ from {expected}")
    for slug, n in Counter(lens["slug"] for lens in lenses).items():
        if n > 1:
            problems.append(f"slug {slug} is used {n} times")
    for lens in lenses:
        name = lens["name"]
        if not (0 <= lens["ra"] < 360 and -90 <= lens["dec"] <= 90):
            problems.append(f"{name}: position out of range")
        if not any(ref["role"] == "discovery" and "bibcode" in ref for ref in lens["references"]):
            problems.append(f"{name}: no discovery paper")
        values = [*lens["z_lens"], *([lens["z_source"]] if lens["z_source"] else [])]
        if any(not item["source"] for item in values):
            problems.append(f"{name}: redshift without a source")
        if lens["z_source"]:
            for item in lens["z_lens"]:
                if item["value"] >= lens["z_source"]["value"]:
                    problems.append(
                        f"{name}: lens z={item['value']} is not below source z={lens['z_source']['value']}"
                    )
    return problems
