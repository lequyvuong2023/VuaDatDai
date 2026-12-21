// ZodiacArmorBuilder.ts (v2 - Full 12 Constellations Unique Geometry & Procedural Hand-Painted Textures)
// Dựng hình 3D Chibi Anime (Three.js) riêng biệt cho 12 chòm sao:
// Đủ 7 món: Mũ/Sừng/Vương miện riêng + Giáp ngực/Vai/Áo choàng + Găng tay + Giày + Vũ khí (Đại kiếm / Búa chiến / Cung / Đinh ba) + Khiên biểu tượng + Cánh & Vòng ma pháp +8

import * as THREE from 'three';

export type ConstellationId =
  | 'aries' | 'taurus' | 'gemini' | 'cancer'
  | 'leo' | 'virgo' | 'libra' | 'scorpio'
  | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces';

export type EquipSlot =
  | 'helmet'
  | 'chestplate'
  | 'gauntlets'
  | 'boots'
  | 'main_weapon'
  | 'off_hand'
  | 'wings';

export interface EquippedAppearance {
  slots: Partial<Record<EquipSlot, ConstellationId>>;
  enhanceLevel: number;
}

export interface ZodiacVisualConfig {
  id: ConstellationId;
  nameVi: string;
  primaryArmor: string;
  secondaryTrim: string;
  gemGlow: string;
  auraColor: string;
  wingStart: string;
  wingEnd: string;
  hairColor: string;
  eyeColor: string;
  headgearStyle:
    | 'aries_ram_horns'
    | 'taurus_bull_horns'
    | 'gemini_twin_wings'
    | 'cancer_crab_claws'
    | 'leo_lion_crown'
    | 'virgo_valkyrie_wings'
    | 'libra_balance_scales'
    | 'scorpio_stinger_crest'
    | 'sagittarius_archer_plume'
    | 'capricorn_seagoat_horns'
    | 'aquarius_wave_tiara'
    | 'pisces_twin_fins';
  weaponStyle:
    | 'aries_flame_greatsword'
    | 'taurus_earth_warhammer'
    | 'gemini_twin_blade'
    | 'cancer_tidal_crescent'
    | 'leo_solar_greatsword'
    | 'virgo_star_rapier_blade'
    | 'libra_equilibrium_sword'
    | 'scorpio_venom_stinger_blade'
    | 'sagittarius_celestial_bow'
    | 'capricorn_abyssal_trident'
    | 'aquarius_astral_urn_blade'
    | 'pisces_ocean_twin_blade';
  wingStyle: 'angel_feathers' | 'flame_plumes' | 'crystal_leaves' | 'asymmetric_twin' | 'aqua_fins' | 'butterfly_astral' | 'scales_wings';
}

