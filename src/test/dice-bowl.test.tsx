import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DiceBowl } from "@/components/game/dice3d";

beforeAll(() => {
  vi.stubGlobal("PointerEvent", MouseEvent);
  Object.defineProperty(HTMLElement.prototype, "setPointerCapture", { configurable: true, value: vi.fn() });
});
afterAll(() => { vi.unstubAllGlobals(); });

function BowlHarness() {
  const [opened, setOpened] = useState(false);
  return <DiceBowl phase="show" dice={[2, 4, 6]} covered={!opened} onOpen={() => setOpened(true)} />;
}

describe("Bát che kín cả ba xúc xắc", () => {
  it("không dựng hoạt ảnh xúc xắc trong lúc đặt cửa hoặc lắc", () => {
    const { rerender } = render(<DiceBowl phase="bet" dice={[]} covered />);
    expect(screen.queryAllByRole("img", { name: /Xúc xắc/ })).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Bát đang úp kín" })).toHaveAttribute("aria-disabled", "true");

    rerender(<DiceBowl phase="roll" dice={[2, 4, 6]} covered />);
    expect(screen.queryAllByRole("img", { name: /Xúc xắc/ })).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Bát đang lắc kín" })).toHaveAttribute("aria-disabled", "true");
  });

  it("chỉ đọc kết quả sau khi người chơi mở bát", () => {
    render(<BowlHarness />);
    expect(screen.queryAllByRole("img", { name: /Xúc xắc/ })).toHaveLength(0);
    fireEvent.keyDown(screen.getByRole("button", { name: "Mở bát" }), { key: "Enter" });
    expect(screen.getAllByRole("img", { name: /Xúc xắc/ }).map((die) => die.getAttribute("aria-label"))).toEqual([
      "Xúc xắc: 2", "Xúc xắc: 4", "Xúc xắc: 6",
    ]);
  });

  it("kéo bát đủ xa sẽ mở đúng một lần", () => {
    const onOpen = vi.fn();
    render(<DiceBowl phase="show" dice={[2, 4, 6]} covered onOpen={onOpen} />);
    const bowl = screen.getByRole("button", { name: "Mở bát" });
    fireEvent.pointerDown(bowl, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(bowl, { pointerId: 1, clientX: 100, clientY: 0 });
    fireEvent.pointerUp(bowl, { pointerId: 1, clientX: 100, clientY: 0 });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
