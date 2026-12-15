/** Client-safe presentation and shared progression rules. Rewards live in sky_action. */
export type SkyClass = 'vagrant' | 'mercenary' | 'acrobat' | 'magician';
export type SkyPose = { x: number; y: number; z: number; flying: boolean };
export type SkyBossAttack = { seq:number; kind:'leap'|'volley'|'zone'|'nova'; started_at:string; at:string; x:number; y:number; z:number; radius:number; resolved:boolean };
export type SkyDamageRank = { key:string; user_id:string|null; name:string; damage:number; is_bot:boolean };
export type SkyArena = { x:number; y:number; z:number; radius:number; height:number };
export type SkyHunter = { user_id:string; name:string; x:number; y:number; z:number; hp:number; level:number; class_id:SkyClass };
export type SkyMob = { id: string; name: string; kind: string; x: number; y: number; z: number; level: number; max_hp: number; hp: number; airborne: boolean; boss: boolean; respawn_at?: string; slam_at?: string | null; slam_x?: number; slam_z?: number; base_hp?:number; cycle?:number; participants?:number; burst_stage?:number; shield_until?:string|null; enraged?:boolean; owner_key?:string|null; owner_name?:string|null; owner_damage?:number; owner_changed_at?:string|null; server_now?:string; attack?:SkyBossAttack|null; top_damage?:SkyDamageRank[]; hunters?:SkyHunter[]; arena?:SkyArena; last_damage_at?:string|null; combat_timeout_ms?:number; damage_by_player?:Record<string,number>; state?:'idle'|'chase'|'return'; target_key?:string|null; target_name?:string|null; frenzy?:boolean };
export type SkyState = { user_id: string; level: number; xp: number; class_id: SkyClass; hp: number; penya: number; weapon_plus: number; mount_plus: number; kills: number; boss_kills: number; monsters: SkyMob[]; revision: number; equipped_weapon_id?:string|null; equipped_outfit_id?:string|null; equipped_weapon_key?:string|null; equipped_outfit_key?:string|null; equipment_attack?:number; starter_weapon_plus?:number; downed_at?:string|null; gear_stats?: import('./sky-equipment').GearStats; total_stats?: Partial<import('./equipment-stats').CharacterStats>; control_kind?: string|null; control_until?: string|null };
export type SkyReceipt = { player: SkyState; event?: string; damage?: number; reflected?:number; reflect_ratio?:number; critical?: boolean; target?: string; loot?: string; cost?: number; boss?:SkyMob; owner_change?:{changed:boolean;owner_name?:string|null}; pk_damage?:number; pk_target?:string; pk_target_name?:string; pk_victim_hp?:number; pk_taken?:number };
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
export function bossScaledHp(baseHp:number,participants:number) {return Math.round(baseHp*(1+0.65*Math.max(0,participants-1)));}
export function bossAttackProgress(attack:SkyBossAttack,now:number) {const start=Date.parse(attack.started_at),end=Date.parse(attack.at);if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return 0;return Math.max(0,Math.min(1,(end-now)/(end-start)));}
export const BOSS_ARENA_BLOCKED='Hãy vào Đấu trường Boss để gây sát thương';
/** Mirrors sky_boss_in_arena: a cylinder around the Boss spawn point. The server stays authoritative. */
export function inBossArena(arena:SkyArena|null|undefined,pose:Pick<SkyPose,'x'|'y'|'z'>) {return !!arena&&Math.hypot(pose.x-arena.x,pose.z-arena.z)<=arena.radius&&Math.abs(pose.y-arena.y)<=arena.height;}
/** Seconds left before an untouched Boss resets, or null when no fight is running. */
export function bossResetRemaining(mob:Pick<SkyMob,'last_damage_at'|'combat_timeout_ms'|'shield_until'>,now:number) {if(!mob.last_damage_at||mob.shield_until)return null;const end=Date.parse(mob.last_damage_at)+(mob.combat_timeout_ms??10000);return Number.isFinite(end)?Math.max(0,Math.ceil((end-now)/1000)):null;}
export const bossDamageOf=(mob:Pick<SkyMob,'damage_by_player'>|null|undefined,user:string)=>mob?.damage_by_player?.[`user:${user}`]??0;
/** A point just inside the arena next to the Boss, for the "enter arena" shortcut. */
export function arenaEntryPoint(arena:SkyArena,mob:Pick<SkyMob,'x'|'z'>) {const dx=arena.x-mob.x,dz=arena.z-mob.z,len=Math.hypot(dx,dz);return len<0.1?{x:arena.x,y:arena.y,z:arena.z+2.4}:{x:mob.x+dx/len*Math.min(2.4,len),y:arena.y,z:mob.z+dz/len*Math.min(2.4,len)};}
export const SKY_BOSS_ATTACK_NAMES={leap:'NHẢY BỔ',volley:'CHÙM ĐẠN PHÉP',zone:'VÙNG ĐỎ',nova:'SÓNG XUNG KÍCH'} as const;

