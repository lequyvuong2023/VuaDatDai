// 34 provinces after the 2025 merger. Mirrors public.provinces (server is the authority).
export interface Province { idx: number; name: string; lat: number; lng: number; land: number; wage: number }
export const PROVINCES: Province[] = [
  { idx: 0, name: "Hà Nội", lat: 21.03, lng: 105.85, land: 2.0, wage: 1 },
  { idx: 1, name: "TP. Hồ Chí Minh", lat: 10.78, lng: 106.7, land: 2.2, wage: 1 },
  { idx: 2, name: "Hải Phòng", lat: 20.86, lng: 106.68, land: 1.1, wage: 1 },
  { idx: 3, name: "Đà Nẵng", lat: 16.05, lng: 108.2, land: 1.3, wage: 1 },
  { idx: 4, name: "Cần Thơ", lat: 10.03, lng: 105.78, land: 0.8, wage: 0.89 },
  { idx: 5, name: "Huế", lat: 16.46, lng: 107.59, land: 0.8, wage: 0.89 },
  { idx: 6, name: "Quảng Ninh", lat: 20.95, lng: 107.07, land: 0.9, wage: 1 },
  { idx: 7, name: "Bắc Ninh", lat: 21.18, lng: 106.07, land: 1.0, wage: 1 },
  { idx: 8, name: "Hưng Yên", lat: 20.65, lng: 106.05, land: 0.75, wage: 0.89 },
  { idx: 9, name: "Đồng Nai", lat: 10.95, lng: 106.82, land: 0.9, wage: 1 },
  { idx: 10, name: "Khánh Hòa", lat: 12.24, lng: 109.19, land: 0.95, wage: 0.89 },
  { idx: 11, name: "Lâm Đồng", lat: 11.94, lng: 108.44, land: 0.7, wage: 0.89 },
  { idx: 12, name: "Thanh Hóa", lat: 19.81, lng: 105.78, land: 0.55, wage: 0.78 },
  { idx: 13, name: "Nghệ An", lat: 18.67, lng: 105.68, land: 0.55, wage: 0.78 },
  { idx: 14, name: "Hà Tĩnh", lat: 18.34, lng: 105.91, land: 0.4, wage: 0.78 },
  { idx: 15, name: "Quảng Trị", lat: 16.75, lng: 107.19, land: 0.35, wage: 0.78 },
  { idx: 16, name: "Quảng Ngãi", lat: 15.12, lng: 108.8, land: 0.4, wage: 0.78 },
  { idx: 17, name: "Gia Lai", lat: 13.98, lng: 108.0, land: 0.35, wage: 0.78 },
  { idx: 18, name: "Đắk Lắk", lat: 12.67, lng: 108.04, land: 0.4, wage: 0.78 },
  { idx: 19, name: "Ninh Bình", lat: 20.25, lng: 105.97, land: 0.5, wage: 0.78 },
  { idx: 20, name: "Phú Thọ", lat: 21.32, lng: 105.4, land: 0.45, wage: 0.78 },
  { idx: 21, name: "Thái Nguyên", lat: 21.59, lng: 105.85, land: 0.5, wage: 0.89 },
  { idx: 22, name: "Lạng Sơn", lat: 21.85, lng: 106.76, land: 0.3, wage: 0.7 },
  { idx: 23, name: "Cao Bằng", lat: 22.67, lng: 106.26, land: 0.2, wage: 0.7 },
  { idx: 24, name: "Tuyên Quang", lat: 21.82, lng: 105.21, land: 0.25, wage: 0.7 },
  { idx: 25, name: "Lào Cai", lat: 22.48, lng: 103.97, land: 0.35, wage: 0.78 },
  { idx: 26, name: "Lai Châu", lat: 22.4, lng: 103.46, land: 0.15, wage: 0.7 },
  { idx: 27, name: "Điện Biên", lat: 21.39, lng: 103.02, land: 0.15, wage: 0.7 },
  { idx: 28, name: "Sơn La", lat: 21.33, lng: 103.91, land: 0.2, wage: 0.7 },
  { idx: 29, name: "Tây Ninh", lat: 11.31, lng: 106.1, land: 0.5, wage: 0.89 },
  { idx: 30, name: "Vĩnh Long", lat: 10.25, lng: 105.97, land: 0.4, wage: 0.78 },
  { idx: 31, name: "Đồng Tháp", lat: 10.46, lng: 105.63, land: 0.35, wage: 0.78 },
  { idx: 32, name: "Cà Mau", lat: 9.18, lng: 105.15, land: 0.3, wage: 0.78 },
  { idx: 33, name: "An Giang", lat: 10.38, lng: 105.43, land: 0.4, wage: 0.78 },
];
export const provinceOf = (plotId: number) => Math.floor(plotId / 100);
export const localId = (plotId: number) => plotId % 100;

// must match g_distance_km()
export function distanceKm(a: number, b: number) {
  const p = PROVINCES[a], q = PROVINCES[b];
  if (!p || !q) return 0;
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(q.lat - p.lat) / 2) ** 2 + Math.cos(r(p.lat)) * Math.cos(r(q.lat)) * Math.sin(r(q.lng - p.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const TAXI_MAX_KM = 400;
// must match travel(): fare before 10% VAT
export function travelFare(km: number, mode: "taxi" | "plane") {
  const fare = Math.round(mode === "taxi" ? 20_000 + km * 16_000 : 1_200_000 + km * 2_500);
  return fare + Math.round(fare * 0.1);
}
