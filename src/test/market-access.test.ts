import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const uid = '00000000-0000-0000-0000-000000000001';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE profiles(id uuid,approved boolean,banned boolean);
    CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.admin',true),'false')='true' $$;
    CREATE FUNCTION g_is_player() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
      SELECT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND approved AND NOT banned) OR has_role(auth.uid(),'admin')
    $$;
    CREATE TABLE market_state(id integer PRIMARY KEY);
    INSERT INTO market_state VALUES(1),(2);
    ALTER TABLE market_state ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON market_state TO authenticated,anon;
    CREATE POLICY "Players see market" ON market_state FOR SELECT TO authenticated USING(true);
  `);
  await db.exec(readFileSync('drizzle/migrations/0065_restrict_market_read_to_active_players.sql','utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
async function visible(approved: boolean | null, banned = false, admin = false, role = 'authenticated') {
  await db.exec(`RESET ROLE; DELETE FROM profiles;`);
  if (approved !== null) await db.query('INSERT INTO profiles VALUES($1,$2,$3)', [uid, approved, banned]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('test.admin',$2,false)", [uid,String(admin)]);
  await db.exec(`SET ROLE ${role}`);
  const result = await db.query<{id:number}>('SELECT id FROM market_state');
  await db.exec('RESET ROLE');
  return result.rows;
}
it('người chơi hợp lệ chỉ đọc thị trường chung', async () => { expect(await visible(true)).toEqual([{id:1}]); });
it('tài khoản chưa có hồ sơ không được đọc', async () => { expect(await visible(null)).toEqual([]); });
it('tài khoản bị khóa không được đọc', async () => { expect(await visible(true,true)).toEqual([]); });
it('tài khoản chưa được phép chơi không được đọc', async () => { expect(await visible(false)).toEqual([]); });
it('quản trị viên vẫn đọc thị trường chung', async () => { expect(await visible(null,false,true)).toEqual([{id:1}]); });
it('khách chưa đăng nhập không được đọc', async () => { expect(await visible(true,false,false,'anon')).toEqual([]); });