/** Bound long pauses without making flight speed depend on frame rate. */
export const skyFrameDelta = (seconds:number) => Math.max(0,Math.min(seconds,0.25));
export const skyRespawnRemaining = (downedAt:string,now:number) => Math.max(0,Math.ceil((Date.parse(downedAt)+3000-now)/1000));

export function skyControl(state: Pick<SkyState,"control_kind"|"control_until"> | null | undefined, now:number) {
 const active=!!state?.control_until && Date.parse(state.control_until)>now;
 return { stunned:active&&state?.control_kind==="stun", slow:active&&state?.control_kind==="slow", speed:active?(state?.control_kind==="stun"?0:state?.control_kind==="slow"?0.5:1):1 };
}

export const skyPlayerMaxHp = (p:SkyState) => p.total_stats?.maxHp ?? skyMaxHp(p.level,p.class_id)+(p.gear_stats?.maxHp??0);


export type MonsterSkin = { body:string; belly:string; accent:string; cap:string; eye:string; glow:string };
const MONSTER_SKINS: Record<string,MonsterSkin> = {
 'aibatt-1':{body:'#5f86e0',belly:'#d7e6ff',accent:'#2f3f8f',cap:'#8fb4ff',eye:'#ffe14d',glow:'#ffd179'},
 'aibatt-2':{body:'#9a6fe0',belly:'#eadcff',accent:'#4a2f8f',cap:'#c9a4ff',eye:'#7dffb0',glow:'#ffd179'},
 'captain-aibatt':{body:'#3c4672',belly:'#aab4d8',accent:'#1c2140',cap:'#c2334f',eye:'#ff4a3d',glow:'#ffc94a'},
 'mushpang-1':{body:'#f7ecd6',belly:'#fff8e8',accent:'#8a5a6f',cap:'#e8588f',eye:'#ffd23d',glow:'#ffd179'},
 'mushpang-2':{body:'#e6e9c8',belly:'#f6f8e0',accent:'#3f5f44',cap:'#4f9b62',eye:'#ffe96b',glow:'#ffd179'},
 'giant-mushpang':{body:'#d9c8b0',belly:'#efe2cc',accent:'#3a1626',cap:'#8f1f3f',eye:'#ff3b30',glow:'#ff9a3d'},
 wyvern:{body:'#3f8f8a',belly:'#e9dfae',accent:'#1f4a4f',cap:'#7a4fc2',eye:'#ffb02e',glow:'#ffd179'},
};
/** Cosmetic colours per monster; unknown ids fall back to their family look. */
export function monsterSkin(mob:Pick<SkyMob,'id'|'kind'|'boss'>):MonsterSkin {
 return MONSTER_SKINS[mob.id]??MONSTER_SKINS[mob.boss?'giant-mushpang':mob.kind==='mushpang'?'mushpang-1':mob.kind==='wyvern'?'wyvern':'aibatt-1']!;
}
/** Where the Boss looks: the strike it is winding up first, then the hunter the server says it is chasing. */
export function bossFocus(mob:Pick<SkyMob,'attack'|'target_key'|'hunters'|'x'|'z'>,user:string,self:Pick<SkyPose,'x'|'z'>):{x:number;z:number}|null {
 if(mob.attack&&!mob.attack.resolved&&mob.attack.kind!=='nova')return {x:mob.attack.x,z:mob.attack.z};
 if(!mob.target_key)return null;
 if(mob.target_key===`user:${user}`)return self;
 const hunter=mob.hunters?.find(h=>`user:${h.user_id}`===mob.target_key);
 return hunter?{x:hunter.x,z:hunter.z}:null;
}
