-- Keep primary settings in the original column for older installed clients.
ALTER TABLE items ADD COLUMN additional_work_alerts TEXT
  CHECK (additional_work_alerts IS NULL OR json_valid(additional_work_alerts));

-- Preserve scheduled occurrences and their delivery receipts while allowing
-- one row per task and alert slot rather than one row per task.
ALTER TABLE task_alarms RENAME TO task_alarms_legacy;
ALTER TABLE alarm_deliveries RENAME TO alarm_deliveries_legacy;
DROP INDEX task_alarms_due;
CREATE TABLE task_alarms (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  fire_at INTEGER NOT NULL,
  time_zone TEXT NOT NULL,
  slot TEXT NOT NULL DEFAULT 'primary',
  wall_time TEXT,
  UNIQUE(user_id, item_id, slot)
);
CREATE INDEX task_alarms_due ON task_alarms(fire_at);
CREATE TABLE alarm_deliveries (
  alarm_id TEXT NOT NULL REFERENCES task_alarms(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL REFERENCES push_devices(endpoint) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  accepted_at INTEGER,
  shown_at INTEGER,
  PRIMARY KEY(alarm_id, endpoint)
);
INSERT INTO task_alarms (id, user_id, item_id, fire_at, time_zone)
  SELECT id, user_id, item_id, fire_at, time_zone FROM task_alarms_legacy;
INSERT INTO alarm_deliveries (alarm_id, endpoint, claimed_at, accepted_at, shown_at)
  SELECT alarm_id, endpoint, claimed_at, accepted_at, shown_at FROM alarm_deliveries_legacy;
DROP TABLE alarm_deliveries_legacy;
DROP TABLE task_alarms_legacy;
