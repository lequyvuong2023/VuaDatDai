import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { forgeChance, forgeStones, forgeNext, equipmentStats, canEquip } from "@/lib/sky-equipment";
let db: PGlite;
const uid = "00000000-0000-0000-0000-000000000001",
  other = "00000000-0000-0000-0000-000000000002";
const id = (n: number) => `10000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;CREATE TABLE profiles(id uuid PRIMARY KEY);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN END $$;INSERT INTO profiles VALUES('${uid}'),('${other}');`,
  );
  await db.exec(readFileSync("db/sky-rpg.sql", "utf8"));
  await db.exec(readFileSync("db/sky-forge.sql", "utf8"));
  await db.exec(
    `select set_config('request.jwt.claim.sub','${uid}',false);select sky_action('load');`,
  );
}, 30000);
afterAll(async () => {
  await db.close();
});
async function q(sql: string, params: unknown[] = []) {
  return (await db.query<{ r: any }>(sql, params)).rows[0]?.r;
}
async function forge(plus: number, request: number, item: string | null = null, target = "weapon") {
  return q("select sky_forge($1,$2,$3,$4) r", [target, plus, item, id(request)]);
}
async function material(n: number, locked = false, owner = uid) {
  await db.query(
    `insert into sky_items(id,owner_id,item_key,name,rarity,source,locked) values($1,$2,'giant-stone','Đá Rèn','rare','test',$3)`,
    [id(n), owner, locked],
  );
}
describe.sequential("Rèn điện thoại: tiền, vật liệu và quyền sở hữu thật", () => {
  it("bảng tỷ lệ và vật liệu TypeScript khớp SQL ở cả 10 cấp", async () => {
    for (let plus = 0; plus < 10; plus++) {
      expect(await q("select sky_forge_chance($1) r", [plus])).toBe(forgeChance(plus));
      expect(await q("select sky_forge_stones($1) r", [plus])).toBe(forgeStones(plus));
    }
    expect(forgeChance(10)).toBe(0);
  });
  it("mốc +1 đến +3 chắc chắn, không cần đá và trừ đúng tiền", async () => {
    await db.exec(`update sky_players set penya=10000 where user_id='${uid}'`);
    let coins = 10000;
    for (let plus = 0; plus < 3; plus++) {
      coins -= 120 * (plus + 1) ** 2;
      const r = await forge(plus, plus);
      expect(r.success).toBe(true);
      expect(r.player.weapon_plus).toBe(plus + 1);
      expect(r.player.penya).toBe(coins);
      expect(r.stones).toBe(0);
    }
  });
  it("thiếu vật liệu không mất tiền hay cấp", async () => {
    const before = await q(`select to_jsonb(p) r from sky_players p where user_id='${uid}'`);
    await expect(forge(3, 10)).rejects.toThrow("Không đủ Đá");
    const after = await q(`select to_jsonb(p) r from sky_players p where user_id='${uid}'`);
    expect(after).toEqual(before);
  });
  it("đá khóa và đá người khác không được tiêu hao", async () => {
    await material(30, true);
    await material(31, false, other);
    await expect(forge(3, 11)).rejects.toThrow("Không đủ Đá");
    expect(await q(`select count(*)::int r from sky_items where consumed_at is not null`)).toBe(0);
  });
  it("xịt từ +4 mất một đá, mất Penya và giảm một cấp", async () => {
    await material(32);
    await db.exec("select setseed(0)");
    const roll = await q("select random() r");
    expect(roll).toBeGreaterThanOrEqual(0.7);
    await db.exec("select setseed(0)");
    const before = await q(`select penya r from sky_players where user_id='${uid}'`);
    const r = await forge(3, 12);
    expect(r.success).toBe(false);
    expect(r.player.weapon_plus).toBe(2);
    expect(r.player.penya).toBe(before - 1920);
    expect(r.stones).toBe(1);
    expect(await q(`select consumed_at is not null r from sky_items where id='${id(32)}'`)).toBe(
      true,
    );
  });
  it("gửi lại cùng lượt rèn không trừ thêm tiền hay đá", async () => {
    const r = await forge(3, 12),
      again = await forge(3, 12);
    expect(again).toEqual(r);
    expect(await q(`select penya r from sky_players where user_id='${uid}'`)).toBe(r.player.penya);
    await expect(forge(2, 12)).rejects.toThrow("đã dùng");
  });
  it("dữ liệu cũ không được rèn thêm và đường nâng cũ bị đóng", async () => {
    await expect(forge(3, 13)).rejects.toThrow("đã thay đổi");
    await expect(q(`select sky_action('upgrade','weapon') r`)).rejects.toThrow("Lò rèn mới");
  });
  it("thiếu tiền không mất đá và mốc +10 không thể rèn", async () => {
    await db.exec(`update sky_players set penya=0,weapon_plus=3 where user_id='${uid}'`);
    await material(33);
    await expect(forge(3, 14)).rejects.toThrow("Không đủ Penya");
    expect(await q(`select consumed_at is null r from sky_items where id='${id(33)}'`)).toBe(true);
    await db.exec(`update sky_players set weapon_plus=10 where user_id='${uid}'`);
    await expect(forge(10, 15)).rejects.toThrow("+10");
  });
  it("đồ đúng chủ và đúng nghề mới mặc được, không mặc đá", async () => {
    await db.exec(
      `insert into sky_items(id,owner_id,item_key,name,rarity,source,upgrade_plus) values('${id(40)}','${uid}','giant-blade','Kiếm','epic','test',4),('${id(41)}','${other}','mythic-blade','Thần khí','mythic','test',0);update sky_players set class_id='magician',starter_weapon_plus=2 where user_id='${uid}'`,
    );
    await expect(q(`select sky_equipment_action('equip','${id(40)}') r`)).rejects.toThrow(
      "đúng nghề",
    );
    await expect(q(`select sky_equipment_action('equip','${id(41)}') r`)).rejects.toThrow(
      "Không sở hữu",
    );
    await expect(q(`select sky_equipment_action('equip','${id(33)}') r`)).rejects.toThrow(
      "Không thể",
    );
    await db.exec(`update sky_players set class_id='mercenary' where user_id='${uid}'`);
    const r = await q(`select sky_equipment_action('equip','${id(40)}') r`);
    expect(r.player).toMatchObject({
      equipped_weapon_id: id(40),
      equipped_weapon_key: "giant-blade",
      weapon_plus: 4,
      equipment_attack: 30,
    });
  });
  it("mặc/tháo giữ cấp riêng từng món và chỉ số tăng thật khi đánh", async () => {
    const p = await q(`select to_jsonb(p) r from sky_players p where user_id='${uid}'`);
    expect(equipmentStats(p).attack).toBe(22 + p.level * 6 + 4 * 9 + 30);
    const r = await q(`select sky_equipment_action('unequip',null,'weapon') r`);
    expect(r.player).toMatchObject({
      weapon_plus: 2,
      equipment_attack: 0,
      equipped_weapon_id: null,
    });
    expect(await q(`select upgrade_plus r from sky_items where id='${id(40)}'`)).toBe(4);
    await db.exec(
      `update sky_players set level=1,weapon_plus=0,equipment_attack=30,cooldowns='{}' where user_id='${uid}'`,
    );
    await db.exec("select setseed(0)");
    const hit = await q(`select sky_action('attack','aibatt-2',1,-8,9,0,false) r`);
    expect(hit.damage).toBe(58);
  });
  it("kho chỉ thấy đồ chưa dùng của chính mình và đếm đá chưa khóa", async () => {
    const r = await q("select sky_inventory() r");
    expect(r.items.some((i: any) => i.id === id(32) || i.id === id(31))).toBe(false);
    expect(r.stones).toBe(1);
    expect(r.catalog.length).toBe(9);
  });
  it("phân trang không mất đồ có cùng thời điểm", async () => {
    for (let n = 100; n < 139; n++) await material(n);
    const first = await q("select sky_inventory() r");
    expect(first.items.length).toBe(32);
    expect(first.has_more).toBe(true);
    const second = await q("select sky_inventory($1) r", [first.items.at(-1).id]);
    const ids = [...first.items, ...second.items].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(second.has_more).toBe(false);
  });
  it("rèn món đang cầm giữ cấp riêng, chống đổi món giữa lúc xác nhận", async () => {
    await db.exec(
      `update sky_players set penya=100000,weapon_plus=4,equipped_weapon_id='${id(40)}',equipped_weapon_key='giant-blade',equipment_attack=30 where user_id='${uid}'`,
    );
    await expect(forge(4, 200, null)).rejects.toThrow("đã thay đổi");
    await db.exec("select setseed(0)");
    const r = await forge(4, 201, id(40));
    expect(r.success).toBe(false);
    expect(r.player.weapon_plus).toBe(3);
    expect(await q(`select upgrade_plus r from sky_items where id='${id(40)}'`)).toBe(3);
    expect(r.player.starter_weapon_plus).toBe(2);
  });
  it("rèn +10 thất bại mất ba đá, tụt từ +9 xuống +8", async () => {
    await db.exec(`update sky_players set mount_plus=9,penya=100000 where user_id='${uid}'`);
    await db.exec("select setseed(0)");
    const r = await forge(9, 202, null, "mount");
    expect(r.success).toBe(false);
    expect(r.player.mount_plus).toBe(8);
    expect(r.stones).toBe(3);
    expect(r.cost).toBe(12000);
  });
  it("ngoại hình mặc và tháo không thay đổi lực chiến", async () => {
    await db.exec(
      `insert into sky_items(id,owner_id,item_key,name,rarity,source) values('${id(203)}','${uid}','giant-regalia','Áo choàng','epic','test')`,
    );
    const before = await q(`select to_jsonb(p) r from sky_players p where user_id='${uid}'`);
    const r = await q(`select sky_equipment_action('equip','${id(203)}') r`);
    expect(r.player.equipped_outfit_key).toBe("giant-regalia");
    expect(equipmentStats(r.player)).toEqual(equipmentStats(before));
    const off = await q(`select sky_equipment_action('unequip',null,'outfit') r`);
    expect(off.player.equipped_outfit_key).toBeNull();
  });
  it("Boss vẫn rơi đá thật và danh mục rơi vũ khí có nhiều nghề", async () => {
    await db.exec(
      `update sky_players set level=8,cooldowns='{}',hp=340,monsters=jsonb_set(monsters,'{6,hp}','1') where user_id='${uid}'`,
    );
    await q(`select sky_action('attack','giant-mushpang',1,9,25,6,false) r`);
    expect(
      await q(
        `select count(*)::int r from sky_items where owner_id='${uid}' and source='giant-mushpang' and item_key='giant-stone'`,
      ),
    ).toBe(1);
    expect(
      await q(
        `select count(distinct class_id)::int r from sky_equipment_catalog where slot='weapon' and class_id<>'any'`,
      ),
    ).toBe(3);
  });
  it("không đăng nhập không thể rèn hay đọc kho", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await expect(forge(3, 204, id(40))).rejects.toThrow("đăng nhập");
    await expect(q("select sky_inventory() r")).rejects.toThrow("đăng nhập");
    await db.exec(`select set_config('request.jwt.claim.sub','${uid}',false)`);
  });
  it("người chơi không sửa tiền, khóa đồ hay tự cấp trang bị bằng bảng", async () => {
    await db.exec("set role authenticated");
    await expect(
      db.exec(`update sky_items set locked=false where owner_id='${uid}'`),
    ).rejects.toThrow("permission denied");
    await expect(
      db.exec(`update sky_players set equipment_attack=900 where user_id='${uid}'`),
    ).rejects.toThrow("permission denied");
    await db.exec("reset role");
  });
});
describe("Chỉ số và quy tắc hiển thị", () => {
  it("xịt tụt một cấp, thành công tăng một cấp", () => {
    expect(forgeNext(3, false)).toBe(2);
    expect(forgeNext(3, true)).toBe(4);
  });
  it("skin không tạo thêm lực chiến", () => {
    const c = {
      item_key: "skin",
      name: "Skin",
      slot: "outfit" as const,
      class_id: "any",
      rarity: "epic",
      attack: 0,
      description: "",
    };
    expect(canEquip(c, "magician")).toBe(true);
    expect(canEquip({ ...c, slot: "material" }, "magician")).toBe(false);
  });
});
