ALTER TABLE items ADD COLUMN work_all_day INTEGER NOT NULL DEFAULT 0
  CHECK (work_all_day IN (0, 1));