export const ZODIAC_CONFIGS: Record<ConstellationId, ZodiacVisualConfig> = {
  aries: {
    id: 'aries',
    nameVi: 'Bạch Dương',
    primaryArmor: '#b82525',
    secondaryTrim: '#f2b84b',
    gemGlow: '#ff4d2e',
    auraColor: '#ff6b35',
    wingStart: '#ff9d3b',
    wingEnd: '#ff3b1f',
    hairColor: '#e67e22',
    eyeColor: '#ff5722',
    headgearStyle: 'aries_ram_horns',
    weaponStyle: 'aries_flame_greatsword',
    wingStyle: 'flame_plumes',
  },
  taurus: {
    id: 'taurus',
    nameVi: 'Kim Ngưu',
    primaryArmor: '#287a4c',
    secondaryTrim: '#d9a441',
    gemGlow: '#39ff88',
    auraColor: '#2ee673',
    wingStart: '#7effa8',
    wingEnd: '#1f9e55',
    hairColor: '#8d6e63',
    eyeColor: '#2ecc71',
    headgearStyle: 'taurus_bull_horns',
    weaponStyle: 'taurus_earth_warhammer',
    wingStyle: 'crystal_leaves',
  },
  gemini: {
    id: 'gemini',
    nameVi: 'Song Tử',
    primaryArmor: '#a8c0e8',
    secondaryTrim: '#c792ea',
    gemGlow: '#b388ff',
    auraColor: '#82b1ff',
    wingStart: '#80d8ff',
    wingEnd: '#b388ff',
    hairColor: '#b3e5fc',
    eyeColor: '#00bcd4',
    headgearStyle: 'gemini_twin_wings',
    weaponStyle: 'gemini_twin_blade',
    wingStyle: 'asymmetric_twin',
  },
  cancer: {
    id: 'cancer',
    nameVi: 'Cự Giải',
    primaryArmor: '#dcebf7',
    secondaryTrim: '#8faec9',
    gemGlow: '#4df0ff',
    auraColor: '#66f3ff',
    wingStart: '#ffffff',
    wingEnd: '#4dd0e1',
    hairColor: '#80deea',
    eyeColor: '#00acc1',
    headgearStyle: 'cancer_crab_claws',
    weaponStyle: 'cancer_tidal_crescent',
    wingStyle: 'aqua_fins',
  },
  leo: {
    id: 'leo',
    nameVi: 'Sư Tử',
    primaryArmor: '#e08e1b',
    secondaryTrim: '#ffd54f',
    gemGlow: '#ffea00',
    auraColor: '#ffc400',
    wingStart: '#fff176',
    wingEnd: '#ff8f00',
    hairColor: '#ffb300',
    eyeColor: '#ff8f00',
    headgearStyle: 'leo_lion_crown',
    weaponStyle: 'leo_solar_greatsword',
    wingStyle: 'flame_plumes',
  },
  virgo: {
    id: 'virgo',
    nameVi: 'Xử Nữ',
    primaryArmor: '#f3f1fa',
    secondaryTrim: '#d4af37',
    gemGlow: '#b39ddb',
    auraColor: '#d1c4e9',
    wingStart: '#ffffff',
    wingEnd: '#b39ddb',
    hairColor: '#fff8e1',
    eyeColor: '#5c6bc0',
    headgearStyle: 'virgo_valkyrie_wings',
    weaponStyle: 'virgo_star_rapier_blade',
    wingStyle: 'angel_feathers',
  },
  libra: {
    id: 'libra',
    nameVi: 'Thiên Bình',
    primaryArmor: '#2a8c76',
    secondaryTrim: '#e0b14c',
    gemGlow: '#1de9b6',
    auraColor: '#64ffda',
    wingStart: '#a7ffeb',
    wingEnd: '#00bfa5',
    hairColor: '#4db6ac',
    eyeColor: '#00897b',
    headgearStyle: 'libra_balance_scales',
    weaponStyle: 'libra_equilibrium_sword',
    wingStyle: 'scales_wings',
  },
  scorpio: {
    id: 'scorpio',
    nameVi: 'Thiên Yết',
    primaryArmor: '#261b36',
    secondaryTrim: '#b08946',
    gemGlow: '#d500f9',
    auraColor: '#aa00ff',
    wingStart: '#ea80fc',
    wingEnd: '#6200ea',
    hairColor: '#4a148c',
    eyeColor: '#d500f9',
    headgearStyle: 'scorpio_stinger_crest',
    weaponStyle: 'scorpio_venom_stinger_blade',
    wingStyle: 'butterfly_astral',
  },
  sagittarius: {
    id: 'sagittarius',
    nameVi: 'Nhân Mã',
    primaryArmor: '#1f4e8c',
    secondaryTrim: '#e6b84c',
    gemGlow: '#40c4ff',
    auraColor: '#00b0ff',
    wingStart: '#80d8ff',
    wingEnd: '#1565c0',
    hairColor: '#1e88e5',
    eyeColor: '#0288d1',
    headgearStyle: 'sagittarius_archer_plume',
    weaponStyle: 'sagittarius_celestial_bow',
    wingStyle: 'angel_feathers',
  },
  capricorn: {
    id: 'capricorn',
    nameVi: 'Ma Kết',
    primaryArmor: '#1c4d4d',
    secondaryTrim: '#c9a14a',
    gemGlow: '#26ffd4',
    auraColor: '#1de9b6',
    wingStart: '#84ffff',
    wingEnd: '#00695c',
    hairColor: '#cfd8dc',
    eyeColor: '#00bfa5',
    headgearStyle: 'capricorn_seagoat_horns',
    weaponStyle: 'capricorn_abyssal_trident',
    wingStyle: 'aqua_fins',
  },
  aquarius: {
    id: 'aquarius',
    nameVi: 'Bảo Bình',
    primaryArmor: '#78b9d9',
    secondaryTrim: '#cfd8dc',
    gemGlow: '#00e5ff',
    auraColor: '#18ffff',
    wingStart: '#e0f7fa',
    wingEnd: '#0091ea',
    hairColor: '#81d4fa',
    eyeColor: '#00b0ff',
    headgearStyle: 'aquarius_wave_tiara',
    weaponStyle: 'aquarius_astral_urn_blade',
    wingStyle: 'angel_feathers',
  },
  pisces: {
    id: 'pisces',
    nameVi: 'Song Ngư',
    primaryArmor: '#7ec4b6',
    secondaryTrim: '#e8b482',
    gemGlow: '#64ffda',
    auraColor: '#a7ffeb',
    wingStart: '#ffd1dc',
    wingEnd: '#4dd0e1',
    hairColor: '#80cbc4',
    eyeColor: '#26a69a',
    headgearStyle: 'pisces_twin_fins',
    weaponStyle: 'pisces_ocean_twin_blade',
    wingStyle: 'aqua_fins',
  },
};

