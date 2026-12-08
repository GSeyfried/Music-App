import { DigitalKeyboard, type DigitalKeyState } from "../components/DigitalKeyboard";

export function TheoryKeyboard({ selected, target = [], low = 48, high = 72, noteColors = true, onPress }: { selected: number[]; target?: number[]; low?: number; high?: number; noteColors?: boolean; onPress: (midi: number) => void }) {
  const states = new Map<number, DigitalKeyState>();
  target.forEach((midi) => states.set(midi, "target"));
  selected.forEach((midi) => states.set(midi, "pressed"));
  return <DigitalKeyboard low={low} high={high} states={states} labels="all" useNoteColors={noteColors} onPress={onPress} />;
}
