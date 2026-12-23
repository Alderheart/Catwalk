-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_patrols" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "player_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "started_at" DATETIME NOT NULL,
    "ends_at" DATETIME NOT NULL,
    "boost_count" INTEGER NOT NULL DEFAULT 0,
    "last_boost_at" DATETIME,
    "hand_prey" TEXT,
    "caught_prey" TEXT NOT NULL DEFAULT '',
    "completed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "patrols_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_patrols" ("boost_count", "completed_at", "created_at", "ends_at", "id", "last_boost_at", "player_id", "started_at", "status", "type", "updated_at") SELECT "boost_count", "completed_at", "created_at", "ends_at", "id", "last_boost_at", "player_id", "started_at", "status", "type", "updated_at" FROM "patrols";
DROP TABLE "patrols";
ALTER TABLE "new_patrols" RENAME TO "patrols";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
