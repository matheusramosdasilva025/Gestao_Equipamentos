CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 0 AND 2147483647),
  location TEXT NOT NULL CHECK(length(trim(location)) BETWEEN 1 AND 120),
  status TEXT NOT NULL CHECK(status IN ('Operacional','Em reparação','Avariado','Abatido'))
) STRICT;
