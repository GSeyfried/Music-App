/** Supported written meters and their musical grouping, expressed in quarter-note beats. */
import type { FundamentalsMeter } from "../../settings/registry";
export type { FundamentalsMeter } from "../../settings/registry";

export const FUNDAMENTALS_METERS: readonly FundamentalsMeter[] = ["4/4", "3/4", "2/4", "6/8", "9/8", "12/8", "5/4", "7/8"];

export interface MeterDefinition {
  value: FundamentalsMeter;
  numerator: number;
  denominator: 4 | 8;
  /** Measure length in the generator's quarter-note beat unit. */
  beats: number;
  /** Main-beat groups, in quarter-note beats. */
  groups: readonly number[];
}

const DEFINITIONS: Record<FundamentalsMeter, MeterDefinition> = {
  "4/4": { value: "4/4", numerator: 4, denominator: 4, beats: 4, groups: [1, 1, 1, 1] },
  "3/4": { value: "3/4", numerator: 3, denominator: 4, beats: 3, groups: [1, 1, 1] },
  "2/4": { value: "2/4", numerator: 2, denominator: 4, beats: 2, groups: [1, 1] },
  "6/8": { value: "6/8", numerator: 6, denominator: 8, beats: 3, groups: [1.5, 1.5] },
  "9/8": { value: "9/8", numerator: 9, denominator: 8, beats: 4.5, groups: [1.5, 1.5, 1.5] },
  "12/8": { value: "12/8", numerator: 12, denominator: 8, beats: 6, groups: [1.5, 1.5, 1.5, 1.5] },
  "5/4": { value: "5/4", numerator: 5, denominator: 4, beats: 5, groups: [3, 2] },
  "7/8": { value: "7/8", numerator: 7, denominator: 8, beats: 3.5, groups: [1, 1, 1.5] },
};

export const meterDefinition = (meter: FundamentalsMeter): MeterDefinition => DEFINITIONS[meter];

export function groupOffsets(meter: MeterDefinition): number[] {
  const offsets: number[] = [];
  let beat = 0;
  for (const group of meter.groups) {
    offsets.push(beat);
    beat += group;
  }
  return offsets;
}
