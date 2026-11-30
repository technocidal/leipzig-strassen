import type { FeatureCollection, LineString, MultiLineString } from "geojson";
import type {
  HistoricalEra,
  StreetCategory,
  StreetFeature,
  StreetProperties,
} from "./types";

/**
 * Properties as they arrive in data/streets.json, merged from Leipzig's WFS
 * street segments and the Straßennamensverzeichnis (see scripts/fetch-streets.ts).
 */
export interface LeipzigStreetProperties {
  str_ident: string;
  strasse: string;
  person: string | null;
  erlaeuterung: string | null;
  motiv: string | null;
  benennung: string | null;
}

/**
 * Maps the register's MOTIVGRP codes to street categories. Codes starting with
 * "1." mark streets named after a person; the remaining digits refine the
 * person's field. Longest prefixes are matched first.
 */
const MOTIF_CATEGORIES: [string, StreetCategory][] = [
  ["1.1.03.01", "kuenstler"],
  ["1.1.03.02", "schriftsteller"],
  ["1.1.03.03", "musiker"],
  ["1.1.03", "schriftsteller"],
  ["1.1.01", "politiker"],
  ["1.1.07", "politiker"],
  ["1.1.02", "wissenschaftler"],
  ["1.1.06", "wissenschaftler"],
  ["1.1.08", "antifaschist"],
  ["1.1.05", "adel"],
  ["1.2.02", "wissenschaftler"],
  ["1.2.03", "schriftsteller"],
  ["1.2.04", "wissenschaftler"],
  ["1.2.08", "schriftsteller"],
  ["1.2.09", "adel"],
];

function categorizeMotif(motiv: string | null): StreetCategory | null {
  if (!motiv) return null;
  for (const [prefix, category] of MOTIF_CATEGORIES) {
    if (motiv.startsWith(prefix)) return category;
  }
  return "andere";
}

/** First four-digit year in the text following a marker like "geb." or "gest.". */
function parseYearAfterMarker(text: string | null, marker: string): string | null {
  if (!text) return null;
  const index = text.indexOf(marker);
  if (index === -1) return null;
  const match = text.slice(index + marker.length).match(/\d{4}/);
  return match ? match[0] : null;
}

export function classifyEra(deathYear: string | null): HistoricalEra {
  if (!deathYear) return "unknown";
  const year = parseInt(deathYear, 10);
  if (isNaN(year)) return "unknown";

  if (year < 1500) return "medieval";
  if (year < 1600) return "century16";
  if (year < 1700) return "century17";
  if (year < 1800) return "century18";
  if (year < 1871) return "preUnification";
  if (year < 1919) return "wilhelmine";
  if (year < 1933) return "weimar";
  if (year < 1946) return "thirdReich";
  if (year < 1990) return "gdr";
  return "postReunification";
}

interface LeipzigGeometry {
  type: string;
  coordinates: number[][] | number[][][];
}

interface LeipzigFeature {
  type: string;
  geometry: LeipzigGeometry;
  properties: LeipzigStreetProperties;
}

export interface LeipzigGeoJSON {
  type: string;
  features: LeipzigFeature[];
}

export function parseGeoJSON(
  geojson: LeipzigGeoJSON,
): FeatureCollection<LineString | MultiLineString, StreetProperties> {
  const features: StreetFeature[] = geojson.features.map((feature) => {
    const raw = feature.properties;
    // The register marks streets named after a person with a MOTIVGRP code
    // starting with "1."; PBEZUG lists the person(s) by name.
    const namedAfterPerson = raw.motiv?.startsWith("1.") ?? false;
    const person = raw.person?.trim() ? raw.person : null;
    const birthYear = parseYearAfterMarker(raw.erlaeuterung, "geb.");
    const deathYear = parseYearAfterMarker(raw.erlaeuterung, "gest.");

    // Explicitly recreate geometry to ensure proper structure
    const geometry: LineString | MultiLineString =
      feature.geometry.type === "MultiLineString"
        ? {
            type: "MultiLineString" as const,
            coordinates: feature.geometry.coordinates as number[][][],
          }
        : {
            type: "LineString" as const,
            coordinates: feature.geometry.coordinates as number[][],
          };

    return {
      type: "Feature" as const,
      geometry,
      properties: {
        strIdent: raw.str_ident,
        name: raw.strasse,
        namedAfterPerson,
        person,
        description: raw.erlaeuterung || null,
        birthYear,
        deathYear,
        namingDate: raw.benennung || null,
        category: namedAfterPerson ? categorizeMotif(raw.motiv) : null,
        era: namedAfterPerson ? classifyEra(deathYear) : null,
      },
    };
  });

  return { type: "FeatureCollection", features };
}

export function filterFeatures(
  data: FeatureCollection<LineString | MultiLineString, StreetProperties>,
  showAllStreets: boolean,
  categoryFilter: StreetCategory | "all",
  eraFilter: HistoricalEra | "all",
): FeatureCollection<LineString | MultiLineString, StreetProperties> {
  const filtered = data.features.filter((feature) => {
    const { namedAfterPerson, category, era } = feature.properties;

    if (!showAllStreets && !namedAfterPerson) return false;

    if (namedAfterPerson) {
      if (categoryFilter !== "all" && category !== categoryFilter) return false;
      if (eraFilter !== "all" && era !== eraFilter) return false;
    }

    return true;
  });

  return {
    type: "FeatureCollection",
    features: filtered,
  };
}
