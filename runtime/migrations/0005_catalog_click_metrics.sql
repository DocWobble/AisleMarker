-- Anonymous daily totals for generic publication links. No individual or content identifiers.
CREATE TABLE IF NOT EXISTS runtime_catalog_clicks (
 day TEXT PRIMARY KEY,
 count INTEGER NOT NULL DEFAULT 0 CHECK(count>=0)
);
