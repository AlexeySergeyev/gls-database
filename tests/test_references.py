import pytest

from gls_pipeline.references import clean_title, match_records, parse_references, read_token, split_bibtex


def test_parse_references_handles_bibcodes_and_urls():
    text = "2012A&A...538A..99S / https://doi.org/10.5281/zenodo.12728524"
    assert parse_references(text) == [
        {"bibcode": "2012A&A...538A..99S"},
        {"url": "https://doi.org/10.5281/zenodo.12728524"},
    ]
    assert parse_references("") == []


def test_parse_references_rejects_unknown_text():
    with pytest.raises(ValueError, match="Unrecognised"):
        parse_references("Lemon2018")


def test_match_records_follows_preprint_to_published_bibcode():
    doc = {
        "bibcode": "2025A&A...700A...1S", "identifier": ["2025arXiv250516158S"],
        "author": ["Shu, Y."], "year": "2025", "title": ["T"], "pub": "A&A", "volume": "700", "page": ["A1"],
    }
    found = match_records(["2025arXiv250516158S", "1999ApJ...000....0X"], [doc])
    assert list(found) == ["2025arXiv250516158S"]
    assert found["2025arXiv250516158S"]["bibcode"] == "2025A&A...700A...1S"


def test_clean_title_removes_markup():
    assert clean_title("H<SUB>0</SUB> at z &gt;2  for <ASTROBJ>HE 0512</ASTROBJ>") == "H0 at z >2 for HE 0512"


def test_split_bibtex():
    text = "@ARTICLE{1979Natur.279..381W,\n  year = 1979\n}\n\n@ARTICLE{2012A&A...538A..99S,\n  year = 2012\n}\n"
    entries = split_bibtex(text)
    assert list(entries) == ["1979Natur.279..381W", "2012A&A...538A..99S"]
    assert entries["1979Natur.279..381W"].endswith("}")


def test_read_token(tmp_path):
    env = tmp_path / ".env"
    with pytest.raises(SystemExit):
        read_token(env)
    env.write_text("ADS_DEV_KEY=abc\n")
    assert read_token(env) == "abc"
