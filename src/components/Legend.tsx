import { useMemo, useState } from "react";
import type {
  FilterState,
  HistoricalEra,
  StreetCategory,
} from "../lib/types";
import {
  CATEGORY_LABELS,
  ERA_COLORS,
  ERA_LABELS,
  ERA_ORDER,
} from "../lib/types";

interface LegendProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  stats: {
    total: number;
    namedAfterPerson: number;
  };
  categoryCounts: Record<StreetCategory, number>;
  eraCounts: Record<HistoricalEra, number>;
  onAboutClick: () => void;
}

const getInitialExpandedState = () => {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(min-width: 768px)").matches;
};

export function Legend({
  filters,
  onFilterChange,
  stats,
  categoryCounts,
  eraCounts,
  onAboutClick,
}: LegendProps) {
  const [isExpanded, setIsExpanded] = useState(getInitialExpandedState);

  const sortedCategories = useMemo(() => {
    return Object.entries(CATEGORY_LABELS)
      .map(([key, label]) => ({
        key: key as StreetCategory,
        label,
        count: categoryCounts[key as StreetCategory] || 0,
      }))
      .sort((a, b) => {
        if (a.key === "andere" && b.key !== "andere") return 1;
        if (b.key === "andere" && a.key !== "andere") return -1;
        if (a.count === 0 && b.count > 0) return 1;
        if (b.count === 0 && a.count > 0) return -1;
        return b.count - a.count;
      });
  }, [categoryCounts]);

  const sortedEras = useMemo(() => {
    return ERA_ORDER.filter((key) => key !== "unknown" || eraCounts.unknown > 0)
      .filter((key) => eraCounts[key] > 0)
      .map((key) => ({
        key,
        label: ERA_LABELS[key],
        count: eraCounts[key] || 0,
        color: ERA_COLORS[key],
      }));
  }, [eraCounts]);

  const handleCategoryChange = (category: StreetCategory | "all") => {
    onFilterChange({ ...filters, categoryFilter: category });
  };

  const handleEraChange = (era: HistoricalEra | "all") => {
    onFilterChange({ ...filters, eraFilter: era });
  };

  const handleShowAllChange = (show: boolean) => {
    onFilterChange({ ...filters, showAllStreets: show });
  };

  return (
    <div className={`legend ${isExpanded ? "expanded" : "collapsed"}`}>
      <div className="legend-header">
        <button
          className="legend-toggle"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-label={isExpanded ? "Legende einklappen" : "Legende ausklappen"}
        >
          <span className="legend-title">Legende</span>
          <span className="legend-icon">{isExpanded ? "−" : "+"}</span>
        </button>
        <a
          className="legend-github-link"
          href="https://github.com/technocidal/leipzig-strassen"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Quelltext auf GitHub"
          title="Quelltext auf GitHub"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
          </svg>
        </a>
      </div>

      {isExpanded && (
        <div className="legend-content">
          <section className="legend-section">
            <h3>Epoche</h3>
            <div className="legend-options">
              <label className="legend-option">
                <input
                  type="radio"
                  name="era"
                  checked={filters.eraFilter === "all"}
                  onChange={() => handleEraChange("all")}
                />
                <span>Alle</span>
              </label>
              {sortedEras.map(({ key, label, count, color }) => (
                <label key={key} className="legend-option">
                  <input
                    type="radio"
                    name="era"
                    checked={filters.eraFilter === key}
                    onChange={() => handleEraChange(key)}
                  />
                  <span
                    className="color-indicator"
                    style={{ backgroundColor: color }}
                  />
                  <span>
                    {label} <span className="count">({count})</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="legend-section">
            <h3>Kategorie</h3>
            <div className="legend-options">
              <label className="legend-option">
                <input
                  type="radio"
                  name="category"
                  checked={filters.categoryFilter === "all"}
                  onChange={() => handleCategoryChange("all")}
                />
                <span>Alle</span>
              </label>
              {sortedCategories.map(({ key, label, count }) => (
                <label
                  key={key}
                  className={`legend-option${count === 0 ? " disabled" : ""}`}
                >
                  <input
                    type="radio"
                    name="category"
                    checked={filters.categoryFilter === key}
                    onChange={() => handleCategoryChange(key)}
                    disabled={count === 0}
                  />
                  <span>
                    {label} <span className="count">({count})</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="legend-section">
            <label className="legend-option">
              <input
                type="checkbox"
                checked={filters.showAllStreets}
                onChange={(e) => handleShowAllChange(e.target.checked)}
              />
              <span>Alle Straßen anzeigen ({stats.total})</span>
            </label>
            <p className="legend-stat">
              {stats.namedAfterPerson} Straßen sind nach Personen benannt
            </p>
            <button className="about-button" onClick={onAboutClick}>
              Über das Projekt
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
