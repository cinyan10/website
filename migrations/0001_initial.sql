CREATE TABLE IF NOT EXISTS pieces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  composer TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK (tier BETWEEN 1 AND 8),
  slug TEXT NOT NULL UNIQUE,
  notes TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS plays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  bilibili_url TEXT NOT NULL,
  raw_title TEXT NOT NULL,
  parsed_tier INTEGER,
  parsed_piece_title TEXT,
  parsed_composer TEXT,
  published_at TEXT,
  finished_at TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_pieces_tier ON pieces(tier);
CREATE INDEX IF NOT EXISTS idx_plays_finished_at ON plays(finished_at DESC);
CREATE INDEX IF NOT EXISTS idx_plays_piece_id ON plays(piece_id);

INSERT INTO pieces (title, composer, tier, slug, notes, is_active) VALUES
  ('Minuet in G major', 'Petzold/Bach', 1, 'minuet-in-g-major-petzold-bach', NULL, 1),
  ('Prelude in C Major', 'Bach', 1, 'prelude-in-c-major-bach', NULL, 1),
  ('Gymnopédie No. 1', 'Satie', 2, 'gymnopedie-no-1-satie', NULL, 1),
  ('Wet Hands', 'C418', 2, 'wet-hands-c418', NULL, 1),
  ('Theme of Mitsuha', 'Radwimps/Piano Arr.', 2, 'theme-of-mitsuha-radwimps-piano-arr', NULL, 1),
  ('Fur Elise', 'Beethoven', 3, 'fur-elise-beethoven', NULL, 1),
  ('Prelude in E Minor', 'Chopin', 3, 'prelude-in-e-minor-chopin', NULL, 1),
  ('Waltz in A Minor', 'Chopin', 3, 'waltz-in-a-minor-chopin', NULL, 1),
  ('Moonlight Sonata 1st Movement', 'Beethoven', 3, 'moonlight-sonata-1st-movement-beethoven', NULL, 1),
  ('Comptine d''un autre été', 'Tiersen', 3, 'comptine-dun-autre-ete-tiersen', NULL, 1),
  ('想い出は遠くの日々', 'Distant Memories - 5cm Per Second', 3, 'distant-memories-5cm-per-second', NULL, 1),
  ('Mozart Piano Sonata No. 16 in C Major (1st Mvt)', 'Mozart', 4, 'mozart-piano-sonata-no-16-in-c-major-1st-mvt-mozart', NULL, 1),
  ('Nuvole Bianche', 'Einaudi', 4, 'nuvole-bianche-einaudi', NULL, 1),
  ('Nocturne in E-flat Major', 'Chopin', 4, 'nocturne-in-e-flat-major-chopin', NULL, 1),
  ('Summer', 'Joe Hisaishi', 4, 'summer-joe-hisaishi', NULL, 1),
  ('One More Time, One More Chance', 'Piano Arr.', 4, 'one-more-time-one-more-chance-piano-arr', NULL, 1),
  ('The Girl with the Flaxen Hair', 'Debussy', 4, 'the-girl-with-the-flaxen-hair-debussy', NULL, 1),
  ('Nocturne in C-sharp Minor', 'Chopin', 5, 'nocturne-in-c-sharp-minor-chopin', NULL, 1),
  ('Waltz in C Sharp Minor (Op. 64 No. 2)', 'Chopin', 5, 'waltz-in-c-sharp-minor-op-64-no-2-chopin', NULL, 1),
  ('Raindrop Prelude', 'Chopin', 5, 'raindrop-prelude-chopin', NULL, 1),
  ('Clair de Lune', 'Debussy', 5, 'clair-de-lune-debussy', NULL, 1),
  ('Flower Dance', 'DJ Okawari', 6, 'flower-dance-dj-okawari', NULL, 1),
  ('Magic Waltz', 'Amedeo Tommasi', 6, 'magic-waltz-amedeo-tommasi', NULL, 1),
  ('Liebestraum No. 3', 'Liszt', 6, 'liebestraum-no-3-liszt', NULL, 1),
  ('Grande Valse Brillante in E-flat Major', 'Chopin', 6, 'grande-valse-brillante-in-e-flat-major-chopin', NULL, 1),
  ('Waltz of the Flowers', 'Tchaikovsky/Taneyev or Rachmaninoff Arr.', 7, 'waltz-of-the-flowers-tchaikovsky-taneyev-or-rachmaninoff-arr', NULL, 1),
  ('Schubert - Serenade', 'Liszt Transcription', 7, 'schubert-serenade-liszt-transcription', NULL, 1),
  ('Moonlight Sonata 3rd Movement', 'Beethoven', 7, 'moonlight-sonata-3rd-movement-beethoven', NULL, 1),
  ('Ballade No. 1 in G Minor', 'Chopin', 7, 'ballade-no-1-in-g-minor-chopin', NULL, 1),
  ('Merry-Go-Round of Life', 'Animenz', 7, 'merry-go-round-of-life-animenz', NULL, 1),
  ('Un Sospiro', 'Liszt', 7, 'un-sospiro-liszt', NULL, 1),
  ('Liebesleid', 'Kreisler/Rachmaninoff', 7, 'liebesleid-kreisler-rachmaninoff', NULL, 1),
  ('La Campanella', 'Liszt', 8, 'la-campanella-liszt', NULL, 1),
  ('Unravel', 'Animenz', 8, 'unravel-animenz', NULL, 1),
  ('Rush E', 'Sheet Music Boss version', 8, 'rush-e-sheet-music-boss-version', NULL, 1);
