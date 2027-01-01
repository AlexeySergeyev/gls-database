"""Coordinate helpers."""
import math

from astropy import units as u
from astropy.coordinates import SkyCoord


def parse_sexagesimal(ra: str, dec: str) -> tuple[float, float]:
    """Convert 'hh mm ss.s' and '±dd mm ss.s' to degrees."""
    h, m, s = (float(x) for x in ra.split())
    d, dm, ds = dec.split()
    sign = -1.0 if d.startswith("-") else 1.0
    return 15 * (h + m / 60 + s / 3600), sign * (abs(float(d)) + float(dm) / 60 + float(ds) / 3600)


def offsets(ra: float, dec: float, ra0: float, dec0: float) -> tuple[float, float]:
    """Offsets in arcsec from (ra0, dec0): east and north are positive."""
    dra = (ra - ra0 + 180) % 360 - 180
    return dra * math.cos(math.radians(dec0)) * 3600, (dec - dec0) * 3600


def separation(ra1: float, dec1: float, ra2: float, dec2: float) -> float:
    """Small-angle separation in arcsec."""
    return math.hypot(*offsets(ra1, dec1, ra2, dec2))


def describe(ra: float, dec: float) -> dict[str, float | str]:
    """Galactic coordinates and sexagesimal strings for a position."""
    c = SkyCoord(ra * u.deg, dec * u.deg, frame="icrs")
    return {
        "l": round(c.galactic.l.deg, 5),
        "b": round(c.galactic.b.deg, 5),
        "ra_str": c.ra.to_string(u.hour, sep=":", precision=2, pad=True),
        "dec_str": c.dec.to_string(u.deg, sep=":", precision=1, pad=True, alwayssign=True),
    }
