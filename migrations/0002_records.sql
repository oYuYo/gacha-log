-- 開催。排出率は 100 万分率の整数（1% = 10,000）
CREATE TABLE gacha_events (
	id TEXT NOT NULL PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
	game_title TEXT NOT NULL,
	gacha_name TEXT NOT NULL,
	start_date TEXT NOT NULL,
	end_date TEXT NOT NULL CHECK (end_date >= start_date),
	ssr_rate_ppm INTEGER NOT NULL CHECK (ssr_rate_ppm BETWEEN 1 AND 1000000),
	pickup_rate_ppm INTEGER CHECK (pickup_rate_ppm BETWEEN 1 AND ssr_rate_ppm),
	memo TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

-- 引いた記録。1 行は、ある日に引いた分のまとめ
CREATE TABLE rolls (
	id TEXT NOT NULL PRIMARY KEY,
	gacha_event_id TEXT NOT NULL REFERENCES gacha_events (id) ON DELETE CASCADE,
	rolled_on TEXT NOT NULL,
	roll_count INTEGER NOT NULL CHECK (roll_count >= 1),
	cost_yen INTEGER NOT NULL CHECK (cost_yen >= 0),
	created_at TEXT NOT NULL
);

-- 出た SSR
CREATE TABLE ssr_results (
	id TEXT NOT NULL PRIMARY KEY,
	roll_id TEXT NOT NULL REFERENCES rolls (id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	quantity INTEGER NOT NULL CHECK (quantity >= 1),
	is_pickup INTEGER NOT NULL CHECK (is_pickup IN (0, 1)),
	source TEXT NOT NULL CHECK (source IN ('normal', 'guaranteed'))
);

CREATE INDEX gacha_events_user_id_idx ON gacha_events (user_id, start_date);
CREATE INDEX rolls_gacha_event_id_idx ON rolls (gacha_event_id, rolled_on);
CREATE INDEX ssr_results_roll_id_idx ON ssr_results (roll_id);
