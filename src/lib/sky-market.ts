import type { SkyItem } from './sky-equipment';
export type MarketScope = 'market' | 'mine' | 'direct' | 'history';
export type MarketListing = {
 id: string; seller_id: string; recipient_id: string | null; buyer_id: string | null;
 item_id: string; item_snapshot: SkyItem & { req_level?: number; attack?: number; defense?: number; set_name?: string | null }; price: number; status: 'open' | 'sold' | 'cancelled' | 'declined';
 created_at: string; seller_name: string; seller_code: number; recipient_name: string | null; recipient_code: number | null;
};
export type MarketPage = { listings: MarketListing[]; has_more: boolean; penya: number; has_player: boolean };
export const marketPrice = (value: string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 1000000000 ? Number(value) : null;
export const canListItem = (i: SkyItem, weapon?: string | null, outfit?: string | null) => !i.locked && !i.listing_id && i.id !== weapon && i.id !== outfit;
export const marketStatus = (s: MarketListing['status']) => ({ open: 'Đang bán', sold: 'Đã bán', cancelled: 'Đã hủy', declined: 'Đã từ chối' })[s];
