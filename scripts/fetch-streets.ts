/**
 * Fetches Leipzig's street data from the city's open data portal and merges it
 * into one GeoJSON feature per street:
 *
 * - street geometry from the WFS layer `OpenData:Strassen_Segmente`
 *   (dataset "Straßennetz, Stadt Leipzig")
 * - naming explanations from the "Straßennamensverzeichnis mit Erläuterungen"
 *   (https://opendata.leipzig.de/dataset/strassennamensverzeichnis)
 *
 * Both sources are joined on the street key (`str_nr` in the WFS,
 * `SCHLUESSEL` in the register).
 */

const WFS_URL =
  "https://geodienste.leipzig.de/l3/OpenData/wfs?VERSION=1.3.0&REQUEST=GetFeature&typeName=OpenData:Strassen_Segmente&outputFormat=application/json&SRSNAME=EPSG:4326&count=50000";
const REGISTER_URL =
  "https://www.leipzig.de/fachanwendungen/geoinformation/Strassenbeschreibung/Strassenverzeichnis.xml";

interface RegisterEntry {
  person: string | null;
  erlaeuterung: string | null;
  motiv: string | null;
  benennung: string | null;
}

/** Extracts a CDATA-wrapped field from one <STRASSE> block; null when empty. */
function cdata(block: string, tag: string): string | null {
  const match = block.match(
    new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${tag}>`),
  );
  if (!match) return null;
  const value = match[1].trim();
  return value === "" ? null : value;
}

function parseRegister(xml: string): Map<string, RegisterEntry> {
  const entries = new Map<string, RegisterEntry>();
  const blocks = xml.matchAll(/<STRASSE>[\s\S]*?<\/STRASSE>/g);

  for (const block of blocks) {
    const key = cdata(block[0], "SCHLUESSEL");
    if (!key) continue;
    entries.set(key, {
      person: cdata(block[0], "PBEZUG"),
      erlaeuterung: cdata(block[0], "ERLAEUTERUNG"),
      motiv: cdata(block[0], "MOTIVGRP"),
      benennung: cdata(block[0], "INKRAFTDAT"),
    });
  }

  return entries;
}

interface SegmentFeature {
  geometry: {
    type: string;
    coordinates: number[][][] | number[][];
  };
  properties: {
    str: string;
    str_nr: string;
  };
}

interface StreetFeature {
  type: "Feature";
  geometry: { type: "MultiLineString"; coordinates: number[][][] };
  properties: {
    str_ident: string;
    strasse: string;
    person: string | null;
    erlaeuterung: string | null;
    motiv: string | null;
    benennung: string | null;
  };
}

export function mergeStreets(
  segments: SegmentFeature[],
  register: Map<string, RegisterEntry>,
): { type: "FeatureCollection"; features: StreetFeature[] } {
  const byStreet = new Map<string, SegmentFeature[]>();

  for (const segment of segments) {
    const key = segment.properties.str_nr;
    const list = byStreet.get(key) ?? [];
    list.push(segment);
    byStreet.set(key, list);
  }

  const features: StreetFeature[] = [];

  for (const [key, list] of byStreet) {
    const coordinates: number[][][] = [];
    for (const segment of list) {
      if (segment.geometry.type === "MultiLineString") {
        coordinates.push(
          ...(segment.geometry.coordinates as number[][][]),
        );
      } else {
        coordinates.push(segment.geometry.coordinates as number[][]);
      }
    }

    const entry = register.get(key);

    features.push({
      type: "Feature",
      geometry: { type: "MultiLineString", coordinates },
      properties: {
        str_ident: key,
        strasse: list[0].properties.str,
        person: entry?.person ?? null,
        erlaeuterung: entry?.erlaeuterung ?? null,
        motiv: entry?.motiv ?? null,
        benennung: entry?.benennung ?? null,
      },
    });
  }

  features.sort((a, b) => (a.properties.str_ident < b.properties.str_ident ? -1 : 1));

  return { type: "FeatureCollection", features };
}

async function fetchTextWithRetry(url: string, attempts = 3): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Request to ${url} failed: ${response.status}`);
      }
      return await response.text();
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts) {
      await Bun.sleep(attempt * 1000);
    }
  }
  throw lastError;
}

if (import.meta.main) {
  const path = process.argv[2] ?? "data/streets.json";

  const [segmentsJson, registerXml] = await Promise.all([
    fetchTextWithRetry(WFS_URL),
    fetchTextWithRetry(REGISTER_URL),
  ]);

  const segments = JSON.parse(segmentsJson) as { features: SegmentFeature[] };
  const register = parseRegister(registerXml);

  const collection = mergeStreets(segments.features, register);

  await Bun.write(path, `${JSON.stringify(collection)}\n`);
  console.log(`Wrote ${collection.features.length} streets to ${path}`);
}
