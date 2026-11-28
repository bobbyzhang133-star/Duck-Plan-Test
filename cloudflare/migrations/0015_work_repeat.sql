-- Store each repeat schedule on its source task. Repeated work dates are computed by clients.
ALTER TABLE items ADD COLUMN work_repeat TEXT
  CHECK (work_repeat IS NULL OR CASE WHEN json_valid(work_repeat) THEN
    scheduled_start IS NOT NULL AND json_type(work_repeat) = 'object'
  ELSE 0 END);
