import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { anchorPoint, clampToViewport, isInPopover, openPopoverCount, Popover } from "./Popover";
import { PopoverButton } from "./PopoverButton";
import { normalizeWidgetSizes, resizeFromDrag, resizeFromKey, withSize } from "./widgetSize";
import { ViewMenu, Widget, WidgetsProvider } from "./Widgets";
import { getAppSetting, resetAppSettings, setAppSetting } from "../../settings/appSettings";

afterEach(() => resetAppSettings());

describe("popover placement (pure)", () => {
  it("clamps to the viewport with a margin", () => {
    expect(clampToViewport(990, 700, 200, 100, 1000, 800)).toEqual({ left: 792, top: 692 });
    expect(clampToViewport(-50, -10, 200, 100, 1000, 800)).toEqual({ left: 8, top: 8 });
    expect(clampToViewport(100, 100, 200, 100, 1000, 800)).toEqual({ left: 100, top: 100 });
  });

  it("anchors at a point or an element", () => {
    const rect = { left: 100, right: 400, top: 50, bottom: 90 };
    expect(anchorPoint({ x: 5, y: 6 }, 200)).toEqual({ left: 5, top: 6 });
    expect(anchorPoint({ rect }, 200)).toEqual({ left: 100, top: 94 });
    expect(anchorPoint({ rect, placement: "below-end" }, 200)).toEqual({ left: 200, top: 94 });
    expect(anchorPoint({ rect, placement: "inside-end" }, 200)).toEqual({ left: 192, top: 86 });
  });
});

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button">Elsewhere</button>
      {open && (
        <Popover
          label="Test popover"
          anchor={{ x: 10, y: 10 }}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
        >
          <button type="button">First</button>
          <button type="button">Last</button>
        </Popover>
      )}
    </div>
  );
}

describe("Popover", () => {
  it("renders in a portal on body, focuses the first control, and returns focus on Escape", () => {
    const { container } = render(<Harness />);
    const open = screen.getByRole("button", { name: "Open" });
    open.focus();
    fireEvent.click(open);
    const dialog = screen.getByRole("dialog", { name: "Test popover" });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement).toBe(document.body);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "First" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(open);
    expect(openPopoverCount()).toBe(0);
  });

  it("closes on a press outside, not inside", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.pointerDown(screen.getByRole("button", { name: "Last" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Elsewhere" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("traps Tab inside and keeps keys from reaching page shortcuts", () => {
    const pageKey = vi.fn();
    window.addEventListener("keydown", pageKey);
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const last = screen.getByRole("button", { name: "Last" });
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "First" }));
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: "h" });
    expect(pageKey).not.toHaveBeenCalled();
    window.removeEventListener("keydown", pageKey);
  });

  it("stacks: Escape and outside presses close only the topmost popover", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    function Nested() {
      const [innerOpen, setInnerOpen] = useState(true);
      return (
        <Popover label="Outer" anchor={{ x: 0, y: 0 }} onClose={outer}>
          <button type="button">Outer button</button>
          {innerOpen && (
            <Popover
              label="Inner"
              anchor={{ x: 50, y: 50 }}
              onClose={() => {
                inner();
                setInnerOpen(false);
              }}
            >
              <button type="button">Inner button</button>
            </Popover>
          )}
        </Popover>
      );
    }
    render(<Nested />);
    expect(openPopoverCount()).toBe(2);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outer button" }));
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Outer" })).toBeTruthy();
  });

  it("lets capture-phase page handlers tell a key came from inside a popover", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(isInPopover(screen.getByRole("button", { name: "First" }))).toBe(true);
    expect(isInPopover(screen.getByRole("button", { name: "Elsewhere" }))).toBe(false);
    expect(isInPopover(null)).toBe(false);
  });

  it("PopoverButton toggles, and pressing its own button closes it instead of reopening", () => {
    render(
      <PopoverButton label="Opts" popoverLabel="Opts popover">
        <button type="button">Inside</button>
      </PopoverButton>,
    );
    const btn = screen.getByRole("button", { name: "Opts" });
    fireEvent.click(btn);
    expect(screen.getByRole("dialog", { name: "Opts popover" })).toBeTruthy();
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    fireEvent.pointerDown(btn);
    fireEvent.click(btn);
    expect(screen.queryByRole("dialog", { name: "Opts popover" })).toBeNull();
  });
});

