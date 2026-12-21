import { ZodiacPiece } from "./zodiac-piece";
import { zodiacId, type ZodiacAppearance } from "@/lib/zodiac";
import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { RotateCcw, RotateCw } from "lucide-react";
import type { Look } from "@/lib/fashion";
import type { SkyState } from "@/lib/sky-rpg";
import { Chibi } from "./chibi";
import { SkyShield, SkyWeapon } from "./sky-equipment";

function PreviewCamera() {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  useEffect(()=>{
    if(!import.meta.env.DEV)return;
    const dev = window as Window & {__zodiacPreview?: typeof scene};
    dev.__zodiacPreview=scene;
    return()=>{if(dev.__zodiacPreview===scene)delete dev.__zodiacPreview;};
  },[scene]);
  useEffect(() => {
    camera.lookAt(0, 0.2, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

/** A lightweight live paper-doll: exactly the same Chibi and gear sockets used in the world. */
export function SkyCharacterPreview({ look, player, appearance }: { look: Look; player: SkyState; appearance?: ZodiacAppearance }) {
  const [rotation, setRotation] = useState(0);
  return (
    <div className="sky-character-preview" aria-label="Xem trước nhân vật đang mặc trang bị">
      <Canvas
        dpr={1}
        camera={{ position: [0, 0.25, 0.86], fov: 38, near: 0.01 }}
        gl={{ antialias: true, powerPreference: "low-power" }}
      >
        <PreviewCamera />
        <ambientLight intensity={1.8} />
        <hemisphereLight args={["#fff8ee", "#745d98", 1.5]} />
        <directionalLight position={[1.5, 3, 2]} intensity={2.2} />
        <group rotation={[0, rotation, 0]} position={[0, -0.025, 0]}>
          <Chibi
            look={look}
            zodiacAppearance={appearance ?? player.gear_stats?.appearance ?? {}}
            bossOutfit={player.equipped_outfit_key === "giant-regalia"}
            rightHand={
              <SkyWeapon
                classId={player.class_id}
                plus={player.weapon_plus}
                itemKey={player.equipped_weapon_key ?? null}
              />
            }
            leftHand={zodiacId((appearance ?? player.gear_stats?.appearance)?.offhand) ? <ZodiacPiece itemKey={(appearance ?? player.gear_stats?.appearance)?.offhand} part="offhand"/> : player.class_id === "mercenary" ? <SkyShield /> : null}
          />
        </group>
      </Canvas>
      <div className="sky-preview-rotate">
        <button aria-label="Xoay nhân vật sang trái" onClick={() => setRotation((value) => value - Math.PI / 4)}>
          <RotateCcw size={16} />
        </button>
        <button aria-label="Xoay nhân vật sang phải" onClick={() => setRotation((value) => value + Math.PI / 4)}>
          <RotateCw size={16} />
        </button>
      </div>
    </div>
  );
}
