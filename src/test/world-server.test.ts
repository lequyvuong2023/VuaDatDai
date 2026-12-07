import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const uid = '00000000-0000-0000-0000-000000000001';
beforeAll(async()=>{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT '${uid}'::uuid$$;
    CREATE TABLE profiles(id uuid primary key, province integer, approved boolean, banned boolean, jail_until timestamptz, coins bigint);
    CREATE TABLE provinces(idx integer);
    CREATE TABLE fishing_gear(user_id uuid, held_catch_id uuid);
    CREATE TABLE fishing_catches(id uuid, user_id uuid, fish_id text, size_cm integer, size_decimal numeric, new_record boolean, sold boolean);
    CREATE FUNCTION g_assert_active(uid uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN
      IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=uid AND approved AND NOT banned) THEN RAISE EXCEPTION 'Không được chơi'; END IF;
    END$$;
    INSERT INTO profiles VALUES('${uid}',24,true,false,null,100000000);`);
  await db.exec(readFileSync('drizzle/migrations/0055_shared_world_three_zones.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec(`UPDATE profiles SET world_zone='plaza',approved=true,banned=false,jail_until=null;`);});
afterAll(async()=>{await db.close();});

describe('Authoritative world portals',()=>{
  it('moves across all three zones without changing money or legacy economic region',async()=>{
    for(const [from,to] of [['plaza','home'],['home','plaza'],['plaza','lake'],['lake','plaza']]) {
      await db.query('SELECT world_move($1,$2)',[to,from]);
      const result = await db.query<{world_zone:string;coins:number;province:number}>('SELECT world_zone,coins,province FROM profiles');
      expect(result.rows[0]?.world_zone).toBe(to);
      expect(Number(result.rows[0]?.coins)).toBe(100000000);
      expect(result.rows[0]?.province).toBe(24);
    }
  });
  it('rejects legacy regions and stale portal requests',async()=>{
    await expect(db.query("SELECT world_move('arcade','plaza')")).rejects.toThrow('Khu vực không hợp lệ');
    await db.query("SELECT world_move('home','plaza')");
    await expect(db.query("SELECT world_move('lake','plaza')")).rejects.toThrow('Bạn đã chuyển khu');
  });
  it('keeps jailed players in their current zone',async()=>{
    await db.exec("UPDATE profiles SET jail_until=now()+interval '5 minutes'");
    await expect(db.query("SELECT world_move('home','plaza')")).rejects.toThrow('tạm giam');
    const result=await db.query<{world_zone:string}>('SELECT world_zone FROM profiles');
    expect(result.rows[0]?.world_zone).toBe('plaza');
  });
  it('does not let banned players move',async()=>{
    await db.exec('UPDATE profiles SET banned=true');
    await expect(db.query("SELECT world_move('home','plaza')")).rejects.toThrow('Không được chơi');
  });
});