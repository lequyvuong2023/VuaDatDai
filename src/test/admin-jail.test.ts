import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const ADMIN = "00000000-0000-0000-0000-000000000001";
const PLAYER = "00000000-0000-0000-0000-000000000002";
const OTHER = "00000000-0000-0000-0000-000000000003";

async function as(user: string) {
  await db.exec(`SELECT set_config('test.uid','${user}',false);`);
}

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
    CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql AS $$
      SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
    $$;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, coins bigint DEFAULT 0, approved boolean DEFAULT true,
      banned boolean DEFAULT false, jail_until timestamptz, school_level integer, school_started timestamptz,
      school_day integer DEFAULT 0, school_done_today integer DEFAULT 0, edu_level integer DEFAULT 0);
    CREATE TABLE public.rentals(tenant_id uuid, plot_id integer);
    CREATE TABLE public.plots(id integer PRIMARY KEY, owner_id uuid, building text, level integer, loan_id uuid);
    CREATE TABLE public.market_state(id integer PRIMARY KEY, base_index numeric, note text, updated_at timestamptz);
    INSERT INTO public.profiles(id) VALUES ('${ADMIN}'),('${PLAYER}'),('${OTHER}');
    INSERT INTO public.user_roles VALUES ('${ADMIN}','admin');
    SELECT set_config('test.uid','${ADMIN}',false);`);
  await db.exec(readFileSync("drizzle/migrations/0051_admin_jail_release_players.sql", "utf8"));
}, 30000);

afterAll(async () => {
  await db.close();
});

describe("admin temporary jail", () => {
  it("jails a player for the exact requested number of minutes", async () => {
    await as(ADMIN);
    await db.query("SELECT public.admin_action('jail',$1,30)", [PLAYER]);
    const result = await db.query<{ valid: boolean }>(
      "SELECT jail_until > now()+interval '29 minutes' AND jail_until <= now()+interval '31 minutes' AS valid FROM public.profiles WHERE id=$1",
      [PLAYER],
    );
    expect(result.rows[0]?.valid).toBe(true);
  });

  it("releases a jailed player immediately", async () => {
    await as(ADMIN);
    await db.query("SELECT public.admin_action('unjail',$1)", [PLAYER]);
    const result = await db.query<{ jail_until: string | null }>("SELECT jail_until FROM public.profiles WHERE id=$1", [PLAYER]);
    expect(result.rows[0]?.jail_until).toBeNull();
  });

  it("does not allow a non-admin to jail anyone", async () => {
    await as(PLAYER);
    await expect(db.query("SELECT public.admin_action('jail',$1,5)", [OTHER])).rejects.toThrow("Chỉ quản trị viên");
    const result = await db.query<{ jail_until: string | null }>("SELECT jail_until FROM public.profiles WHERE id=$1", [OTHER]);
    expect(result.rows[0]?.jail_until).toBeNull();
  });

  it("does not allow an admin to jail themselves", async () => {
    await as(ADMIN);
    await expect(db.query("SELECT public.admin_action('jail',$1,5)", [ADMIN])).rejects.toThrow("Không thể tự giam mình");
  });

  it.each([0, 10081, 1.5])("rejects an invalid jail duration: %s minutes", async (minutes) => {
    await as(ADMIN);
    await expect(db.query("SELECT public.admin_action('jail',$1,$2)", [OTHER, minutes])).rejects.toThrow("Thời gian giam");
  });
});
