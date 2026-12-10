/** One scene unit is one metre; no compression or size-tier clamping. */
export function fishWorldLength(sizeCm: number) {
  return Number.isFinite(sizeCm) && sizeCm > 0 ? sizeCm / 100 : 0;
}
export function fishModelScale(sizeCm: number, nativeLength: number) {
  return nativeLength > 0 && Number.isFinite(nativeLength) ? fishWorldLength(sizeCm) / nativeLength : 0;
}
/** Result cards use one camera distance for each species, so larger catches remain larger. */
export function fishPreviewDistance(maxCm: number) {
  return Math.max(1.35, fishWorldLength(maxCm) * 2.5);
}