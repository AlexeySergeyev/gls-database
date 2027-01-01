"""Checks on the real data."""
import pytest

from gls_pipeline.__main__ import load_catalogue
from gls_pipeline.validate import EXPECTED, count, find_problems


@pytest.fixture(scope="module")
def catalogue():
    lenses, report = load_catalogue()
    return {lens["name"]: lens for lens in lenses}, report


def test_counts(catalogue):
    assert count(list(catalogue[0].values())) == EXPECTED


def test_q0957(catalogue):
    lens = catalogue[0]["Q0957+561"]
    assert lens["slug"] == "q0957p561"
    assert lens["z_source"]["value"] == 1.41
    assert lens["z_lens"][0]["value"] == 0.36
    offset = {c["label"]: (c["dx"], c["dy"]) for c in lens["components"]}
    assert offset["A"][1] - offset["B"][1] == pytest.approx(6.05, abs=0.01)  # A is the northern image
    assert offset["G1"][1] - offset["B"][1] == pytest.approx(1.03, abs=0.01)  # G1 is next to B
    assert lens["note"] is None
    assert [(w["component"], w["w1"]) for w in lens["wise"]] == [("A", 13.507), ("B", 13.261)]


def test_notes(catalogue):
    noted = [lens for lens in catalogue[0].values() if lens["note"]]
    assert len(noted) == 9


def test_corrected_redshifts(catalogue):
    lens = catalogue[0]["SDSSJ1334+3315"]
    assert lens["z_source"] == {"value": 2.426, "source": "correction:2011ApJ...738...30R", "uncertain": False}
    assert [z["value"] for z in lens["z_lens"]] == [0.557]


def test_neighbour_galaxy_is_not_a_lens(catalogue):
    assert [z["value"] for z in catalogue[0]["MG1549+3047"]["z_lens"]] == [0.111, 0.604]


def test_duplicate_is_merged(catalogue):
    lenses, _ = catalogue
    assert "J1220+0112" not in lenses
    assert "J1220+0112" in lenses["J122018+011253"]["aliases"]


def test_report(catalogue):
    filled = [field for _, field, _ in catalogue[1]["filled"]]
    assert {f: filled.count(f) for f in set(filled)} == {"z_source": 3, "z_lens": 10, "wise": 40}
    assert len(catalogue[1]["unmatched"]) == 8


def test_find_problems_reports_bad_redshift(catalogue):
    lens = dict(catalogue[0]["Q0957+561"])
    lens["z_lens"] = [{"value": 5.0, "source": "gral-x", "uncertain": False}]
    assert find_problems([lens]) == ["Q0957+561: lens z=5.0 is not below source z=1.41"]
