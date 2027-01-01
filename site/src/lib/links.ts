import { SERVICES } from "../config";

export const adsPaper = (bibcode: string) => `${SERVICES.ads}/abs/${encodeURIComponent(bibcode)}/abstract`;

/** ADS full-text search for any of the names, also written as "HE 0435-1223". */
export function adsMentions(names: string[]): string {
  const spaced = names.map((name) => name.replace(/^((?!J\d)[A-Za-z]+?)(J?\d.*)$/, "$1 $2"));
  const query = `full:(${[...new Set([...names, ...spaced])].map((name) => `"${name}"`).join(" OR ")})`;
  return `${SERVICES.ads}/search/q=${encodeURIComponent(query)}&sort=date%20desc`;
}

export const simbad = (ra: number, dec: number) =>
  `${SERVICES.simbad}/sim-coo?Coord=${encodeURIComponent(`${ra} ${dec < 0 ? "" : "+"}${dec}`)}&CooFrame=ICRS&Radius=10&Radius.unit=arcsec`;

export const ned = (ra: number, dec: number) =>
  `${SERVICES.ned}/conesearch?search_type=Near%20Position%20Search&in_csys=Equatorial&in_equinox=J2000&ra=${ra}d&dec=${dec}d&radius=0.17&Z_CONSTRAINT=Unconstrained`;

export const vizier = (ra: number, dec: number) =>
  `${SERVICES.vizier}/VizieR-4?-source=J/A%2BA/707/A345&-c=${encodeURIComponent(`${ra} ${dec < 0 ? "" : "+"}${dec}`)}&-c.rs=10`;
