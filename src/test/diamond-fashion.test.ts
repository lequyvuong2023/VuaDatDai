import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { DIAMOND_ITEMS, DIAMOND_COLLECTIONS, collectionLook } from '@/lib/diamond-fashion';
import { completeLook } from '@/lib/fashion-procedural';
import { fashionModel, disposeFashion } from '@/lib/diamond-fashion-art';
import { Mesh } from 'three';
const db=new PGlite(),A='00000000-0000-0000-0000-000000000001';
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
 CREATE TABLE profiles(id uuid PRIMARY KEY,gems integer,coins bigint,approved boolean,banned boolean,outfit text);
 CREATE TABLE shop_items(id text PRIMARY KEY,kind text,name text,icon text,price bigint,speed numeric,color text,sort integer,style text);
 CREATE TABLE owned_items(user_id uuid,item_id text,PRIMARY KEY(user_id,item_id));
 CREATE FUNCTION shop_equip(kind text,item text) RETURNS void LANGUAGE plpgsql AS $$BEGIN UPDATE profiles SET outfit=item WHERE id=auth.uid(); END$$;
 INSERT INTO profiles VALUES('${A}',200,123456789,true,false,NULL);
 SELECT set_config('test.uid','${A}',false);`);
 await db.exec(readFileSync('drizzle/migrations/0056_diamond_fashion_shop.sql','utf8'));
},30000);
afterAll(async()=>db.close());
async function reset(gems=200){await db.exec(`DELETE FROM owned_items WHERE user_id='${A}';UPDATE profiles SET gems=${gems},approved=true,banned=false,outfit=NULL WHERE id='${A}';SELECT set_config('test.uid','${A}',false);`);}
describe('Diamond fashion rules',()=>{
 it('lists all 22 reference variants with matching database prices',async()=>{
  expect(DIAMOND_COLLECTIONS).toHaveLength(22);
  const {rows}=await db.query<{id:string;gem_price:number}>('SELECT id,gem_price FROM shop_items');
  expect(rows).toHaveLength(DIAMOND_ITEMS.length);
  for(const i of DIAMOND_ITEMS)expect(rows.find(r=>r.id===i.id)?.gem_price).toBe(i.price);
 });
 it('uses approved 20–40 prices for shoes and face items',()=>{
  const rows=DIAMOND_ITEMS.filter(i=>i.kind==='shoes'||i.kind==='glasses');expect(rows.length).toBeGreaterThan(0);
  for(const i of rows){expect(i.price).toBeGreaterThanOrEqual(20);expect(i.price).toBeLessThanOrEqual(40);}
 });
 it('uses approved 50–90 prices for tops and hats',()=>{
  const rows=DIAMOND_ITEMS.filter(i=>i.kind==='outfit'||i.kind==='hat');expect(rows.length).toBeGreaterThan(0);
  for(const i of rows){expect(i.price).toBeGreaterThanOrEqual(50);expect(i.price).toBeLessThanOrEqual(90);}
 });
 it('uses approved 100–150 prices for wings and special accessories',()=>{
  const rows=DIAMOND_ITEMS.filter(i=>['wings','backpack','pet'].includes(i.kind));expect(rows.length).toBeGreaterThan(0);
  for(const i of rows){expect(i.price).toBeGreaterThanOrEqual(100);expect(i.price).toBeLessThanOrEqual(150);}
 });
 it('spends 80 diamonds, never coins, and stores permanent ownership and equip',async()=>{
  await reset();await db.query("SELECT buy_gem_fashion('df_cupid_outfit')");
  const r=await db.query<{gems:number;coins:number;outfit:string}>('SELECT gems,coins,outfit FROM profiles');
  expect(r.rows[0]).toEqual({gems:120,coins:123456789,outfit:'df_cupid_outfit'});
  expect((await db.query('SELECT item_id FROM owned_items')).rows).toEqual([{item_id:'df_cupid_outfit'}]);
 });
 it('does not double-charge duplicate purchases',async()=>{
  await reset();await db.query("SELECT buy_gem_fashion('df_cupid_outfit')");
  const r=await db.query<{r:{paid:number;gems:number}}>("SELECT buy_gem_fashion('df_cupid_outfit') r");expect(r.rows[0]?.r).toMatchObject({paid:0,gems:120});
 });
 it('rejects insufficient diamonds without granting or spending',async()=>{
  await reset(79);await expect(db.query("SELECT buy_gem_fashion('df_cupid_outfit')")).rejects.toThrow('Không đủ Kim Cương');
  expect((await db.query('SELECT gems FROM profiles')).rows[0]).toEqual({gems:79});expect((await db.query('SELECT * FROM owned_items')).rows).toHaveLength(0);
 });
 it('rejects coin purchases of diamond-only items',async()=>{
  await reset();await expect(db.query("SELECT shop_buy('df_cupid_outfit')")).rejects.toThrow('chỉ mua bằng Kim Cương');
 });
 it('rejects unknown items',async()=>{await reset();await expect(db.query("SELECT buy_gem_fashion('fake')")).rejects.toThrow('Không có trang phục');});
 it('rejects signed-out purchases',async()=>{await reset();await db.exec("SELECT set_config('test.uid','',false)");await expect(db.query("SELECT buy_gem_fashion('df_cupid_outfit')")).rejects.toThrow('Cần đăng nhập');});
 it('rejects banned accounts',async()=>{await reset();await db.exec('UPDATE profiles SET banned=true');await expect(db.query("SELECT buy_gem_fashion('df_cupid_outfit')")).rejects.toThrow('chưa được vào game');});
 it('rejects unapproved accounts',async()=>{await reset();await db.exec('UPDATE profiles SET approved=false');await expect(db.query("SELECT buy_gem_fashion('df_cupid_outfit')")).rejects.toThrow('chưa được vào game');});
 it('preserves item identifiers through shared player look',()=>{const l=collectionLook('cupid');expect(completeLook(l)).toEqual(l);expect(l.wings).toBe('df_cupid_wings');expect(l.outfit).toBe('df_cupid_outfit');});
 it('builds finite wearable geometry for every sold slot except intentional face-color variants',()=>{
  for(const item of DIAMOND_ITEMS){
   const model=fashionModel(item.id);let vertices=0;
   model.traverse(o=>{if(o instanceof Mesh){const position=o.geometry.getAttribute('position');vertices+=position.count;for(const n of position.array)expect(Number.isFinite(n)).toBe(true);}});
   if(item.kind!=='glasses')expect(vertices).toBeGreaterThan(0);
   disposeFashion(model);
  }
 });
});