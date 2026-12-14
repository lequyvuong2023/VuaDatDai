import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginCredentials } from "../lib/login";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb);
    CREATE TABLE public.profiles(id uuid PRIMARY KEY, username text, job text, approved boolean DEFAULT false);
    CREATE TABLE public.user_roles(user_id uuid, role text);
    INSERT INTO public.user_roles VALUES ('00000000-0000-0000-0000-000000000001','admin');
    CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN INSERT INTO public.profiles (id, username, job)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'username', NULL);
  IF lower(NEW.email) = 'legacy@example.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW; END $$;
    CREATE TRIGGER signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();`);
  await db.exec(readFileSync("drizzle/migrations/0058_username_only_game_login.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0059_keep_admin_roles_independent_of_signup.sql", "utf8"));
}, 30000);
afterAll(async () => { await db.close(); });

async function signup(name: string) {
  const credentials = await loginCredentials(name, true);
  const id = randomUUID();
  await db.query("INSERT INTO auth.users VALUES ($1,$2,$3)", [id, credentials.email, JSON.stringify({ username: name, login_name: credentials.loginName, approved: false })]);
  return id;
}

describe("username signup trigger", () => {
  it("approves a new account immediately and stores its normalized handle", async () => {
    const id = await signup("Đức V");
    const result = await db.query<{ approved: boolean; login_name: string }>("SELECT approved,login_name FROM profiles WHERE id=$1", [id]);
    expect(result.rows[0]).toEqual({ approved: true, login_name: "đức v" });
  });
  it("rejects duplicate normalized names atomically", async () => {
    await expect(signup(" ĐỨC   V ")).rejects.toThrow("profiles_login_name_unique");
    const result = await db.query<{ count: number }>("SELECT count(*)::int AS count FROM auth.users");
    expect(result.rows[0]?.count).toBe(1);
  });
  it("rejects forged name metadata that does not match the credential identity", async () => {
    const { email } = await loginCredentials("another player", true);
    await expect(db.query("INSERT INTO auth.users VALUES ($1,$2,$3)", [randomUUID(), email, JSON.stringify({ login_name: "đức v" })])).rejects.toThrow("Invalid login name");
  });
  it("keeps legacy email signups compatible", async () => {
    const id = randomUUID();
    await db.query("INSERT INTO auth.users VALUES ($1,$2,$3)", [id, "legacy@example.com", JSON.stringify({ username: "Legacy" })]);
    const result = await db.query<{ approved: boolean; login_name: null }>("SELECT approved,login_name FROM profiles WHERE id=$1", [id]);
    expect(result.rows[0]).toEqual({ approved: true, login_name: null });
  });
  it("keeps existing admins but never grants admin rights during signup", async () => {
    const result = await db.query<{ user_id: string; role: string }>("SELECT user_id,role FROM user_roles");
    expect(result.rows).toEqual([{ user_id: "00000000-0000-0000-0000-000000000001", role: "admin" }]);
  });
});