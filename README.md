# GLS Database

![Artistic impression of a quadruple gravitationally lensed quasar forming an Einstein ring around a foreground elliptical galaxy](assets/gls-banner.jpg)

*Artist's impression of a quadruple gravitationally lensed quasar and Einstein ring around a foreground elliptical galaxy.*

A curated, provenance-tracked catalogue and web archive of spectroscopically confirmed **gravitationally lensed quasars** (GLQs): https://gls-database.alexey-v-sergeyev.workers.dev/

Strongly lensed quasars serve as direct probes of the Hubble constant ($H_0$) through time-delay cosmography, the total and dark-matter mass profiles of lensing galaxies, quasar accretion-disk structure via gravitational microlensing, and the high-redshift quasar population.

**Version:** `1.0` · **Data epoch:** `2027-01-01`

## Sample Summary

| Property | Count / Range |
|---|---|
| Confirmed systems | 363 (276 doubles, 7 triples, 80 quads) |
| Catalogued components | 1,089 (quasar images and lensing galaxies) |
| Source redshift ($z_s$) | 350 systems, $0.648 \le z_s \le 7.045$ |
| Lens redshift ($z_l$) | 213 systems (228 measurements), $0.0394 \le z_l \le 1.885$ |
| Maximum image separation ($\Delta\theta$) | 347 systems, $0.182'' \le \Delta\theta \le 59.903''$ |
| *Gaia* DR3 coverage | 315 systems (653 components) |
| Component astrometry source | *Gaia* DR3 (652), publications (347), HST (56), *Gaia* FPR (34) |
| Mid-infrared photometry | 318 systems with AllWISE $W1$ and $W2$ magnitudes |
| Time delays ($\Delta t$) | 195 measurements across 73 systems, $0.2\text{ d} \le \|\Delta t\| \le 2458.5\text{ d}$ |
| Literature | 218 unique NASA ADS references (discovery, redshift, and time-delay papers) |
| Optical cutouts | 363 systems: DESI Legacy Surveys DR10 (312), Pan-STARRS DR1 (48), DSS2 (3) |

**Symbols:** $z_s$ is the redshift of the background quasar; $z_l$ is the redshift of the foreground lensing galaxy; $\Delta\theta$ is the largest angular separation between catalogued components (in arcseconds); $W1$ and $W2$ are AllWISE mid-infrared magnitudes; and $\Delta t$ is the arrival-time delay between a pair of lensed images (in days).

## Data Products

Three machine-readable CSV tables are available on the archive's *Data & About* page and under `site/public/data/`:

- **`gls_systems.csv`** — one row per lensed system: J2000 right ascension and declination ($\alpha$, $\delta$, in degrees), multiplicity (`Double`, `Triple`, `Quad`), $\Delta\theta$, $z_s$, $z_l$, AllWISE $W1$ and $W2$ magnitudes, per-field provenance tags (`*_origin`), and discovery ADS bibcodes.
- **`gls_components.csv`** — one row per quasar image or lensing galaxy: component label, J2000 coordinates ($\alpha$, $\delta$, in degrees), astrometric origin (`Gaia_DR3`, `Gaia_FPR`, `HST`, or `Publication`), *Gaia* DR3 source identifier, and *Gaia* mean broadband magnitudes ($G$, $G_{\mathrm{BP}}$, $G_{\mathrm{RP}}$).
- **`gls_time_delays.csv`** — one row per measured image pair: image pair, time delay $\Delta t$ and uncertainty $\sigma_{\Delta t}$ (in days; signs are copied from GraL X, which does not define which image leads), and reference bibcode.

Each provenance tag identifies the exact source of a value: `gral-x`, `cambridge`, or `correction:<bibcode>`.

## Data Sources and Curation

