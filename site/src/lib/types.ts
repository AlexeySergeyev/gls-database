export type LensType = "Double" | "Triple" | "Quad";

export interface Sourced {
  value: number;
  source: string;
  uncertain: boolean;
}

export interface Component {
  label: string;
  kind: "image" | "galaxy" | "system";
  ra: number;
  dec: number;
  dx: number;
  dy: number;
  z: number | null;
  astrometry: string;
  gaia_dr3: string | null;
  g: number | null;
  bp: number | null;
  rp: number | null;
}

export interface Reference {
  role: "discovery" | "redshift" | "delay";
  bibcode?: string;
  url?: string;
}

export interface Lens {
  slug: string;
  name: string;
  aliases: string[];
  ra: number;
  dec: number;
  l: number;
  b: number;
  ra_str: string;
  dec_str: string;
  type: LensType;
  separation: number | null;
  z_source: Sourced | null;
  z_lens: Sourced[];
  wise: { component: string | null; w1: number; w2: number | null; source: string }[];
  discovery: { author: string; year: number }[];
  components: Component[];
  delays: { pair: string; value: number; error: number | null }[];
  references: Reference[];
  note: string | null;
  image: { file: string; survey: string; fov: number } | null;
}

/** One row of the main table. */
export interface Summary {
  slug: string;
  name: string;
  aliases: string[];
  ra: number;
  dec: number;
  l: number;
  b: number;
  ra_str: string;
  dec_str: string;
  type: LensType;
  separation: number | null;
  z_source: number | null;
  z_lens: number[];
  delays: number;
  gaia: boolean;
  discovery: string;
  bibcode: string;
  year: number; // of the discovery
  g: number | null; // Gaia magnitude of the brightest image
}

export interface Paper {
  bibcode: string;
  authors: string[];
  year: number;
  title: string;
  journal: string;
  volume: string;
  page: string;
  bibtex: string;
}
