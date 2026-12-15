/** Client-safe presentation and shared progression rules. Rewards live in sky_action. */
export type SkyClass = 'vagrant' | 'mercenary' | 'acrobat' | 'magician';
export type SkyPose = { x: number; y: number; z: number; flying: boolean };
export type SkyMob = { id: string; name: string; kind: string; x: number; y: number; z: number; level: number; max_hp: number; hp: number; airborne: boolean; boss: boolean; respawn_at?: string; slam_at?: string | null; slam_x?: number; slam_z?: number };
export type SkyState = { user_id: string; level: number; xp: number; class_id: SkyClass; hp: number; penya: number; weapon_plus: number; mount_plus: number; kills: number; boss_kills: number; monsters: SkyMob[]; revision: number; equipped_weapon_id?:string|null; equipped_outfit_id?:string|null; equipped_weapon_key?:string|null; equipped_outfit_key?:string|null; equipment_attack?:number; starter_weapon_plus?:number };
export type SkyReceipt = { player: SkyState; event?: string; damage?: number; critical?: boolean; target?: string; loot?: string; cost?: number };
export const SKY_CLASSES: { id: SkyClass; name: string; icon: string; identity: string; skills: readonly string[] }[] = [
 { id:'vagrant',name:'Tập sự',icon:'⚔',identity:'Khám phá và luyện tập tới cấp 5',skills:['Đánh thường','Trọng kích','Quét kiếm','Hồi phục'] },
 { id:'mercenary',name:'Kiếm sĩ',icon:'🛡',identity:'Kiếm & khiên · cận chiến · đỡ đòn',skills:['Chém kiếm','Trọng kiếm','Lốc kiếm','Khiên hồi phục'] },
 { id:'acrobat',name:'Xạ thủ',icon:'🏹',identity:'Cung · tầm xa · bắn nhanh',skills:['Bắn tên','Xuyên tâm','Mưa tên','Lướt hồi phục'] },
 { id:'magician',name:'Pháp sư',icon:'✦',identity:'Trượng · tầm xa · phép diện rộng',skills:['Ma cầu','Hỏa cầu','Bão sấm','Hồi mana & máu'] },
];
export const SKY_ISLANDS = [
 { name:'Đảo Mầm Sống',x:-6,y:9,z:1,radius:4.5 },
 { name:'Đảo Gió',x:4,y:17,z:-6,radius:3.6 },
 { name:'Đảo Nấm Khổng Lồ',x:9,y:25,z:6,radius:4.8 },
] as const;
export const SKY_SKILL_COOLDOWNS = [800,2400,4500,9000] as const;
export const MYTHIC_DROP_CHANCE = 0.001;
export const xpForLevel = (level:number) => level * 80;
export const skyMaxHp = (level:number,classId:SkyClass) => 120+level*20+(classId==='mercenary'?60:0);
export const upgradeCost = (plus:number) => 120*(plus+1)*(plus+1);
export const flightSpeed = (plus:number) => 5.5*(1+Math.max(0,Math.min(10,plus))*0.08);
export const weaponAura = (plus:number) => plus>=10?'gold':plus>=6?'purple':plus>=3?'blue':null;
export function islandFloor(x:number,z:number,y:number) { let floor=0;for(const i of SKY_ISLANDS)if(Math.hypot(x-i.x,z-i.z)<i.radius && y>=i.y-0.25)floor=Math.max(floor,i.y);return floor; }
export function canHit(classId:SkyClass,pose:SkyPose,mob:SkyMob) {return mob.hp>0 && (!mob.airborne||pose.flying) && Math.hypot(pose.x-mob.x,pose.y-mob.y,pose.z-mob.z)<=(classId==='magician'?9:classId==='acrobat'?8:2.8);}
export function mythicRoll(roll:number) {return roll>=0 && roll<MYTHIC_DROP_CHANCE;}

/** Bound long pauses without making flight speed depend on frame rate. */
export const skyFrameDelta = (seconds:number) => Math.max(0,Math.min(seconds,0.25));
