- FarmVillage renders a batched procedural Vietnamese 3D garden with the original 12 farm slot IDs; FarmArt remains for inventory and purchase previews. Why: replace scenery without remapping ownership, crops or transactions.
- Farm helpers are cosmetic and frame-animated; all care and harvest still use farm_action. Why: scenery must never invent rewards or mark plants as watered.
- Fishing and wearable previews share procedural drawings from src/lib/fishing/art.ts; Chibi derives the same wearable variants without fetching sprite atlases. Why: keeps old item identifiers while preventing missing-image failures.
- FishingResult is an unshaded scene overlay; mobile reflows its receipt below the displayed fish and desktop places it at the right. Why: keeps the catch and all actions visible in a locked viewport.
- Fishing overlays the mounted city canvas; WorldFish shares procedural art and verified showcase receipts, while movement broadcasts carry only ephemeral pose and catch identifiers. Why: players keep moving without another scene or client-forged inventory.- Pool forces landscape on portrait phones by CSS-rotating its window 90°; PoolTable reads PoolRotated context and maps every pointer through localPoint. Why: matches 8 Ball Pool's landscape layout even when the phone's rotation lock is on.
- Caught/showcased fish render as procedural 3D meshes in src/components/game/fish-3d.tsx keyed by catalog shape; Chibi takes fishingStage for rod poses. Why: Play Together-style 3D catches without model downloads.

- SceneQuality owns scene-local postprocessing targets and disposes them; water and motes animate outside React. Why: avoids GPU leaks and per-frame component updates.
- All 3D canvases share useGraphics presets. Why: consistent quality without changing gameplay.
- SizedFish normalizes the local nose-to-tail span to centimetres; only the local player's catch expands CharacterCamera framing. Why: small and giant fish keep true proportions without hiding the catch or zooming everyone else's view.

- LakeScene composes a token-colored camping shoreline, merging static geometry by palette role; pier boards stay at character foot height and the existing cast position and water target stay unchanged. Why: richer scenery without asset downloads, extra draw calls per prop, or fishing-rule changes.

- TitleBadge and TitleOrnament share live-titles visual metadata and use-title-motion; ornaments render inside existing canvases, with token colors and no frame-driven React updates. Why: animated titles remain readable, pausable and lightweight.

- SkyScene, Sky equipment and SkyHUD extend the existing City3D canvas and Player; flight adds height to ephemeral broadcasts, never another character or world_zone. Why: one identity and scene preserve all legacy assets.
- Sky progression uses owner-scoped sky_players/sky_items and locked sky_action receipts; Giant Mushpang alone shares sky_bosses/sky_boss_damage, server damage ownership and owner-only kill rewards. Why: ordinary progression stays private while real-time boss contests cannot mint damage or loot locally.
- SkyWeapon/SkyShield render only inside Chibi hand sockets; SkyBoard stays at the feet, and Person owns both local and remote attachments. Why: gear follows limbs without duplicate root weapons.
- Combat recoil and loot bursts use receipt target and reward only; warning radius matches sky_action and never resolves damage locally. Why: visual feedback cannot invent hits or items.
- WorldBackdrop batches distant noninteractive silhouettes; paving/venue trims preserve movement planes, portal coordinates and owned plot keys. Why: art improvements must not change world navigation or assets.
- SkillArt provides original class-specific vector emblems in circular cooldown buttons. Why: clear skills at small sizes without asset requests or changed combat rules.

- SkyWorkbench contains the mobile forge/bag/stats experience with thumb tabs and internal scrolling. Why: no workshop panels crowd the world HUD.

- Sky monster rigs remain in sky-monsters.tsx, with distinct family silhouettes and reused geometry; CharacterCamera widens only for the local active Boss encounter. Why: readable mobile combat without another canvas or per-frame React state.

- Zodiac visuals reuse the supplied builder inside existing Chibi sockets; zodiac set keys are distinct from legacy gear and only owner-scoped boss receipts roll drops. Why: cosmetic previews must not replace the player, grant inventory or change old equipment.
