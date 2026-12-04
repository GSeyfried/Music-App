// Voice drums: which drum a mouth sound means (port of the tested
// src/songbuilder/classify.ts). The engine describes each attack
// (HitTimbre); "rules" works untrained, "trained" uses the user's own
// sounds, "auto" switches once each sound has enough examples.

import Foundation

struct RuleThresholds {
    var kickMinLow: Double
    var kickMaxCentroidHz: Double
    /// Voiced kicks ("bah", "boots"): low zero-crossing rate and little hiss.
    var kickMaxZcr: Double
    var kickMaxHigh: Double
    var hatMinHigh: Double
    var hatMinCentroidHz: Double
}

struct LaneProfile: Codable, Equatable {
    var count: Int
    var mean: [Double]
    /// Running sum of squared differences from the mean (Welford), per dimension: the spread of
    /// this person's version of the sound. Older profiles have none.
    var m2: [Double] = []

    init(count: Int, mean: [Double], m2: [Double] = []) {
        self.count = count
        self.mean = mean
        self.m2 = m2
    }

    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: CodingKeys.self)
        count = try c.decode(Int.self, forKey: .count)
        mean = try c.decode([Double].self, forKey: .mean)
        m2 = try c.decodeIfPresent([Double].self, forKey: .m2) ?? []
    }
}

typealias VoiceProfile = [DrumLane: LaneProfile]

enum VoiceDrums {
    /// Feature vector, each dimension roughly 0…1 for voice sounds. The last one is the
    /// attack's own pitch (the burst before the vowel), which tells "Ba" from "Da".
    static func features(_ h: HitTimbre) -> [Double] {
        let centroid = log2(max(50, h.centroidHz) / 50) / 8
        let attack = log2(max(50, h.attackHz) / 50) / 8
        return [h.low, h.mid, h.high, centroid, min(1, h.zeroCrossingRate * 2), min(1, max(0, -h.decayDb / 30)), attack]
    }

    /// Dimensions in `features`; profiles trained with fewer need retraining.
    static let featureCount = 7
    /// Smallest spread (standard deviation) assumed per dimension, so 5 near-identical
    /// examples don't make a sound impossible to match.
    static let minSpread = 0.06
    /// Extra weight on the attack dimension (Ba vs Da differ mostly there).
    static let attackWeight = 2.0

    static func byRules(_ h: HitTimbre, _ t: RuleThresholds) -> DrumLane {
        if h.high >= t.hatMinHigh || h.centroidHz > t.hatMinCentroidHz { return .hat }
        let voiced = h.zeroCrossingRate < t.kickMaxZcr && h.high < t.kickMaxHigh
        if h.low >= t.kickMinLow || h.centroidHz < t.kickMaxCentroidHz || voiced { return .kick }
        return .snare
    }

    /// Nearest trained sound, measuring each dimension against how much that sound varies
    /// for this person (a sound you make consistently must match closely; a loose one may vary).
    static func byProfile(_ h: HitTimbre, _ profile: VoiceProfile) -> DrumLane? {
        let f = features(h)
        var best: (DrumLane, Double)?
        for lane in DrumLane.voiceLanes {
            guard let p = profile[lane], p.count > 0, p.mean.count == f.count else { continue }
            var d = 0.0
            for i in 0..<f.count {
                let variance = p.count > 1 && p.m2.count == f.count ? p.m2[i] / Double(p.count - 1) : 0
                let spread = max(minSpread, variance.squareRoot())
                let z = (f[i] - p.mean[i]) / spread
                d += z * z * (i == f.count - 1 ? attackWeight : 1)
            }
            // Penalise looser sounds slightly so they don't swallow everything.
            d += p.m2.count == f.count && p.count > 1
                ? p.m2.enumerated().map { log(max(minSpread, ($0.element / Double(p.count - 1)).squareRoot())) }.reduce(0, +)
                : Double(f.count) * log(minSpread)
            if best == nil || d < best!.1 { best = (lane, d) }
        }
        return best?.0
    }

    static func ready(_ profile: VoiceProfile, minExamples: Int) -> Bool {
        DrumLane.coreVoiceLanes.allSatisfy { (profile[$0]?.count ?? 0) >= minExamples && profile[$0]?.mean.count == featureCount }
    }

    /// The profile was trained before the current features: train again to use it.
    static func needsRetraining(_ profile: VoiceProfile) -> Bool {
        profile.values.contains { $0.mean.count != featureCount }
    }

    static func classify(_ h: HitTimbre, mode: ClassifierMode, profile: VoiceProfile, rules: RuleThresholds, minExamples: Int) -> DrumLane {
        let trained = mode == .trained || (mode == .auto && ready(profile, minExamples: minExamples))
        if trained, let lane = byProfile(h, profile) { return lane }
        return byRules(h, rules)
    }

    static func train(_ profile: VoiceProfile, lane: DrumLane, _ h: HitTimbre) -> VoiceProfile {
        var p = profile
        let f = features(h)
        if let prev = p[lane], prev.count > 0, prev.mean.count == f.count {
            // Welford: running mean and spread.
            let count = prev.count + 1
            var mean = prev.mean, m2 = prev.m2.count == f.count ? prev.m2 : Array(repeating: 0, count: f.count)
            for i in 0..<f.count {
                let delta = f[i] - mean[i]
                mean[i] += delta / Double(count)
                m2[i] += delta * (f[i] - mean[i])
            }
            p[lane] = LaneProfile(count: count, mean: mean, m2: m2)
        } else {
            p[lane] = LaneProfile(count: 1, mean: f, m2: Array(repeating: 0, count: f.count))
        }
        return p
    }

    static func accepts(_ h: HitTimbre, minLevelDb: Double, minRiseDb: Double) -> Bool {
        h.levelDb >= minLevelDb && h.riseDb >= minRiseDb
    }

    static func velocity(levelDb: Double, minLevelDb: Double, floor: Double) -> Double {
        let span = max(1, -6 - minLevelDb)
        let f = min(1, max(0, floor))
        return min(1, max(f, f + (1 - f) * (levelDb - minLevelDb) / span))
    }
}