describe("widget sizes (pure)", () => {
  const limits = { minHeight: 80, maxHeight: 1000, wideSnapPx: 120 };
  it("drags height within limits and snaps width past the threshold", () => {
    expect(resizeFromDrag({ height: 200, wide: false }, 10, 50, limits)).toEqual({ height: 250, wide: false });
    expect(resizeFromDrag({ height: 200, wide: false }, 130, -500, limits)).toEqual({ height: 80, wide: true });
    expect(resizeFromDrag({ height: 200, wide: true }, -130, 0, limits)).toEqual({ height: 200, wide: false });
    expect(resizeFromDrag({ height: 200, wide: true }, 500, 2000, limits)).toEqual({ height: 1000, wide: true });
  });
  it("resizes from arrow keys", () => {
    expect(resizeFromKey({ height: 200, wide: false }, "ArrowDown", 24, limits)).toEqual({ height: 224, wide: false });
    expect(resizeFromKey({ height: 90, wide: false }, "ArrowUp", 24, limits)).toEqual({ height: 80, wide: false });
    expect(resizeFromKey({ height: 200, wide: false }, "ArrowRight", 24, limits)).toEqual({ height: 200, wide: true });
    expect(resizeFromKey({ height: 200, wide: false }, "a", 24, limits)).toBeNull();
  });
  it("repairs saved sizes and removes empty entries", () => {
    expect(normalizeWidgetSizes({ a: { height: 120.4 }, b: { height: -3 }, c: "x", d: { wide: true } })).toEqual({ a: { height: 120 }, d: { wide: true } });
    expect(normalizeWidgetSizes(null)).toEqual({});
    expect(withSize({ a: { height: 1 } }, "a", null)).toEqual({});
    expect(withSize({}, "b", { height: 5 })).toEqual({ b: { height: 5 } });
  });
});

describe("Widget", () => {
  const renderWidget = () =>
    render(
      <WidgetsProvider scope="t">
        <ViewMenu />
        <Widget id="w" label="Demo" settings={["practice.theory.letterShortcuts"]}>
          <p>Body</p>
        </Widget>
      </WidgetsProvider>,
    );

  it("has a ⋯ menu; right-click opens its settings popover at the pointer", () => {
    renderWidget();
    fireEvent.contextMenu(screen.getByRole("region", { name: "Demo" }), { clientX: 20, clientY: 30 });
    const pop = screen.getByRole("dialog", { name: "Demo settings" });
    expect(pop.textContent).toContain("Letter shortcuts");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Demo widget menu" }));
    expect(screen.getByRole("menuitem", { name: "Hide widget" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide widget" }));
    expect(screen.queryByRole("region", { name: "Demo" })).toBeNull();
    expect(getAppSetting("widgets.layouts").t?.hidden).toEqual(["w"]);
  });

  it("right-click opens the menu when widgets.rightClick = menu", () => {
    setAppSetting("widgets.rightClick", "menu");
    renderWidget();
    fireEvent.contextMenu(screen.getByRole("region", { name: "Demo" }), { clientX: 20, clientY: 30 });
    expect(screen.getByRole("menuitem", { name: /Demo settings/ })).toBeTruthy();
  });

  it("resizes from the corner with the keyboard, saves per widget, and resets", () => {
    renderWidget();
    const handle = screen.getByRole("separator", { name: "Resize Demo" });
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(getAppSetting("widgets.sizes")["t:w"]?.height).toBe(80);
    fireEvent.keyDown(handle, { key: "ArrowRight" });
    // Width lives in the page layout, height in widgets.sizes.
    expect(getAppSetting("widgets.layouts").t?.widths).toEqual({ w: "wide" });
    expect(screen.getByRole("region", { name: "Demo" }).getAttribute("data-wide")).toBe("true");
    act(() => {
      fireEvent.doubleClick(handle);
    });
    expect(getAppSetting("widgets.sizes")["t:w"]).toBeUndefined();
    expect(getAppSetting("widgets.layouts").t).toBeUndefined();
  });
});
