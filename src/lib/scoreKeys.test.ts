import { describe, expect, it } from "vitest";
import { migrateLegacyScores, SCORE_KEYS } from "./scoreKeys";
import { bestScoresWithPrefix } from "./useBestScore";
import { migrateStored } from "../settings/appSettings";

describe("best-score migration into scores.best", () => {
  it("folds the four legacy stores into scores.best and removes them", () => {
    const out = migrateLegacyScores({
      "games.bestScores": { superEasy: 0, easy: 3, medium: 7, hard: 0 },
      "groove.bestScores": { easy: 0, medium: 82, hard: 0 },
      "groove.beatLab.best": { pulse: 0, backbeat: 91 },
      "groove.pulse.best": 64,
      "scores.best": { catcher: 12, "glider:medium": 9 },
      "games.difficulty": "medium",
    });
    expect(out["scores.best"]).toEqual({
      catcher: 12,
      "glider:easy": 3,
      "glider:medium": 9, // the higher of the two wins
      "grooveEcho:medium": 82,
      "beatLab:pulse": 0, // Beat Lab zeros are real grades
      "beatLab:backbeat": 91,
      pulseGap: 64,
    });
    for (const id of ["games.bestScores", "groove.bestScores", "groove.beatLab.best", "groove.pulse.best"]) expect(id in out).toBe(false);
    expect(out["games.difficulty"]).toBe("medium");
  });

  it("is a no-op when nothing legacy is stored, and idempotent", () => {
    const clean = { "scores.best": { catcher: 1 } };
    expect(migrateLegacyScores(clean)).toBe(clean);
    const once = migrateLegacyScores<Record<string, unknown>>({ "groove.pulse.best": 50 });
    expect(migrateLegacyScores(once)).toBe(once);
    expect(once["scores.best"]).toEqual({ [SCORE_KEYS.pulseGap]: 50 });
  });

  it("reads one game's bests back by prefix", () => {
    expect(bestScoresWithPrefix({ "beatLab:a": 1, "beatLab:b": 0, catcher: 4 }, "beatLab:")).toEqual({ a: 1, b: 0 });
  });

  it("runs inside the settings loader's migrateStored, alongside renames", () => {
    const out = migrateStored({ $schema: 1, "groove.bestScores": { hard: 40 }, "groove.midiLowNote": 35 }) as Record<string, unknown>;
    expect(out["scores.best"]).toEqual({ "grooveEcho:hard": 40 });
    expect("groove.bestScores" in out).toBe(false);
    expect(out["groove.midiKickNote"]).toBe(35);
  });
});
