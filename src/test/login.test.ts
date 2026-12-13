import { describe, expect, it } from "vitest";
import { loginCredentials, normalizeLoginName } from "../lib/login";

describe("username credentials", () => {
  it("keeps Vietnamese accents and treats capitalization and extra spaces identically", async () => {
    expect(normalizeLoginName("  Đức   V  ")).toBe("đức v");
    expect(await loginCredentials("  Đức   V ", true)).toEqual(await loginCredentials("đức v", false));
  });
  it("normalizes decomposed Unicode", () => {
    expect(normalizeLoginName("Quý".normalize("NFD"))).toBe("quý");
  });
  it("keeps distinct names distinct", async () => {
    expect(await loginCredentials("ducv", true)).not.toEqual(await loginCredentials("duc.v", true));
  });
  it.each(["ab", "x".repeat(25), "duc@v", "🐟🐟🐟", "     "])("rejects invalid signup name %s", value => {
    expect(() => normalizeLoginName(value)).toThrow("3–24");
  });
  it("uses an email-safe fixed-length internal identity even for long Vietnamese names", async () => {
    expect((await loginCredentials("Đ".repeat(24), true)).email).toMatch(/^[a-f0-9]{64}@players\.game\.local$/);
  });
  it("preserves existing email account login", async () => {
    expect(await loginCredentials(" Old@Example.com ", false)).toEqual({ email: "old@example.com", loginName: null });
    await expect(loginCredentials("old@example.com", true)).rejects.toThrow();
  });
});