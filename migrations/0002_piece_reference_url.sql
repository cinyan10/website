ALTER TABLE pieces ADD COLUMN reference_url TEXT;

UPDATE pieces
SET
  title = 'Minuet in G major',
  slug = 'minuet-in-g-major-petzold-bach',
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 1;

