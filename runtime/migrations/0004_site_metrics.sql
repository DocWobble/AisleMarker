-- Anonymous daily totals only; no visitor, location, URL or product identifiers.
CREATE TABLE IF NOT EXISTS runtime_site_metrics (
 day TEXT NOT NULL,
 event TEXT NOT NULL CHECK(event IN ('amazon_click','list_view')),
 count INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(day,event)
);
