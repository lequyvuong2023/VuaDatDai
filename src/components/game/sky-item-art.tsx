import type React from "react";
import { useId } from "react";
import { zodiacId } from "@/lib/zodiac";
import ariesAsset from "@/assets/sky/zodiac-aries.webp.asset.json";
import taurusAsset from "@/assets/sky/zodiac-taurus.webp.asset.json";
import geminiAsset from "@/assets/sky/zodiac-gemini.webp.asset.json";
import cancerAsset from "@/assets/sky/zodiac-cancer.webp.asset.json";
import leoAsset from "@/assets/sky/zodiac-leo.webp.asset.json";
import virgoAsset from "@/assets/sky/zodiac-virgo.webp.asset.json";
import libraAsset from "@/assets/sky/zodiac-libra.webp.asset.json";
import scorpioAsset from "@/assets/sky/zodiac-scorpio.webp.asset.json";
import sagittariusAsset from "@/assets/sky/zodiac-sagittarius.webp.asset.json";
import capricornAsset from "@/assets/sky/zodiac-capricorn.webp.asset.json";
import aquariusAsset from "@/assets/sky/zodiac-aquarius.webp.asset.json";
import piscesAsset from "@/assets/sky/zodiac-pisces.webp.asset.json";

/** Original silhouettes, no external atlases; catalog keys decide visual identity. */
export function SkyItemArt({
  itemKey,
  classId = "mercenary",
}: {
  itemKey: string;
  classId?: string;
}) {
  const id = useId().replaceAll(":", ""),
    mythic = itemKey === "mythic-blade",
    giant = itemKey.startsWith("giant"),
    stone = itemKey === "giant-stone",
    outfit = itemKey === "giant-regalia",
    mount = itemKey === "mount";
  const gearSlot = GEAR_SHAPES[itemKey.split("-").at(-1) ?? ""] ? itemKey.split("-").at(-1)! : null;
  const zodiac = zodiacId(itemKey);
  const iconIndex = ["helmet","armor","gloves","boots","blade","offhand","wings"].indexOf(itemKey.split("-").at(-1) ?? "");
  if (zodiac) {
    const index = iconIndex < 0 ? 4 : iconIndex;
    return <svg className="sky-item-art" viewBox={`${index%4*256} ${Math.floor(index/4)*256} 256 256`} aria-hidden="true"><image href={ZODIAC_ASSETS[zodiac].url} width="1024" height="512" /></svg>;
  }
  const bow =
    itemKey.endsWith("bow") || ((itemKey === "starter" || mythic) && classId === "acrobat");
  const staff =
    itemKey.endsWith("staff") || ((itemKey === "starter" || mythic) && classId === "magician");
  return (
    <svg className="sky-item-art" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--rpg-paper)" />
          <stop
            offset=".45"
            stopColor={gearSlot ? SET_TINT[itemKey.split("-")[0]!] ?? "var(--rpg-xp)" : mythic ? "var(--rpg-crystal)" : giant ? "var(--rpg-gold)" : "var(--rpg-xp)"}
          />
          <stop offset="1" stopColor="var(--rpg-line)" />
        </linearGradient>
        <radialGradient id={id + "g"}>
          <stop stopColor={mythic ? "var(--rpg-crystal)" : "var(--rpg-gold)"} stopOpacity=".4" />
          <stop offset="1" stopColor="var(--rpg-line)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="55" fill={`url(#${id}g)`} />
      <g stroke="var(--rpg-ink)" strokeWidth="2" strokeLinejoin="round" fill={`url(#${id})`}>
        {gearSlot ? (
          GEAR_SHAPES[gearSlot]
        ) : stone ? (
          <>
            <path d="M34 35 63 18 92 43 87 78 54 101 25 72Z" />
            <path
              d="m34 35 26 25 32-17M60 60l-6 41M25 72l35-12M63 18l-3 42"
              fill="none"
              stroke="var(--rpg-paper)"
            />
            <path d="m56 44 15 13-13 20-12-17Z" fill="var(--rpg-crystal)" />
          </>
        ) : outfit ? (
          <>
            <path d="M33 48 17 96l22 11 20-13 21 13 23-11-17-48Z" fill="var(--rpg-hp)" />
            <path d="m33 48 26 15 27-15-13-8H46Z" />
            <path d="M32 30 26 12l21 10L59 8l13 14 21-10-6 18-3 13H35Z" />
            <path d="M45 29h30M42 37h35" stroke="var(--rpg-gold)" />
            <path d="m59 25 5 7-5 7-5-7Z" fill="var(--rpg-crystal)" />
            {[39, 60, 81].map((x) => (
              <g key={x}>
                <path d={`M${x - 7} 79q7-16 14 0Z`} fill="var(--rpg-gold)" />
                <path d={`M${x} 79v9`} stroke="var(--rpg-gold)" />
              </g>
            ))}
          </>
        ) : mount ? (
          <>
            <path d="m14 77 72-54q19-9 23 4L42 92q-25 15-28-15Z" />
            <path d="m25 79 64-45M34 85l63-45" stroke="var(--rpg-crystal)" strokeWidth="4" />
            <path d="m58 55 8 6-6 9-8-6Z" fill="var(--rpg-gold)" />
          </>
        ) : bow ? (
          <>
            <path d="M77 16Q9 58 77 105L69 89Q34 61 69 33Z" />
            <path d="M77 16v89" stroke="var(--rpg-paper)" />
            <path d="M30 60h65l-9-6v12l9-6" fill="none" stroke="var(--rpg-gold)" />
            <path d="m44 58 7-6 7 6-7 9Z" fill="var(--rpg-crystal)" />
            {giant && <path d="m64 32-9-10-10 9 9 9Z" fill="var(--rpg-hp)" />}
          </>
        ) : staff ? (
          <>
            <path d="m52 43 10 2-10 61-9-1Z" fill="var(--rpg-ink)" />
            <path d="m45 67 12 3m-14 9 11 3" stroke="var(--rpg-gold)" />
            <path d="M40 33q-7-31 23-24 30 9 8 35L57 48Z" />
            <path d="m56 13 17 12-14 18-14-13Z" fill="var(--rpg-crystal)" />
            <path d="m56 13 3 30 14-18" stroke="var(--rpg-paper)" />
            {giant && <path d="M36 26q18-27 41 3Z" fill="var(--rpg-hp)" />}
          </>
        ) : (
          <g transform="rotate(35 60 60)">
            <path d={mythic ? "M60 6 77 29 71 70H49L43 29Z" : "M60 7 72 27 68 69H52L48 27Z"} />
            <path d="M60 13v55M51 30l9 8 9-8" fill="none" stroke="var(--rpg-paper)" />
            <path d="m34 66 26 7 26-7-3 12-23 2-23-2Z" fill="var(--rpg-gold)" />
            <path d="M55 79h10v24H55Z" fill="var(--rpg-ink)" />
            <path d="m53 86 14 3m-14 5 14 3" stroke="var(--rpg-gold)" />
            <path d="m60 101 8 6-8 9-8-9Z" fill="var(--rpg-crystal)" />
            {giant && <path d="M46 57q14-24 28 0Z" fill="var(--rpg-hp)" />}
          </g>
        )}
      </g>
      {mythic && (
        <g fill="var(--rpg-paper)">
          <path d="m22 20 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
          <path d="m98 79 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
        </g>
      )}
    </svg>
  );
}
const SET_TINT: Record<string, string> = {
  moss: "var(--rpg-xp)",
  cancer: "var(--rpg-crystal)",
  giant: "var(--rpg-gold)",
  dragon: "var(--rpg-hp)",
  celestial: "var(--rpg-line)",
};
// Original vector silhouettes per gear slot; the set tint comes from the shared gradient.
const GEAR_SHAPES: Record<string, React.ReactNode> = {
  offhand: (<><path d="M60 12 96 26q0 52-36 82Q24 78 24 26Z" /><path d="M60 26v66M38 36h44" stroke="var(--rpg-paper)" fill="none" /><path d="m60 46 9 9-9 9-9-9Z" fill="var(--rpg-gold)" /></>),
  helmet: (<><path d="M22 74q0-52 38-52t38 52Z" /><path d="M18 74h84v12H18Z" fill="var(--rpg-gold)" /><path d="M60 22v52M40 52h40" stroke="var(--rpg-paper)" fill="none" /></>),
  armor: (<><path d="M34 20 48 30h24l14-10 22 18-12 18-6-4v50H30V52l-6 4-12-18Z" /><path d="M48 30 60 52 72 30M60 52v50" stroke="var(--rpg-paper)" fill="none" /><path d="m60 62 7 7-7 7-7-7Z" fill="var(--rpg-gold)" /></>),
  wings: (<><path d="M58 58Q30 14 8 30q8 26 22 34-12 4-16 18 24 4 44-14Z" /><path d="M62 58q28-44 50-28-8 26-22 34 12 4 16 18-24 4-44-14Z" /><circle cx="60" cy="60" r="8" fill="var(--rpg-gold)" /></>),
  necklace: (<><path d="M28 22q32 60 64 0" fill="none" stroke="var(--rpg-gold)" strokeWidth="5" /><path d="m60 60 16 18-16 26-16-26Z" /><path d="m60 66 7 12-7 14-7-14Z" fill="var(--rpg-paper)" /></>),
  gloves: (<><path d="M36 106V56l-6-26q2-8 9-4l7 22V20q4-7 9 0v26-32q4-7 9 0v32-26q4-7 9 0v28l6-10q7-2 7 6L84 68v38Z" /><path d="M36 90h48" stroke="var(--rpg-gold)" strokeWidth="5" /></>),
  boots: (<><path d="M38 14h30v54l30 14q6 6 0 18H30l8-30Z" /><path d="M36 86h64M38 30h30" stroke="var(--rpg-gold)" strokeWidth="4" fill="none" /></>),
  ring: (<><circle cx="60" cy="68" r="30" fill="none" stroke="var(--rpg-gold)" strokeWidth="9" /><path d="m60 14 18 18-18 20-18-20Z" /><path d="m60 22 8 10-8 10-8-10Z" fill="var(--rpg-paper)" /></>),
};
export function ForgeArt({
  itemKey,
  classId,
  running,
  onComplete,
}: {
  itemKey: string;
  classId: string;
  running: boolean;
  onComplete: () => void;
}) {
  return (
    <div className="sky-forge-art" data-running={running}>
      <div className="sky-forge-weapon">
        <SkyItemArt itemKey={itemKey} classId={classId} />
      </div>
      <svg viewBox="0 0 320 210" aria-hidden="true">
        <defs>
          <linearGradient id="anvil-metal" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--rpg-line)" />
            <stop offset=".3" stopColor="var(--rpg-paper)" />
            <stop offset="1" stopColor="var(--rpg-ink)" />
          </linearGradient>
        </defs>
        <ellipse cx="164" cy="184" rx="117" ry="12" fill="var(--rpg-ink)" opacity=".35" />
        <path
          d="m80 164 9 21h142l12-21-10-18H91Z"
          fill="var(--rpg-panel)"
          stroke="var(--rpg-gold)"
          strokeWidth="3"
        />
        <path
          d="M44 95 91 101V84h156l34 11-32 17h-40l-14 40 36 7v12H94v-12l30-7-15-36H76Z"
          fill="url(#anvil-metal)"
          stroke="var(--rpg-ink)"
          strokeWidth="3"
        />
        <path d="M96 91h143M134 124h55" stroke="var(--rpg-paper)" strokeWidth="3" />
        <path d="m160 130 8 8-8 8-8-8Z" fill="var(--rpg-gold)" />
        <g className="sky-forge-hammer" onAnimationEnd={onComplete}>
          <path d="m205 56 18-34 8 5-16 34Z" fill="var(--rpg-gold)" />
          <path
            d="m183 50 20-26 40 31-19 25Z"
            fill="url(#anvil-metal)"
            stroke="var(--rpg-ink)"
            strokeWidth="3"
          />
          <path d="m189 49 33 25" stroke="var(--rpg-paper)" strokeWidth="3" />
        </g>
        <g className="sky-forge-sparks" stroke="var(--rpg-gold)" strokeWidth="3">
          {[
            [-35, -18],
            [-16, -31],
            [10, -29],
            [28, -17],
            [38, 0],
            [-40, 5],
          ].map(([x, y], i) => (
            <path key={i} d={`M190 86l${x} ${y}`} />
          ))}
        </g>
      </svg>
      <span className="sky-forge-caption">
        {running ? "Đang rèn · Chờ kết quả" : "ĐE RÈN THIÊN MẠCH"}
      </span>
    </div>
  );
}

const ZODIAC_ASSETS = { aries:ariesAsset,taurus:taurusAsset,gemini:geminiAsset,cancer:cancerAsset,leo:leoAsset,virgo:virgoAsset,libra:libraAsset,scorpio:scorpioAsset,sagittarius:sagittariusAsset,capricorn:capricornAsset,aquarius:aquariusAsset,pisces:piscesAsset };
