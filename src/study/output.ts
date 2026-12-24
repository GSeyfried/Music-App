import { playPreview } from "../audio/instruments";
import { STUDY_LIMITS } from "../settings/registry";
import type { Scene } from "./music";

export function audition(s: Scene, groups: number[][]) {
  const beat = 60 / s.bpm;
  let offset = 0;
  const events = groups.flatMap((ns) => {
    const order =
      s.play === "Descending"
        ? [...ns].reverse()
        : s.play === "Broken"
          ? [...ns.filter((_, i) => !(i % 2)), ...ns.filter((_, i) => i % 2)]
          : ns;
    const block = s.play === "Block";
    const result = order.map((midi, i) => ({
      midi,
      start: offset + (block ? 0 : i * beat),
      duration: beat * STUDY_LIMITS.gate,
    }));
    offset += beat * (block ? 1 : ns.length);
    return result;
  });
  if (events.length) playPreview(events);
}
export async function download(svg: SVGSVGElement, png: boolean) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const css = getComputedStyle(svg);
  for (const k of ["--surface", "--text", "--accent-base", "--info", "--sim"])
    copy.style.setProperty(k, css.getPropertyValue(k));
  copy.setAttribute("width", "1500");
  copy.setAttribute("height", "1500");
  copy.style.background = css.getPropertyValue("--bg");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    const link = document.createElement("a");
    link.download = "VoiceLoop." + (png ? "png" : "svg");
    link.href = url;
    if (png) {
      const image = new Image();
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1500;
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      link.href = canvas.toDataURL();
    }
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
