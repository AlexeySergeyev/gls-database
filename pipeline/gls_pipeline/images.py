"""Sky cutouts from the CDS hips2fits service."""
from io import BytesIO
from pathlib import Path

import requests
from PIL import Image, ImageStat

URL = "https://alasky.cds.unistra.fr/hips-image-services/hips2fits"
SURVEYS = (
    ("DESI Legacy Surveys DR10", "CDS/P/DESI-Legacy-Surveys/DR10/color"),
    ("Pan-STARRS DR1", "CDS/P/PanSTARRS/DR1/color-i-r-g"),
    ("DSS2", "CDS/P/DSS2/color"),
)
SIZE = 480  # pixels
MIN_FOV = 12.0  # arcsec


def field_of_view(separation: float | None) -> float:
    """Image width in arcsec."""
    return round(max(MIN_FOV, 2.5 * (separation or 0)), 1)


def is_blank(image: Image.Image) -> bool:
    """True if the cutout is a single flat colour, as outside a survey."""
    return max(ImageStat.Stat(image.convert("RGB")).stddev) < 2


def has_all_bands(image: Image.Image) -> bool:
    """False if a colour channel is almost black because the survey lacks a filter."""
    return min(ImageStat.Stat(image.convert("RGB")).mean) >= 8


def fetch_cutout(ra: float, dec: float, fov: float, session: requests.Session) -> tuple[str, Image.Image] | None:
    """Return (survey name, image) from the first survey with data in all filters.

    If no survey has all filters, the first image with any data is used.
    """
    incomplete = None
    for survey, hips in SURVEYS:
        reply = session.get(
            URL,
            params={
                "hips": hips, "ra": ra, "dec": dec, "fov": fov / 3600,
                "width": SIZE, "height": SIZE, "projection": "TAN", "format": "jpg",
            },
            timeout=60,
        )
        reply.raise_for_status()
        image = Image.open(BytesIO(reply.content)).convert("RGB")
        if is_blank(image):
            continue
        if has_all_bands(image):
            return survey, image
        incomplete = incomplete or (survey, image)
    return incomplete


def save_cutout(lens: dict, folder: Path, session: requests.Session) -> dict | None:
    """Download and save one cutout. Return its description."""
    fov = field_of_view(lens["separation"])
    found = fetch_cutout(lens["ra"], lens["dec"], fov, session)
    if found is None:
        return None
    survey, image = found
    folder.mkdir(parents=True, exist_ok=True)
    image.save(folder / f"{lens['slug']}.webp", quality=85)
    return {"file": f"{lens['slug']}.webp", "survey": survey, "fov": fov}
