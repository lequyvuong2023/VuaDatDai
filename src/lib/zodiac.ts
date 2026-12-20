/** Cosmetic keys only; ownership and set bonuses always come from the server. */
export const ZODIAC_NAMES = { aries:'Bạch Dương',taurus:'Kim Ngưu',gemini:'Song Tử',cancer:'Cự Giải',leo:'Sư Tử',virgo:'Xử Nữ',libra:'Thiên Bình',scorpio:'Thiên Yết',sagittarius:'Nhân Mã',capricorn:'Ma Kết',aquarius:'Bảo Bình',pisces:'Song Ngư' } as const;
export type ZodiacId = keyof typeof ZODIAC_NAMES;
export type ZodiacAppearance = Partial<Record<'helmet'|'armor'|'gloves'|'boots'|'wings'|'offhand',string>>;
export function zodiacId(key: string | null | undefined): ZodiacId | null {
  if (!key?.startsWith('zodiac-')) return null;
  const id = key.split('-')[1];
  return id && Object.hasOwn(ZODIAC_NAMES,id) ? id as ZodiacId : null;
}
export function setPieceCount(setKey: string) { return setKey.startsWith('zodiac-') ? 7 : 8; }