- **Primary catalogue:** **GraL X** (Ducourant et al. 2026, A&A, 707, A345), tables A1 (components, astrometry, redshifts) and B1 (time delays), retrieved from VizieR on `2027-01-01`.
- **Supplementary data:** missing redshifts (3 values of $z_s$, 10 values of $z_l$) and AllWISE photometry (40 systems) are filled from the [Cambridge list of lensed quasars](https://research.ast.cam.ac.uk/lensedquasars) (`data/raw/local/known_gls.csv`) and explicitly flagged by origin. Additional cross-identifications (aliases) come from `data/raw/local/known_gls.csv` and `data/raw/local/my_gls.csv`.
- **Curation principles:**
  - **Literature-verified corrections** (`data/corrections.csv`): GraL X values are altered only when a published paper documents an error — specifically *SDSSJ1334+3315* ($z_s = 2.426$, $z_l = 0.557$; Rusu et al. 2011, `2011ApJ...738...30R`) and *Q0957+561* (swapped labels of images `A` and `B`; Walsh et al. 1979, `1979Natur.279..381W`).
  - **Deduplication** (`data/merges.csv`): `J122018+011253` and `J1220+0112` (separated by $0.71''$ with identical redshifts) are merged into a single system, giving 363 unique lenses from 364 GraL X entries.
  - **Physical lens-redshift criterion:** companion or background galaxies with $z \ge z_s$ (where $z$ is the galaxy redshift) are kept in the component table but excluded from $z_l$.
  - **Astrometric caveats** (`data/notes.csv`): 9 systems where published and *Gaia* component positions disagree carry notes flagging potential label swaps.

## Web Archive

- **Catalogue Explorer (`/`):** interactive Galactic sky map (Hammer projection, over the *Gaia* EDR3 flux map), $z_l$–$z_s$ diagram, and $\Delta\theta$–$z_s$ diagram with region selection; cone search by J2000 coordinates or name; filtering by multiplicity, redshift, separation, discovery year, *Gaia* $G$ magnitude of the brightest image, *Gaia* DR3 match, and time-delay availability; CSV export of any selected subsample.
- **Time Delays (`/delays/`):** all published delays without sign, $|\Delta t|$, against relative error $\sigma_{\Delta t}/|\Delta t|$ or the separation of the two images, with region selection; filtering by multiplicity, 5% precision, and known $z_l$; CSV export of the selection.
- **Statistics (`/statistics/`):** linked histograms of discovery year, $z_s$, $z_l$, $\Delta\theta$, and $G$, the number of known lenses by year, the completeness of the data, and the largest discovery papers; a range selected on one chart updates all others and can be opened on the map.
- **References (`/references/`):** chart of all discovery, redshift, and time-delay papers by year; search by author, title, or lens; filtering by kind of data and year; the lenses of each paper; BibTeX export of the selection.
- **System Pages (`/lens/<slug>/`):** optical survey cutouts with component overlays, relative astrometric maps (North up, East left), interactive Aladin Lite sky views, component photometry, time delays, ADS bibliography with BibTeX export, and direct links to SIMBAD, NED, and VizieR.

## Reproducibility

Immutable input catalogues are stored in `data/raw/`, curated edits in `data/corrections.csv`, `data/merges.csv`, and `data/notes.csv`, and compiled data products in `data/build/` and `site/public/`.

```bash
source .venv/bin/activate
python -m gls_pipeline build
```

Optional commands refresh the ADS bibliography (`python -m gls_pipeline references`, requiring `ADS_DEV_KEY` in `.env`) and CDS `hips2fits` cutouts (`python -m gls_pipeline images`), and download the background of the sky map (`python -m gls_pipeline sky`). Run `npm run build` inside `site/` to regenerate the static archive.

## How to Cite

Please cite Ducourant et al. (2026), A&A, 707, A345 (`2026A&A...707A.345D`), the VizieR catalogue (`doi:10.26093/cds/vizier/bc-p3/ldef`), and the original discovery, redshift, and time-delay papers listed on each system page.

## Licence and Acknowledgements

The GraL X catalogue and DESI Legacy Surveys images are published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The background of the sky map is the *Gaia* EDR3 colour flux map (ESA/Gaia/DPAC), made by CDS (CNRS/Unistra) and published under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

This archive acknowledges CDS, Strasbourg (VizieR, Aladin Lite, and `hips2fits`), the NASA Astrophysics Data System (ADS), the ESA *Gaia* mission, the DESI Legacy Imaging Surveys / D. Lang (Perimeter Institute), the Pan-STARRS1 Surveys, and DSS2.
