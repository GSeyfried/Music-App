import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resetAppSettings } from "../settings/appSettings";
import { useBestScore } from "../lib/useBestScore";

const stop = vi.fn();
vi.mock("./instruments", () => ({
  playPreview: vi.fn(() => ({ seconds: 1, stop })),
}));

import { playPreview } from "./instruments";
import { usePreviewToggle } from "./usePreviewToggle";

afterEach(() => {
  resetAppSettings();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("usePreviewToggle", () => {
  it("plays, stops on a second toggle, and clears itself when done", () => {
    vi.useFakeTimers();
    const notes = [{ midi: 60, start: 0, duration: 0.5 }];
    const { result } = renderHook(() => usePreviewToggle(notes));
    act(() => result.current.toggle());
    expect(playPreview).toHaveBeenCalledTimes(1);
    expect(result.current.playing).toBe(true);
    act(() => result.current.toggle());
    expect(stop).toHaveBeenCalledTimes(1);
    expect(result.current.playing).toBe(false);

    act(() => result.current.toggle(() => [{ midi: 64, start: 0, duration: 0.5 }]));
    expect(vi.mocked(playPreview).mock.calls[1][0][0].midi).toBe(64);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.playing).toBe(false);
  });

  it("uses the same lifecycle for a custom preview source", () => {
    vi.useFakeTimers();
    const customStop = vi.fn();
    const start = vi.fn(() => ({ seconds: 0.25, stop: customStop }));
    const { result } = renderHook(() => usePreviewToggle(undefined, undefined, start));
    act(() => result.current.toggle());
    expect(start).toHaveBeenCalledTimes(1);
    expect(playPreview).not.toHaveBeenCalled();
    expect(result.current.playing).toBe(true);
    act(() => vi.advanceTimersByTime(250));
    expect(result.current.playing).toBe(false);
  });
});

describe("useBestScore", () => {
  it("records only improvements per key", () => {
    const { result } = renderHook(() => useBestScore("catcher"));
    expect(result.current[0]).toBeNull();
    let isNew = false;
    act(() => {
      isNew = result.current[1](70);
    });
    expect(isNew).toBe(true);
    expect(result.current[0]).toBe(70);
    act(() => {
      isNew = result.current[1](60);
    });
    expect(isNew).toBe(false);
    expect(result.current[0]).toBe(70);
  });
});
