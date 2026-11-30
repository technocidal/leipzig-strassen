# Leipzigs Straßen

Visualisierung und Analyse von Straßendaten in Leipzig, basierend auf Daten aus dem [OpenData-Portal](https://opendata.leipzig.de) der Stadt Leipzig.

Die Daten in diesem Repo werden wöchentlich per GitHub Action aus dem WFS der Stadt Leipzig (Datensatz [Straßennetz](https://opendata.leipzig.de/dataset/strassennetz-stadt-leipzig)) und dem [Straßennamensverzeichnis mit Erläuterungen](https://opendata.leipzig.de/dataset/strassennamensverzeichnis) aktualisiert, siehe `scripts/fetch-streets.ts`. Damit hier wirklich nur Änderungen an den Straßendaten getrackt werden, werden noch sich öfter ändernde Metadaten (`fme_tstamp` und `id`) entfernt, siehe `scripts/format-streets.ts`.
