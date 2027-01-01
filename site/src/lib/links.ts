import { SERVICES } from "../config";

export const adsPaper = (bibcode: string) => `${SERVICES.ads}/abs/${encodeURIComponent(bibcode)}/abstract`;

/** ADS search for all papers on objects within 10 arcsec of a position. */
export function adsObject(ra: number, dec: number): string {
  const sign = dec < 0 ? "-" : "+";
  const query = `object:"${ra.toFixed(5)} ${sign}${Math.abs(dec).toFixed(5)}:0.0028"`;
  return `${SERVICES.ads}/search/q=${encodeURIComponent(query)}&sort=date%20desc`;
}

export const simbad = (ra: number, dec: number) =>
  `${SERVICES.simbad}/sim-coo?Coord=${encodeURIComponent(`${ra} ${dec < 0 ? "" : "+"}${dec}`)}&CooFrame=ICRS&Radius=10&Radius.unit=arcsec`;

export const ned = (ra: number, dec: number) =>
  `${SERVICES.ned}/conesearch?search_type=Near%20Position%20Search&coordinates=${encodeURIComponent(`${ra}d ${dec}d`)}&radius=0.17`;

export const vizier = (ra: number, dec: number) =>
  `${SERVICES.vizier}/VizieR-4?-source=J/A%2BA/707/A345&-c=${encodeURIComponent(`${ra} ${dec < 0 ? "" : "+"}${dec}`)}&-c.rs=10`;
