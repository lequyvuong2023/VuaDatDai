/** Stable credential identity; never depends on the changeable character name. */
export function normalizeLoginName(value: string) {
  const name = value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
  if (!/^[\p{L}\p{N} ._-]{3,24}$/u.test(name)) {
    throw new Error("Tên đăng nhập cần 3–24 ký tự: chữ, số, khoảng trắng, dấu chấm, gạch ngang hoặc gạch dưới.");
  }
  return name;
}

export async function loginCredentials(value: string, registering: boolean) {
  // Keep old email accounts accessible without publishing an email lookup.
  if (!registering && value.includes("@")) return { email: value.trim().toLowerCase(), loginName: null };
  const loginName = normalizeLoginName(value);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(loginName));
  const local = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  return { email: `${local}@players.game.local`, loginName };
}