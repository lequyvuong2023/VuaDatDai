- 8-ball pool reuses board_tables (game 'pool') via boardAction; physics/rules live in src/lib/pool.ts with no trig inside simulate, shots carry a unit direction, clients replay state.last from the same start positions, and deterministic expert search lives in src/lib/pool-bot.ts with practice search offloaded to pool-bot.worker.ts. Why: server stays authoritative and bots animate identically without streaming frames or blocking the practice UI.

- World rooms use profiles.world_zone and authenticated world_move; legacy province and plot ids remain economic keys, never remapped or deleted for display. Why: merging scenes must not change collateral, rents, auctions or startup grants.
- Home Town uses pure homeLayout/nearbyHomes, keeps owned plot references and renders at most 24 nearby buildings. Why: all assets remain discoverable without mounting hundreds of buildings on phones.
- Every feature replacement and portal request uses requestFeatureClose. Why: canceling or failing a seated leave must not replace its screen.

- DEV-only window.__world exposes zone, pose() and walkTo(x,z) on the mounted player. Why: verify long streets and walk-through portals against the live movement loop without privileged data edits.
- Username credentials use NFKC, collapsed spaces, lowercase and SHA-256 synthetic emails; profiles.login_name is independently validated and unique at signup. Why: stable sign-in survives character renames without anonymous email lookups; legacy email login remains supported.
- Signup never grants admin roles based on email or user metadata. Why: immediate confirmation must not let a new registrant claim administrative access.

- Sky forging uses sky_forge with expected equipment/level and request receipts; sky_action upgrade is deprecated. Why: one atomic charge and downgrade per confirmed attempt.
- Sky equipment uses catalog-backed item IDs, per-item refinement and cosmetic-only outfits; sky_inventory pages active owner items. Why: existing gear survives and previews match actual combat bonuses.
