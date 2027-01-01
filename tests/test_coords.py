import pytest

from gls_pipeline.coords import describe, offsets, parse_sexagesimal, separation


def test_parse_sexagesimal_keeps_the_sign_of_minus_zero():
    ra, dec = parse_sexagesimal("12 00 00.0", "-00 30 00.0")
    assert ra == pytest.approx(180)
    assert dec == pytest.approx(-0.5)


def test_offsets_apply_cos_dec_and_cross_zero_ra():
    dx, dy = offsets(0.001, 60.0, 359.999, 60.0)
    assert dx == pytest.approx(3.6)  # 0.002 deg * cos(60 deg)
    assert dy == 0


def test_separation():
    assert separation(10, 0, 10, 1 / 3600) == pytest.approx(1)


def test_describe_galactic_centre():
    info = describe(266.40499, -28.93617)
    assert info["l"] % 360 == pytest.approx(0, abs=0.01) or info["l"] == pytest.approx(360, abs=0.01)
    assert info["b"] == pytest.approx(0, abs=0.01)
    assert info["ra_str"] == "17:45:37.20"
    assert info["dec_str"] == "-28:56:10.2"
