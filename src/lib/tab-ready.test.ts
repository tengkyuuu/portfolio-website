import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useTabReady } from "./tab-ready";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("tab readiness", () => {
  it("reveals the document when asset requests never settle", () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "Image",
      class {
        set src(_value: string) {}
      },
    );
    const { result, unmount } = renderHook(() => useTabReady("top"));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1499));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    unmount();
  });

  it("clears the fallback when the tab is unmounted", () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "Image",
      class {
        set src(_value: string) {}
      },
    );
    const { unmount } = renderHook(() => useTabReady("top"));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for the text fonts and the base portrait, not the icon font", async () => {
    // fonts.ready also waits for Material Symbols, which put the largest
    // file on the page on the critical path of the cover portrait.
    const requested: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        set src(value: string) {
          requested.push(value);
          queueMicrotask(() => this.onload?.());
        }
      },
    );
    const load = vi.fn((_font: string) => Promise.resolve([]));
    const never = new Promise(() => {});
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { load, ready: never },
    });
    vi.resetModules();
    const { useTabReady: fresh, TEXT_FONTS } = await import("./tab-ready");
    const { result, unmount } = renderHook(() => fresh("top"));
    await act(async () => {});
    expect(result.current).toBe(true);
    expect(load.mock.calls.map(([font]) => font)).toEqual(TEXT_FONTS);
    expect(requested).toHaveLength(1);
    expect(requested[0]).toContain("portrait");
    expect(requested[0]).not.toContain("shades");
    unmount();
    delete (document as { fonts?: unknown }).fonts;
  });
});
