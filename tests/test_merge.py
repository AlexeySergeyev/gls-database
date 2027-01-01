import pytest

from gls_pipeline.merge import apply_corrections, build_catalogue, build_lens, slugify


def test_slugify():
    assert slugify("Q0957+561") == "q0957p561"
    assert slugify("[BB92]0401-1613") == "bb92-0401m1613"


def test_apply_corrections_changes_the_row_and_checks_the_old_value(component):
    row = component("A", "00 00 00", "+00 00 00", zsource="0.5570")
    fix = {
        "name": "Q0000+000", "component": "A", "field": "zsource",
        "old": "0.5570", "new": "2.426", "bibcode": "2011ApJ...738...30R",
    }
    applied = apply_corrections([row], [fix])
    assert row["zsource"] == "2.426"
    assert applied == {("Q0000+000", "A", "zsource"): "2011ApJ...738...30R"}
    with pytest.raises(ValueError, match="expects"):
        apply_corrections([row], [fix])


def test_build_lens_collects_redshifts_and_offsets(component):
    rows = [
        component("G", "00 00 00", "+00 00 00", zdef="0.5"),
        component("G2", "00 00 00", "+00 00 03", zdef="1.5"),
        component("B", "00 00 00.1", "+00 00 00", zsource="1.5"),
        component("A", "00 00 00", "+00 00 01", zsource="1.5", zdef="0.4"),
    ]
    lens = build_lens("Q0000+000", rows, None, {})
    assert [c["label"] for c in lens["components"]] == ["A", "B", "G", "G2"]
    assert lens["z_source"] == {"value": 1.5, "source": "gral-x", "uncertain": False}
    assert [z["value"] for z in lens["z_lens"]] == [0.4, 0.5]  # G2 is at the quasar redshift
    assert lens["components"][3]["z"] == 1.5
    assert lens["components"][1]["dx"] == pytest.approx(1.5)  # east is positive
    assert lens["components"][0]["dy"] == pytest.approx(1.0)


def test_single_component_has_unknown_separation(component):
    lens = build_lens("Q0000+000", [component("S", "00 00 00", "+00 00 00", MaxSep="0.000000")], None, {})
    assert lens["separation"] is None


def test_catalogue_merges_duplicates_and_fills_gaps(component):
    rows = [
        component("S", "00 00 00", "+00 00 00"),
        component("S", "00 00 00", "+00 00 00.5", Name="J0000+0000", BibCode="2025arXiv250903858H"),
    ]
    cambridge = [{
        "RA": "0.0", "DEC": "0.0001", "Name": "B0000+000*", "z_qso": "1.59",
        "z_lens": "0.55*", "W1": "15.18999", "W2": "14.45",
    }]
    lenses, report = build_catalogue(
        rows, [], [], [{"keep": "Q0000+000", "drop": "J0000+0000"}], cambridge,
        [{"Name": "FAR", "ra": "90", "dec": "0"}],
        [{"name": "Q0000+000", "note": "Check labels"}],
    )
    assert len(lenses) == 1
    lens = lenses[0]
    assert lens["aliases"] == ["J0000+0000", "B0000+000"]
    assert [r["bibcode"] for r in lens["references"]] == ["2018MNRAS.479.5060L", "2025arXiv250903858H"]
    assert lens["z_source"] == {"value": 1.59, "source": "cambridge", "uncertain": False}
    assert lens["z_lens"] == [{"value": 0.55, "source": "cambridge", "uncertain": True}]
    assert lens["wise"] == [{"component": None, "w1": 15.19, "w2": 14.45, "source": "cambridge"}]
    assert lens["note"] == "Check labels"
    assert report["unmatched"] == ["FAR"]
    assert len(report["filled"]) == 3


def test_gral_value_wins_over_the_local_list(component):
    cambridge = [{"RA": "0.0", "DEC": "0.0", "Name": "X", "z_qso": "2.0", "z_lens": "-", "W1": "", "W2": ""}]
    lenses, report = build_catalogue(
        [component("A", "00 00 00", "+00 00 00", zsource="1.5")], [], [], [], cambridge, [], []
    )
    assert lenses[0]["z_source"]["value"] == 1.5
    assert report["conflicts"] == [["Q0000+000", "z_source", [1.5], "2.0"]]
