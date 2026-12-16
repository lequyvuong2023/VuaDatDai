<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Sample game rules live in src/lib/game.ts as pure functions; UI only calls them. Why: keeps rules testable and separate from screens.
- Plot ids encode province: id = province*100 + local (0–99, 10x10). Why: one plots table serves all 34 provinces; neighbour math must stay within a province.
- All taxes go through public.g_tax() into public.treasury. Why: one auditable money sink for the state treasury.
- Tài xỉu/đua ngựa use time-based shared rounds (round_bet/round_settle); settle is idempotent and called by any client. Why: realtime shared games without a cron.
- Card games are server-authoritative in src/lib/cards.functions.ts with rules in src/lib/cards.ts; hands live in card_hands (owner-only RLS). Why: hide hands and prevent cheating.
- NPC demand/shop prices come from AI once per game day (src/lib/economy.functions.ts) then company_settle_all(). Why: AI-run economy without per-request AI calls.
- NPC players use fixed ids in src/lib/npc.ts; clients call npc_tick every 2s to let NPCs join (after 5s) and move. NPC stakes come from / return to the treasury. Why: no cron, no fake accounts.
- Cờ tướng/cờ cá ngựa are server-authoritative in src/lib/board.functions.ts with rules in src/lib/xiangqi.ts and src/lib/ludo.ts. Why: same anti-cheat model as cards.
- Turn deadlines and skip transitions live in src/lib/turns.ts; the play screen drives table clocks even when panels are closed. Why: late moves cannot bypass deadlines and timeouts never play a move on the user's behalf.
- Main /play screen is one locked viewport (h-dvh overflow-hidden): compact bubble menu, grouped Minigame/Finance hubs and internally scrolling feature windows; SkyWorkbench keeps one live equipped-character preview across its tabs. Why: mobile game controls stay clear without changing game rules or pushing content below the menu.
- Land auctions (auction_*) and direct land transfers (offer_*) are server RPCs; a plot under an open auction can only change owner through auction_settle (trigger g_block_auctioned). Why: no double-sales or bypass.
- Achievements are computed by public.g_achievements(); labels live in src/lib/achievements.ts; quest/wheel rewards are paid from the treasury. Why: titles cannot be faked and rewards do not inflate money.
- Leaving a card/board table mid-game forfeits the stake and an NPC takes the seat. Why: remaining players never get stuck.
- Fishing outcomes and inventory use locked fishing_action/fishing_inventory RPCs; client rendering lives in fishing-scene and testable gauge math in src/lib/fishing.ts. Why: no client-minted fish or duplicate sales; closing the screen clears timers, presence and the attempt.
- Mobile input combines a pointer-captured joystick and physical keyboard codes in src/lib/movement.ts; pause the covered city canvas while a feature window is open. Why: diagonal movement shares camera-relative signs and background rendering cannot delay game controls.
- Chat retention is enforced by timestamp-scoped reads/RLS, a client expiry filter and the chat-expire-two-hours database job. Why: expired messages vanish immediately from reads and are physically removed on a bounded cleanup schedule.
- Realized profit tax is centralized in g_income_tax with income_events and acquisition cost bases; investment principal and transfers never enter taxable income. Why: marginal daily taxation stays auditable and cannot consume capital.
- Character renames use an owner-authenticated, row-locked RPC with expected-current-name checking; update the shared profiles cache from its receipt. Why: name and fee commit together, stale retries cannot double-charge, and every screen receives the saved name.
- Scene labels share Nameplate, outline tokens, one edge-clamp timer and explicit SceneHtml portals. Why: labels stay readable without per-frame React renders and canvas transitions cannot reparent React-owned DOM.
- Live title totals use server activity triggers; one five-minute SQL snapshot owns Top 1–3 eligibility, g_sync_titles unions permanent milestones and legacy weekly awards, and weekly cleanup only touches legacy keys. Why: temporary ranks transfer without confiscating permanent titles or trusting clients.
- Economy AI runs only through the authenticated hourly /api/public/economy callback, with a database lease, next-run guard, bounded output and persistent pause state; client npcEconomy only settles deterministic work. Why: multiplayer polling cannot fan out AI charges or bypass denial recovery.
- Shared-round bets use place_round_bet with expected-round and request-id guards; round_settle owns All-in forfeiture and redistribution. Why: stale or repeated taps cannot double-spend, and payouts remain server-authoritative.
- Farm actions use one row-locked authenticated SQL transaction; crop growth is derived from timestamps and the sprite atlas is shared. Why: no growth polling jobs, duplicated harvests, client-minted produce, or per-sprite requests.
- Avatar clothing uses a packaged catalog and paged sprite atlases; the authenticated purchase function publishes only fixed catalog entries to the existing shop. Why: reuses ownership/equip rules without loading thousands of images or trusting client prices.
- Round watchers elect one settlement caller; bet Realtime updates merge by id, result and payout have separate server deadlines, and wallet locks follow shared round locks. Why: prevents request fan-out, payout spoilers and cross-round lock deadlocks.
- Table heartbeat elects one live seated driver and cleans orphan tables; panels do not run their own NPC loop. Why: prevents every online client driving the same table.
- Social actions, gifts, gem quests and challenge acceptance use authenticated SQL transactions; province/zone-scoped broadcasts carry movement only. Why: keeps consent, fees and rewards authoritative while social animation stays lightweight.
- Classic fishing resolves a valid hook directly to a stored catch; the gauge helpers remain for older sessions. Why: removes continuous step requests without changing inventory security.
- Shared city jobs elect one viewer. Why: avoids per-player maintenance fan-out.

- Player market uses sky_listings and reserved sky_items; RPCs lock player rows in UUID order before listings/items, and triggers protect legacy equip/forge paths. Why: atomic sales preserve identity and prevent double-spending.
- Shared Giant Mushpang uses sky_bosses/sky_boss_damage with boss-first locks, actual-damage ownership and owner-only rewards; sky_pk_attack reuses skill cooldowns and sky_players.downed_at enforces timed respawns. Presence rows are fresh only while a player is alive inside the arena (sky_boss_in_arena); sky_boss_drop_player clears one player, sky_boss_leash/sky_boss_reset own every full reset, and clients only call sky_boss_leave. Why: real-time contests preserve progression without duplicate loot, deadlocks, or damage from outside the arena.

- Equipment stats use immutable typed arrays and equipment-stats.ts arithmetic: sum flats, then multiply additive percentages. SQL sky_calculate_total_stats mirrors it; authoritative receipts are read after recalculation triggers. Why: previews and combat stay consistent without mutating items or stale equip/forge totals.
- Sky armor/jewelry uses owner-scoped sky_gear, legacy item IDs remain valid, and only authenticated admins can edit their own unlisted/unlocked attributes. Why: dynamic gear and set bonuses must not bypass market reservations or mint player-controlled combat strength.
- Dismantling uses sky_dismantle with an expected level; the refund rule lives only in sky_dismantle_stones (mirrored by dismantleStones) and the item is unequipped before it is consumed. Why: ownership guards refuse consuming worn items, and one rule keeps the confirmation and the refund identical.

- Monster decisions live in sky_mob_step/sky_boss_pick_target/sky_boss_pick_attack; sky-monsters.tsx only interpolates server positions and animates parts. Why: tactical changes must never move authority, damage or loot into rendering.
