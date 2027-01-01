"""All-sky background of the map, from the Gaia EDR3 flux map at CDS."""
from io import BytesIO
from pathlib import Path

import numpy as np
import requests
from PIL import Image

from .images import URL

HIPS = "CDS/P/DM/flux-color-Rp-G-Bp/I/350/gaiaedr3"
GALACTIC_CENTRE = (266.40499, -28.93617)  # ICRS, degrees
SIZE = (1600, 800)  # the ellipse touches all four edges
# Theme: (brightness that becomes black, contrast). The empty sky of the source has a brightness of 0.36.
TONES = {"sky-day": (0.2, 1.2), "sky-night": (0.36, 1.5)}


def fetch_sky() -> Image.Image:
    """Whole sky in galactic coordinates. The FITS projection AIT is the Hammer projection."""
    reply = requests.get(
        URL,
        params={
            "hips": HIPS, "ra": GALACTIC_CENTRE[0], "dec": GALACTIC_CENTRE[1], "fov": 360, "coordsys": "galactic",
            "projection": "AIT", "width": 2000, "height": 1000, "format": "png",
        },
        timeout=60,
    )
    reply.raise_for_status()
    return Image.open(BytesIO(reply.content)).convert("RGBA")


def darken(image: Image.Image, black: float, contrast: float) -> Image.Image:
    """Darken the grey empty sky. The transparent corners are kept."""
    pixels = np.asarray(image, dtype=float) / 255
    colour = np.clip((pixels[..., :3] - black) / (1 - black), 0, 1) ** contrast
    return Image.fromarray((255 * np.dstack([colour, pixels[..., 3]])).round().astype("uint8"))


def save_sky(folder: Path) -> None:
    sky = fetch_sky()
    for name, tone in TONES.items():
        darken(sky, *tone).resize(SIZE, Image.Resampling.LANCZOS).save(folder / f"{name}.webp", quality=60)
