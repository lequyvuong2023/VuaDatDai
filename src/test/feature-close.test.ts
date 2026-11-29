import { afterEach, describe, expect, it, vi } from "vitest";
import { guardFeatureClose, requestFeatureClose } from "@/lib/feature-close";

describe("table window exit", () => {
  let cleanup = () => {};
  afterEach(() => cleanup());
  it("closes an unseated window immediately", () => {
    const close = vi.fn();
    requestFeatureClose(close);
    expect(close).toHaveBeenCalledOnce();
  });
  it("waits for leaving the seat before closing", async () => {
    let resolve: ((value: boolean) => void) | undefined;
    const leave = vi.fn(() => new Promise<boolean>(done => { resolve = done; }));
    cleanup = guardFeatureClose(leave);
    const close = vi.fn();
    requestFeatureClose(close);
    requestFeatureClose(close);
    expect(leave).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    resolve?.(true);
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("does not close when the player cancels leaving", async () => {
    const leave = vi.fn().mockResolvedValue(false);
    cleanup = guardFeatureClose(leave);
    const close = vi.fn();
    requestFeatureClose(close);
    await vi.waitFor(() => expect(leave).toHaveBeenCalledOnce());
    await Promise.resolve();
    expect(close).not.toHaveBeenCalled();
  });
  it("keeps the seat window open on a failed request and permits retry", async () => {
    const leave = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(true);
    cleanup = guardFeatureClose(leave);
    const close = vi.fn();
    requestFeatureClose(close);
    await new Promise(done => setTimeout(done, 0));
    expect(close).not.toHaveBeenCalled();
    requestFeatureClose(close);
    await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(leave).toHaveBeenCalledTimes(2);
  });
});