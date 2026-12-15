import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll,afterAll,beforeEach,describe,it,expect } from 'vitest';
import { canListItem,marketPrice } from '@/lib/sky-market';
let db:PGlite;
const seller='00000000-0000-0000-0000-000000000001',buyer='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
const item='10000000-0000-0000-0000-000000000001',request='20000000-0000-0000-0000-000000000001';
async function q(sql:string,params:unknown[]=[]){return (await db.query<{r:any}>(sql,params)).rows[0]?.r;}
async function user(uid:string){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);}
async function create(price=300,code:number|null=null){return q('select sky_market_create($1,$2,$3,$4) r',[item,price,code,request]);}
async function respond(id:string,action='buy',price=300){return q('select sky_market_respond($1,$2,$3) r',[id,action,price]);}
beforeAll(async()=>{
 db=new PGlite();await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role;CREATE SCHEMA auth;GRANT USAGE ON SCHEMA auth TO authenticated;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE TABLE profiles(id uuid PRIMARY KEY,username text,player_code integer,approved boolean default true,banned boolean default false);CREATE FUNCTION g_is_player() RETURNS bool LANGUAGE sql AS $$SELECT auth.uid() IS NOT NULL$$;CREATE FUNCTION g_assert_active(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN IF $1 IS NULL THEN RAISE EXCEPTION 'Inactive'; END IF;END$$;INSERT INTO profiles(id,username,player_code) VALUES('${seller}','Seller',11),('${buyer}','Buyer',22),('${other}','Other',33);`);
 await db.exec(readFileSync('db/sky-rpg.sql','utf8'));await db.exec(readFileSync('db/sky-forge.sql','utf8'));await db.exec(readFileSync('db/sky-market.sql','utf8'));
 for(const uid of [seller,buyer,other]){await user(uid);await q("select sky_action('load') r");}
},30000);
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec('BEGIN');await user(seller);await db.exec(`update sky_players set class_id='mercenary',penya=1000,equipped_weapon_id=null,equipped_outfit_id=null,equipped_weapon_key=null;insert into sky_items(id,owner_id,item_key,name,rarity,source,upgrade_plus) values('${item}','${seller}','giant-blade','Kiếm Vương Nấm','epic','boss',6);`);
});
import { afterEach } from 'vitest';
afterEach(async()=>{await db.exec('ROLLBACK');});
describe('Giao dịch thật trong SQL cô lập',()=>{
 it('mua chuyển đúng tiền, serial và cấp +6, không tự mặc',async()=>{const l=await create();await user(buyer);await respond(l.id);expect(await q(`select penya r from sky_players where user_id='${buyer}'`)).toBe(700);expect(await q(`select penya r from sky_players where user_id='${seller}'`)).toBe(1300);expect(await q(`select jsonb_build_array(owner_id,upgrade_plus,listing_id) r from sky_items where id='${item}'`)).toEqual([buyer,6,null]);expect(await q(`select equipped_weapon_id r from sky_players where user_id='${buyer}'`)).toBeNull();});
 it('mua gửi lại không trả tiền lần hai',async()=>{const l=await create();await user(buyer);const a=await respond(l.id);expect(await respond(l.id)).toEqual(a);expect(await q(`select penya r from sky_players where user_id='${buyer}'`)).toBe(700);});
 it('một món chỉ bán một lần, người thứ ba không thể lấy',async()=>{const l=await create();await user(buyer);await respond(l.id);await user(other);await expect(respond(l.id)).rejects.toThrow('kết thúc');});
 it('thiếu tiền không chuyển đồ hay đóng quầy',async()=>{const l=await create(2000);await user(buyer);await expect(respond(l.id,'buy',2000)).rejects.toThrow('Không đủ Penya');});
 it('giá cũ không được mua',async()=>{const l=await create();await user(buyer);await expect(respond(l.id,'buy',301)).rejects.toThrow('Giá đã thay đổi');});
 it('không tự mua đồ của mình',async()=>{const l=await create();await expect(respond(l.id)).rejects.toThrow('của mình');});
 it('đăng lại cùng mã không tạo quầy trùng',async()=>{const l=await create();expect((await create()).id).toBe(l.id);expect(await q('select count(*)::int r from sky_listings')).toBe(1);});
 it('không dùng mã đăng cũ cho giá khác',async()=>{await create();await expect(create(301)).rejects.toThrow('Mã đề nghị');});
 it('hủy lấy lại đồ, không đổi số dư',async()=>{const l=await create();await respond(l.id,'cancel');expect(await q(`select listing_id r from sky_items where id='${item}'`)).toBeNull();expect(await q(`select penya r from sky_players where user_id='${seller}'`)).toBe(1000);});
 it('người mua không được hủy quầy công khai',async()=>{const l=await create();await user(buyer);await expect(respond(l.id,'cancel')).rejects.toThrow('quyền');});
 it('đề nghị riêng không lọt ra chợ hoặc người thứ ba',async()=>{const l=await create(300,22);await user(other);expect((await q("select sky_market_read('market') r")).listings).toHaveLength(0);expect((await q("select sky_market_read('direct') r")).listings).toHaveLength(0);await expect(respond(l.id)).rejects.toThrow('Không tìm thấy');});
 it('đúng người nhận có thể từ chối và trả đồ',async()=>{const l=await create(300,22);await user(buyer);expect((await q("select sky_market_read('direct') r")).listings).toHaveLength(1);await respond(l.id,'decline');expect(await q(`select listing_id r from sky_items where id='${item}'`)).toBeNull();});
 it('đồ khóa không được đăng',async()=>{await db.exec(`update sky_items set locked=true where id='${item}'`);await expect(create()).rejects.toThrow('mở khóa');});
 it('đồ đang mặc không được đăng',async()=>{await q("select sky_equipment_action('equip',$1) r",[item]);await expect(create()).rejects.toThrow('tháo đồ');});
 it('đồ đang bán không được mặc hoặc khóa',async()=>{await create();await expect(q("select sky_equipment_action('equip',$1) r",[item])).rejects.toThrow('đang bán');});
 it('trigger chặn tiêu hao vật phẩm đang bán',async()=>{await create();await expect(db.exec(`update sky_items set consumed_at=now() where id='${item}'`)).rejects.toThrow('giữ cho giao dịch');});
 it('đá đang bán bị loại khỏi nguyên liệu rèn',async()=>{await db.exec(`update sky_items set item_key='giant-stone' where id='${item}'`);await create();expect((await q('select sky_inventory() r')).stones).toBe(0);await db.exec(`update sky_players set weapon_plus=3,penya=5000 where user_id='${seller}'`);await expect(q('select sky_forge($1,$2,$3,$4) r',['weapon',3,null,request])).rejects.toThrow('Không đủ Đá');});
 it('đồ đã tiêu hao không được đăng',async()=>{await db.exec(`update sky_items set consumed_at=now() where id='${item}'`);await expect(create()).rejects.toThrow('Không sở hữu');});
 it('không đăng trùng món bằng mã khác',async()=>{await create();await expect(q('select sky_market_create($1,$2,$3,$4) r',[item,300,null,'20000000-0000-0000-0000-000000000002'])).rejects.toThrow('đã được đăng');});
 it('mua lỗi hoàn tác toàn bộ số dư và giữ món',async()=>{const l=await create(2000);await user(buyer);await db.exec('SAVEPOINT purchase');await expect(respond(l.id,'buy',2000)).rejects.toThrow('Không đủ');await db.exec('ROLLBACK TO SAVEPOINT purchase');expect(await q(`select penya r from sky_players where user_id='${buyer}'`)).toBe(1000);expect(await q(`select owner_id r from sky_items where id='${item}'`)).toBe(seller);expect(await q(`select status r from sky_listings where id='${l.id}'`)).toBe('open');});
 it('hủy xong không thể mua',async()=>{const l=await create();await respond(l.id,'cancel');await user(buyer);await expect(respond(l.id)).rejects.toThrow('kết thúc');});
 it('RLS không cho người thứ ba đọc đề nghị riêng',async()=>{await create(300,22);await user(other);await db.exec('SET LOCAL ROLE authenticated');expect(await q('select count(*)::int r from sky_listings')).toBe(0);});
 it('phân trang không mất hoặc lặp món cùng thời điểm',async()=>{await create();for(let n=2;n<=26;n++){const id=`10000000-0000-0000-0000-${String(n).padStart(12,'0')}`,req=`20000000-0000-0000-0000-${String(n).padStart(12,'0')}`;await db.query(`insert into sky_items(id,owner_id,item_key,name,rarity,source) values($1,$2,'giant-blade','Kiếm Vương Nấm','epic','boss')`,[id,seller]);await q('select sky_market_create($1,$2,$3,$4) r',[id,300,null,req]);}await user(buyer);const a=await q("select sky_market_read('market') r");expect(a.listings).toHaveLength(24);expect(a.has_more).toBe(true);const last=a.listings.at(-1);const b=await q('select sky_market_read($1,$2,$3,$4,$5) r',['market','','',last.created_at,last.id]);expect(b.listings).toHaveLength(2);expect(new Set([...a.listings,...b.listings].map(l=>l.id)).size).toBe(26);});
 it('giá âm bị từ chối',async()=>{await expect(create(-1)).rejects.toThrow('Giá phải');});
 it('ID người nhận phải tồn tại',async()=>{await expect(create(300,99)).rejects.toThrow('ID người nhận');});
 it('không được bán đồ người khác',async()=>{await user(buyer);await expect(create()).rejects.toThrow('Không sở hữu');});
 it('trang tìm kiếm và lọc độ hiếm không đổi quyền xem',async()=>{await create();await user(buyer);expect((await q("select sky_market_read('market','Nấm','epic') r")).listings).toHaveLength(1);expect((await q("select sky_market_read('market','Nấm','mythic') r")).listings).toHaveLength(0);});
});
describe('Quy tắc nhập giá và chọn món',()=>{
 it('chỉ cho phép số nguyên trong khoảng hỗ trợ',()=>{expect(marketPrice('1')).toBe(1);expect(marketPrice('1000000000')).toBe(1000000000);for(const s of ['', '0','-1','1.5','1e3','1000000001'])expect(marketPrice(s)).toBeNull();});
 it('không chọn đồ khóa, giữ bán hoặc đang mặc',()=>{const i={id:item,item_key:'giant-blade',name:'Kiếm',rarity:'epic',upgrade_plus:6,locked:false,source:'boss',acquired_at:'',stats:[]};expect(canListItem(i)).toBe(true);expect(canListItem({...i,locked:true})).toBe(false);expect(canListItem({...i,listing_id:request})).toBe(false);expect(canListItem(i,item)).toBe(false);});
});
