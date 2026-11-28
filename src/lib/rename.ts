export const RENAME_FEE = 5_000_000;

export function renameValidation(raw: string, current: string, coins: number) {
  const name = raw.trim().normalize("NFC");
  const length = Array.from(name).length;
  if (length < 2 || length > 18) return { name, error: "Tên mới phải có từ 2–18 ký tự" };
  if (!/^[\p{L}\p{N} _-]+$/u.test(name)) return { name, error: "Tên chỉ được chứa chữ, số, khoảng trắng, gạch dưới hoặc gạch nối" };
  if (name === current) return { name, error: "Tên mới không được trùng tên hiện tại" };
  if (coins < RENAME_FEE) return { name, error: "Không đủ 5.000.000 VND để đổi tên" };
  return { name, error: null };
}