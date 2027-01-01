import pytest

COLUMNS = (
    "Name Comp RAJ2000 DEJ2000 Type MaxSep rpos Author Date BibCode BibCode2 RAcdeg DEcdeg "
    "zsource zdef r_zsource GaiaDR3 Gmag BPmag RPmag AllWISE W1mag W2mag"
).split()


@pytest.fixture
def component():
    """Factory for GraL X rows with the columns used by the pipeline."""

    def make(comp, ra, dec, **values):
        row = dict.fromkeys(COLUMNS, "")
        row |= {
            "Name": "Q0000+000", "Comp": comp, "RAJ2000": ra, "DEJ2000": dec,
            "Type": "Double", "MaxSep": "2.0", "rpos": "Gaia_DR3",
            "Author": "Lemon", "Date": "2018", "BibCode": "2018MNRAS.479.5060L",
            "RAcdeg": "0.0", "DEcdeg": "0.0",
        }
        return row | values

    return make
