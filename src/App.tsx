import { useMemo, useState } from "react";
import geojsonData from "../data/streets.json";
import "./App.css";
import { AboutModal } from "./components/AboutModal";
import { InfoPanel } from "./components/InfoPanel";
import { LineageDialog } from "./components/LineageDialog";
import { Legend } from "./components/Legend";
import { Map } from "./components/Map";
import { filterFeatures, parseGeoJSON, type LeipzigGeoJSON } from "./lib/data";
import type {
  FilterState,
  HistoricalEra,
  StreetCategory,
  StreetProperties,
} from "./lib/types";

function App() {
  const allData = useMemo(
    () => parseGeoJSON(geojsonData as unknown as LeipzigGeoJSON),
    [],
  );

  const [filters, setFilters] = useState<FilterState>({
    showAllStreets: false,
    categoryFilter: "all",
    eraFilter: "all",
  });

  const [selectedStreet, setSelectedStreet] = useState<StreetProperties | null>(
    null,
  );

  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const filteredData = useMemo(
    () =>
      filterFeatures(
        allData,
        filters.showAllStreets,
        filters.categoryFilter,
        filters.eraFilter,
      ),
    [allData, filters],
  );

  const stats = useMemo(() => {
    const total = allData.features.length;
    const namedAfterPerson = allData.features.filter(
      (f) => f.properties.namedAfterPerson,
    ).length;

    return { total, namedAfterPerson };
  }, [allData]);

  const categoryCounts = useMemo(() => {
    const counts: Record<StreetCategory, number> = {
      kuenstler: 0,
      schriftsteller: 0,
      wissenschaftler: 0,
      politiker: 0,
      musiker: 0,
      adel: 0,
      paedagoge: 0,
      antifaschist: 0,
      andere: 0,
    };

    for (const feature of allData.features) {
      const { namedAfterPerson, category, era } = feature.properties;
      if (!namedAfterPerson || !category) continue;
      if (filters.eraFilter !== "all" && era !== filters.eraFilter) continue;
      counts[category]++;
    }

    return counts;
  }, [allData, filters.eraFilter]);



  const eraCounts = useMemo(() => {
    if (!allData) return {} as Record<HistoricalEra, number>;

    const counts: Record<HistoricalEra, number> = {
      medieval: 0,
      century16: 0,
      century17: 0,
      century18: 0,
      preUnification: 0,
      wilhelmine: 0,
      weimar: 0,
      thirdReich: 0,
      gdr: 0,
      postReunification: 0,
      unknown: 0,
    };

    for (const feature of allData.features) {
      const { namedAfterPerson, era, category } = feature.properties;
      if (!namedAfterPerson || !era) continue;

      if (
        filters.categoryFilter !== "all" &&
        category !== filters.categoryFilter
      )
        continue;

      counts[era]++;
    }

    return counts;
  }, [allData, filters.categoryFilter]);

  // Reset a filter when it no longer matches any street (adjusted during
  // render instead of in an effect, per React's derived-state pattern).
  if (
    filters.categoryFilter !== "all" &&
    (categoryCounts[filters.categoryFilter] ?? 0) === 0
  ) {
    setFilters((f) => ({ ...f, categoryFilter: "all" }));
  }
  if (filters.eraFilter !== "all" && (eraCounts[filters.eraFilter] ?? 0) === 0) {
    setFilters((f) => ({ ...f, eraFilter: "all" }));
  }

  const handleStreetClick = (properties: StreetProperties | null) => {
    setSelectedStreet(properties);
  };

  const handleCloseInfo = () => {
    setSelectedStreet(null);
  };

  return (
    <div className="app">
      <Map
        data={filteredData}
        onStreetClick={handleStreetClick}
        selectedStreetId={selectedStreet?.strIdent ?? null}
      />
      <Legend
        filters={filters}
        onFilterChange={setFilters}
        stats={stats}
        categoryCounts={categoryCounts}
        eraCounts={eraCounts}
        onAboutClick={() => setIsAboutOpen(true)}
      />
      <InfoPanel street={selectedStreet} onClose={handleCloseInfo} />
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        stats={stats}
        lastUpdated={__DATA_LAST_UPDATED__}
      />
      <LineageDialog />
    </div>
  );
}

export default App;
