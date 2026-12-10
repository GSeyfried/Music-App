import { describe, expect, it, vi } from "vitest";
import { startPointerDrag } from "./pointerDrag";

const fire = (type: string, x = 0, y = 0) => {
  const ev = new MouseEvent(type, { clientX: x, clientY: y }) as unknown as PointerEvent;
  window.dispatchEvent(ev as unknown as Event);
};

describe("startPointerDrag", () => {
  it("reports offsets from the start and stops listening on pointerup", () => {
    const move = vi.fn();
    const end = vi.fn();
    startPointerDrag({ clientX: 10, clientY: 20 }, { move, end });
    fire("pointermove", 15, 18);
    expect(move).toHaveBeenLastCalledWith(5, -2, expect.anything());
    fire("pointerup");
    expect(end).toHaveBeenCalledWith(false);
    fire("pointermove", 50, 50);
    expect(move).toHaveBeenCalledTimes(1);
  });

  it("ends as cancelled on pointercancel or when stopped early", () => {
    const end = vi.fn();
    startPointerDrag({ clientX: 0, clientY: 0 }, { move: () => {}, end });
    fire("pointercancel");
    expect(end).toHaveBeenCalledWith(true);
    const end2 = vi.fn();
    const stop = startPointerDrag({ clientX: 0, clientY: 0 }, { move: () => {}, end: end2 });
    stop();
    expect(end2).toHaveBeenCalledWith(true);
  });
});
