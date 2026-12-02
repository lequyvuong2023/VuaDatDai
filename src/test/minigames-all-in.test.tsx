import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MiniGames } from "@/components/game/minigames";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn().mockResolvedValue({ data: { amount: 1000000 }, error: null }),
  invalidateQueries: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined }),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));
vi.mock("@/hooks/use-economy", () => ({ useEconomySummary: () => ({ data: undefined }) }));
vi.mock("@/components/game/dice3d", () => ({ DiceBowl: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/game", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/game")>(),
  roundState: () => ({ round: 123, betting: true, phaseT: 0, left: 30 }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    channel: () => {
      const channel = {
        on: () => channel,
        subscribe: () => channel,
      };
      return channel;
    },
    removeChannel: vi.fn(),
  },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); });

describe("All-in không cần hộp xác nhận", () => {
  it.each([
    { game: "taixiu" as const, pick: "tai", name: /ALL-IN TÀI/ },
    { game: "baucua" as const, pick: "bau", name: /ALL-IN Bầu/ },
    { game: "horse" as const, pick: "1", name: "ALL-IN 1" },
  ])("đặt trực tiếp trong $game khi chọn cửa", async ({ game, pick, name }) => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<MiniGames profiles={[]} game={game} />);
    fireEvent.click(screen.getByRole("button", { name: /^All-in$/ }));
    fireEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("place_round_bet", {
      _game: game, _pick: pick, _amount: 0, _all_in: true,
      _expected_round: 123, _request: expect.any(String),
    }));
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "place_round_bet")).toHaveLength(1);
    expect(confirm).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["profiles"] }));
  });
});