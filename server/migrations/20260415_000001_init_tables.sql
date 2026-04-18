-- +umzug up

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  "displayName" TEXT NULL,
  "lastSeenAt" TIMESTAMPTZ NULL,
  "createdAt" TIMESTAMPTZ NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY,
  "roomId" TEXT NOT NULL,
  "endedAt" TIMESTAMPTZ NOT NULL,
  "winnerPlayerId" TEXT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS match_players (
  "matchId" UUID NOT NULL,
  "playerId" TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("matchId", "playerId"),
  CONSTRAINT fk_match_players_match FOREIGN KEY ("matchId") REFERENCES matches(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_match_players_player FOREIGN KEY ("playerId") REFERENCES players(id) ON DELETE CASCADE ON UPDATE CASCADE
);

-- +umzug down

DROP TABLE IF EXISTS match_players;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS players;
