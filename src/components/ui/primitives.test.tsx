import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmptyState, Field, PageHeader, ScoreBadge, Select } from "./primitives";
import { pitchStatus, scoreBand, scoreStatus } from "../../lib/scoreBand";
import { resetAppSettings, setAppSetting } from "../../settings/appSettings";

afterEach(() => resetAppSettings());

describe("scoreBand", () => {
  it("uses the shared default thresholds 85/65/40", () => {
    expect(scoreBand(85)).toBe("great");
    expect(scoreBand(84.9)).toBe("good");
    expect(scoreBand(65)).toBe("good");
    expect(scoreBand(64)).toBe("fair");
    expect(scoreBand(40)).toBe("fair");
    expect(scoreBand(39)).toBe("work");
  });

  it("follows the scores.band* settings and explicit bands", () => {
    setAppSetting("scores.bandGreat", 95);
    expect(scoreBand(90)).toBe("good");
    expect(scoreBand(90, { great: 90, good: 70, fair: 50 })).toBe("great");
  });

  it("gives a label and status token", () => {
    expect(scoreStatus(20)).toEqual({ band: "work", label: "Work on it", color: "var(--status-work)" });
  });
});

describe("pitchStatus", () => {
  it("uses the tuner's in-tune and close thresholds", () => {
    expect(pitchStatus(5)).toBe("inTune");
    expect(pitchStatus(-6)).toBe("close");
    expect(pitchStatus(15)).toBe("close");
    expect(pitchStatus(16)).toBe("off");
  });
});

describe("primitives", () => {
  it("PageHeader renders an h2 title, eyebrow and trailing slot", () => {
    render(<PageHeader eyebrow="Train" title="Theory" trailing={<button type="button">Start</button>} />);
    expect(screen.getByRole("heading", { level: 2, name: "Theory" })).toBeTruthy();
    expect(screen.getByText("Train")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });

  it("EmptyState shows title, body and action", () => {
    render(<EmptyState title="No takes yet" body="Record one to see it here." action={<button type="button">Record</button>} />);
    expect(screen.getByText("No takes yet")).toBeTruthy();
    expect(screen.getByText("Record one to see it here.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Record" })).toBeTruthy();
  });

  it("Field + Select: labelled native select, help linked, string onChange", () => {
    const onChange = vi.fn();
    render(
      <Field label="Snap" help="Grid for dragging notes.">
        <Select value="beat" onChange={onChange} options={[{ value: "beat", label: "Beat" }, { value: "bar", label: "Bar" }]} />
      </Field>,
    );
    const select = screen.getByRole("combobox", { name: "Snap" });
    expect(select.getAttribute("aria-describedby")).toBe(screen.getByText("Grid for dragging notes.").id);
    fireEvent.change(select, { target: { value: "bar" } });
    expect(onChange).toHaveBeenCalledWith("bar");
  });

  it("ScoreBadge carries the band and an accessible sentence", () => {
    const { container } = render(<ScoreBadge score={72.4} label="Overall" showLabel />);
    const badge = container.querySelector(".score-badge")!;
    expect(badge.getAttribute("data-band")).toBe("good");
    expect(screen.getByText("Overall: 72 out of 100, Good")).toBeTruthy();
    render(<ScoreBadge score={null} />);
    expect(screen.getByText("Not scored")).toBeTruthy();
  });
});
