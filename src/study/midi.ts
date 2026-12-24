import type { MidiMessage } from "../engine/protocol";
import { isNoteStart } from "../instruments-ui/heldNotes";

// Separate key-down counts from pedal-latched voices for every input channel.
export class Sounding {
  channels = new Map<
    string,
    { port: string; pedal: boolean; voices: Map<number, { velocity: number; count: number }> }
  >();
  accept(e: MidiMessage & { portId: string }) {
    const id = e.portId + ":" + e.channel;
    const ch = this.channels.get(id) ?? {
      port: e.portId,
      pedal: false,
      voices: new Map<number, { velocity: number; count: number }>(),
    };
    this.channels.set(id, ch);
    if (e.kind === "sustain" || (e.kind === "controlChange" && [64, 121].includes(e.controller))) {
      ch.pedal = e.kind === "sustain" ? e.on : e.controller === 64 && e.value >= 64;
      if (!ch.pedal) for (const [n, v] of ch.voices) if (!v.count) ch.voices.delete(n);
    } else if (e.kind === "controlChange" && [120, 123].includes(e.controller)) ch.voices.clear();
    else if (e.kind === "noteOn" || e.kind === "noteOff") {
      const v = ch.voices.get(e.note);
      if (isNoteStart({ ...e })) ch.voices.set(e.note, { velocity: e.velocity, count: (v?.count ?? 0) + 1 });
      else if (v && v.count && !--v.count && !ch.pedal) ch.voices.delete(e.note);
    } else return false;
    return true;
  }
  retain(ports: string[]) {
    for (const [id, ch] of this.channels) if (!ports.includes(ch.port)) this.channels.delete(id);
  }
  snapshot() {
    const out = new Map<number, number>();
    for (const ch of this.channels.values())
      for (const [n, v] of ch.voices) out.set(n, Math.max(out.get(n) ?? 0, v.velocity));
    return out;
  }
}