export class ZodiacArmorBuilder {
  private toonGradient: THREE.DataTexture;

  constructor() {
    this.toonGradient = this.createToonGradient();
  }

  public dispose(): void { this.toonGradient.dispose(); }

  private createToonGradient(): THREE.DataTexture {
    const colors = new Uint8Array([
      90, 90, 108, 255,
      160, 160, 178, 255,
      222, 222, 235, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  private makeToonMat(colorHex: string, emissiveHex?: string, emissiveIntensity = 0): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color: new THREE.Color(colorHex),
      gradientMap: this.toonGradient,
      emissive: emissiveHex ? new THREE.Color(emissiveHex) : new THREE.Color('#000000'),
      emissiveIntensity,
    });
  }

  private addOutline(mesh: THREE.Mesh, scale = 1.035): void {
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0x15131e,
      side: THREE.BackSide,
    });
    const outline = new THREE.Mesh(mesh.geometry, outlineMat);
    outline.scale.setScalar(scale);
    mesh.add(outline);
  }

  /**
   * Tạo Texture vẽ tay (Procedural Hand-Painted) cho chòm sao & rune trên khiên / áo choàng / lưỡi kiếm
   */
  private createConstellationTexture(cfg: ZodiacVisualConfig, mode: 'shield' | 'rune_blade' | 'magic_circle'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (mode === 'shield') {
      ctx.fillStyle = cfg.primaryArmor;
      ctx.fillRect(0, 0, 512, 512);

      // Viền kim loại
      ctx.strokeStyle = cfg.secondaryTrim;
      ctx.lineWidth = 28;
      ctx.strokeRect(14, 14, 484, 484);

      // Vẽ chòm sao & ngôi sao phát sáng ở tâm khiên
      ctx.strokeStyle = cfg.gemGlow;
      ctx.shadowColor = cfg.gemGlow;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(150, 180);
      ctx.lineTo(256, 130);
      ctx.lineTo(362, 190);
      ctx.lineTo(310, 340);
      ctx.lineTo(200, 330);
      ctx.closePath();
      ctx.stroke();

      // Các điểm sao
      const stars = [
        [150, 180],
        [256, 130],
        [362, 190],
        [310, 340],
        [200, 330],
        [256, 240],
      ];
      ctx.fillStyle = '#ffffff';
      for (const [sx, sy] of stars) {
        ctx.beginPath();
        ctx.arc(sx ?? 0, sy ?? 0, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'rune_blade') {
      ctx.fillStyle = cfg.gemGlow;
      ctx.fillRect(0, 0, 512, 512);

      // Sống kiếm kim loại ở giữa & chữ Rune phát sáng
      ctx.fillStyle = cfg.secondaryTrim;
      ctx.fillRect(226, 0, 60, 512);

      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = cfg.auraColor;
      ctx.shadowBlur = 20;
      ctx.lineWidth = 8;
      for (let y = 50; y < 470; y += 60) {
        ctx.beginPath();
        ctx.moveTo(235, y);
        ctx.lineTo(277, y + 25);
        ctx.lineTo(240, y + 45);
        ctx.stroke();
      }
    } else {
      // Vòng tròn ma pháp dưới chân +8
      ctx.clearRect(0, 0, 512, 512);
      ctx.strokeStyle = cfg.auraColor;
      ctx.shadowColor = cfg.auraColor;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(256, 256, 225, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(256, 256, 185, 0, Math.PI * 2);
      ctx.stroke();

      // Ngôi sao 12 đỉnh Hoàng Đạo
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const r = i % 2 === 0 ? 185 : 105;
        const angle = (i * Math.PI) / 12;
        const x = 256 + Math.cos(angle) * r;
        const y = 256 + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  public buildHelmet(id: ConstellationId): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const group = new THREE.Group();
    const armorMat = this.makeToonMat(cfg.primaryArmor);
    const trimMat = this.makeToonMat(cfg.secondaryTrim);
    const gemMat = this.makeToonMat(cfg.gemGlow, cfg.gemGlow, 1.6);

    // Mũ giáp
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), armorMat);
    dome.position.y = 0.04;
    this.addOutline(dome, 1.03);
    group.add(dome);

    // Vương miện trán + Ngọc tinh tú 4 cánh
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.26, 4), trimMat);
    crown.position.set(0, 0.26, 0.42);
    crown.rotation.x = -0.2;
    this.addOutline(crown, 1.05);
    group.add(crown);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), gemMat);
    gem.position.set(0, 0.23, 0.47);
    gem.scale.set(0.8, 1.35, 0.5);
    group.add(gem);

    // Tạo hình đặc trưng riêng cho từng chòm sao trên mũ
    if (cfg.headgearStyle === 'scorpio_stinger_crest') {
      // Đuôi bọ cạp cong vút trên đỉnh mũ Thiên Yết
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.07 - i * 0.008, 10, 10), armorMat);
        seg.position.set(0, 0.48 + i * 0.09, -0.05 + Math.sin(i * 0.6) * 0.16);
        this.addOutline(seg, 1.05);
        group.add(seg);
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8), gemMat);
      tip.position.set(0, 0.90, 0.15);
      tip.rotation.x = 1.1;
      group.add(tip);
    }

    [-1, 1].forEach((side) => {
      switch (cfg.headgearStyle) {
        case 'aries_ram_horns':
        case 'capricorn_seagoat_horns': {
          const horn = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.058, 10, 20, Math.PI * 1.4), trimMat);
          horn.position.set(side * 0.44, 0.14, -0.02);
          horn.rotation.y = side * 1.25;
          this.addOutline(horn, 1.05);
          group.add(horn);
          break;
        }
        case 'taurus_bull_horns': {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 12), trimMat);
          horn.position.set(side * 0.47, 0.28, 0.05);
          horn.rotation.z = -side * 0.65;
          this.addOutline(horn, 1.05);
          group.add(horn);
          break;
        }
        case 'cancer_crab_claws': {
          const claw = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 16, Math.PI * 1.1), trimMat);
          claw.position.set(side * 0.44, 0.24, 0.1);
          claw.rotation.z = side * 0.5;
          this.addOutline(claw, 1.05);
          group.add(claw);
          break;
        }
        case 'leo_lion_crown': {
          for (let k = 0; k < 3; k++) {
            const maneSpike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), trimMat);
            maneSpike.position.set(side * (0.45 - k * 0.04), 0.26 - k * 0.12, -0.06);
            maneSpike.rotation.z = -side * (0.5 + k * 0.25);
            this.addOutline(maneSpike, 1.05);
            group.add(maneSpike);
          }
          break;
        }
        case 'libra_balance_scales': {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.03), trimMat);
          beam.position.set(side * 0.48, 0.28, 0);
          const pan = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.06, 12), gemMat);
          pan.position.set(side * 0.56, 0.18, 0);
          pan.rotation.x = Math.PI;
          group.add(beam, pan);
          break;
        }
        default: {
          // Cánh tai thiên thần / vây thủy tinh cho Song Tử, Xử Nữ, Nhân Mã, Bảo Bình, Song Ngư
          const earWing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.19), trimMat);
          earWing.position.set(side * 0.45, 0.22, -0.05);
          earWing.rotation.z = -side * 0.35;
          earWing.rotation.y = -side * 0.3;
          this.addOutline(earWing, 1.05);
          group.add(earWing);
          break;
        }
      }
    });

    return group;
  }

  public buildChestplate(id: ConstellationId): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const group = new THREE.Group();
    const armorMat = this.makeToonMat(cfg.primaryArmor);
    const trimMat = this.makeToonMat(cfg.secondaryTrim);
    const gemMat = this.makeToonMat(cfg.gemGlow, cfg.gemGlow, 1.6);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.52, 16), armorMat);
    this.addOutline(torso, 1.04);
    group.add(torso);

    // Đai lưng hoàng kim
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.09, 16), trimMat);
    belt.position.y = -0.21;
    this.addOutline(belt, 1.04);
    group.add(belt);

    // Viên ngọc bảo thạch tinh tú đính giữa ngực
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), gemMat);
    chestGem.position.set(0, 0.08, 0.31);
    chestGem.scale.set(1, 1.35, 0.5);
    group.add(chestGem);

    // Giáp vai (Pauldrons)
    [-1, 1].forEach((side) => {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), armorMat);
      pauldron.position.set(side * 0.38, 0.18, 0);
      pauldron.rotation.z = -side * 0.45;
      this.addOutline(pauldron, 1.05);
      group.add(pauldron);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 8, 20), trimMat);
      rim.position.set(side * 0.38, 0.16, 0);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.y = -side * 0.45;
      group.add(rim);
    });

    // Áo choàng tinh tú sau lưng
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.04), armorMat);
    cape.position.set(0, -0.14, -0.25);
    cape.rotation.x = 0.18;
    this.addOutline(cape, 1.03);
    group.add(cape);

    return group;
  }

  public buildGauntlets(id: ConstellationId): { left: THREE.Group; right: THREE.Group } {
    const cfg = ZODIAC_CONFIGS[id];
    const armorMat = this.makeToonMat(cfg.primaryArmor);
    const trimMat = this.makeToonMat(cfg.secondaryTrim);
    const gemMat = this.makeToonMat(cfg.gemGlow, cfg.gemGlow, 1.2);

    const makeHand = () => {
      const g = new THREE.Group();
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.28, 12), armorMat);
      this.addOutline(bracer, 1.05);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.12;
      const knuckleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), gemMat);
      knuckleGem.position.set(0, 0, 0.10);
      g.add(bracer, cuff, knuckleGem);
      return g;
    };

    return { left: makeHand(), right: makeHand() };
  }

  public buildBoots(id: ConstellationId): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const group = new THREE.Group();
    const armorMat = this.makeToonMat(cfg.primaryArmor);
    const trimMat = this.makeToonMat(cfg.secondaryTrim);

    [-1, 1].forEach((side) => {
      const leg = new THREE.Group();
      leg.position.x = side * 0.17;

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.36, 12), armorMat);
      this.addOutline(shin, 1.05);

      const kneeGuard = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), trimMat);
      kneeGuard.position.set(0, 0.14, 0.11);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.28), trimMat);
      foot.position.set(0, -0.16, 0.05);
      this.addOutline(foot, 1.05);

      leg.add(shin, kneeGuard, foot);
      group.add(leg);
    });

    return group;
  }

  public buildPrimaryWeapon(id: ConstellationId, enhanceLevel: number, variant: 'blade'|'bow'|'staff' = 'blade'): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const weapon = new THREE.Group();
    const trimMat = this.makeToonMat(cfg.secondaryTrim);
    const runeTex = this.createConstellationTexture(cfg, 'rune_blade');
    const bladeMat = new THREE.MeshToonMaterial({
      map: runeTex,
      gradientMap: this.toonGradient,
      emissive: new THREE.Color(cfg.auraColor),
      emissiveIntensity: enhanceLevel >= 8 ? 1.35 : 0.35,
    });
    const glowMat = this.makeToonMat(cfg.gemGlow, cfg.gemGlow, 1.8);

    if (variant === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.035,1.4,10),trimMat); shaft.position.y=0.45;
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.2,0.035,8,24,Math.PI*1.7),trimMat); crown.position.y=1.12;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14),glowMat); gem.position.y=1.12;
      weapon.add(shaft,crown,gem);
    } else if (variant === 'bow') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55,0.032,8,24,Math.PI),trimMat); arc.rotation.z=-Math.PI/2;
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.006,1.1,6),glowMat);
      weapon.add(arc,string);
    } else if (cfg.weaponStyle === 'taurus_earth_warhammer') {
      // Búa Chiến Địa Tâm cho Kim Ngưu
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 10), trimMat);
      shaft.position.y = 0.45;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.28), trimMat);
      head.position.y = 0.95;
      this.addOutline(head, 1.04);
      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), glowMat);
      coreGem.position.set(0, 0.95, 0.15);
      weapon.add(shaft, head, coreGem);
    } else if (cfg.weaponStyle === 'sagittarius_celestial_bow') {
      // Cung Tinh Tú & Mũi tên ánh sáng cho Nhân Mã
      const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.032, 8, 24, Math.PI), trimMat);
      bowArc.rotation.z = -Math.PI / 2;
      bowArc.position.set(0, 0.35, 0.25);
      this.addOutline(bowArc, 1.04);

      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.95, 8), glowMat);
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.35, 0.35);
      weapon.add(bowArc, arrow);
    } else if (cfg.weaponStyle === 'capricorn_abyssal_trident') {
      // Đinh Ba Hải Dương Sơn Dương cho Ma Kết
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.2, 10), trimMat);
      shaft.position.y = 0.48;
      const centerProng = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 6), glowMat);
      centerProng.position.y = 1.15;
      weapon.add(shaft, centerProng);
      [-1, 1].forEach((side) => {
        const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.32, 6), glowMat);
        sideProng.position.set(side * 0.13, 1.08, 0);
        sideProng.rotation.z = -side * 0.2;
        weapon.add(sideProng);
      });
    } else {
      // Đại Kiếm Rune +8 (Bạch Dương, Song Tử, Cự Giải, Sư Tử, Xử Nữ, Thiên Bình, Thiên Yết, Bảo Bình, Song Ngư)
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 10), trimMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.085), trimMat);
      guard.position.y = 0.16;
      this.addOutline(guard, 1.05);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), glowMat);
      gem.position.set(0, 0.16, 0.055);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.19, 1.08, 0.035), bladeMat);
      blade.position.y = 0.74;
      this.addOutline(blade, 1.04);

      weapon.add(hilt, guard, gem, blade);
    }

    weapon.rotation.x = Math.PI / 2.3;
    weapon.position.set(0, -0.05, 0.18);
    return weapon;
  }

  public buildShield(id: ConstellationId): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const shield = new THREE.Group();
    const shieldTex = this.createConstellationTexture(cfg, 'shield');
    const bodyMat = new THREE.MeshToonMaterial({
      map: shieldTex,
      gradientMap: this.toonGradient,
    });
    const trimMat = this.makeToonMat(cfg.secondaryTrim);
    const gemMat = this.makeToonMat(cfg.gemGlow, cfg.gemGlow, 1.4);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.18, 0.56, 6), bodyMat);
    plate.scale.set(1, 1, 0.22);
    this.addOutline(plate, 1.05);

    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), gemMat);
    emblem.position.z = 0.08;
    emblem.scale.set(1, 1.3, 0.4);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.026, 6, 6), trimMat);
    rim.position.z = 0.05;

    shield.add(plate, emblem, rim);
    shield.position.set(-0.12, -0.05, 0.05);
    shield.rotation.y = -Math.PI / 2;
    return shield;
  }

  public buildWings(id: ConstellationId): THREE.Group {
    const cfg = ZODIAC_CONFIGS[id];
    const wingsGroup = new THREE.Group();

    [-1, 1].forEach((side) => {
      const wingPivot = new THREE.Group();
      wingPivot.name = side === -1 ? 'leftWing' : 'rightWing';

      // Riêng Song Tử (Gemini) cánh trái xanh tinh tú, cánh phải tím huyền ảo
      const startCol = cfg.wingStyle === 'asymmetric_twin' && side === 1 ? '#e1bee7' : cfg.wingStart;
      const endCol = cfg.wingStyle === 'asymmetric_twin' && side === 1 ? '#8e24aa' : cfg.wingEnd;

      const wingMat = new THREE.MeshToonMaterial({
        color: new THREE.Color(startCol),
        emissive: new THREE.Color(endCol),
        emissiveIntensity: 1.25,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });

      const layers = cfg.wingStyle === 'butterfly_astral' ? 2 : 4;
      for (let i = 0; i < layers; i++) {
        const w = cfg.wingStyle === 'butterfly_astral' ? 0.48 : 0.56 - i * 0.07;
        const h = cfg.wingStyle === 'butterfly_astral' ? 0.28 : 0.11;
        const feather = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), wingMat);
        feather.position.set(side * (0.34 - i * 0.03), 0.18 - i * 0.12, -0.02 * i);
        feather.rotation.z = side * (0.36 - i * 0.18);
        wingPivot.add(feather);
      }

      wingsGroup.add(wingPivot);
    });

    return wingsGroup;
  }
}
