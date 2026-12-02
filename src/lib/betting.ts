export const MIN_BET = 100_000;
export const MAX_BET = 50_000_000_000;
export const BET_CHIPS = [100_000,1_000_000,10_000_000,100_000_000,1_000_000_000,10_000_000_000,50_000_000_000];
export const DICE_SECONDS = 5;
export const RESULT_SECONDS = DICE_SECONDS;
export const PAYOUT_SECONDS = 12;
export function validStake(amount:number){return Number.isSafeInteger(amount)&&amount>=MIN_BET&&amount<=MAX_BET;}
export function payoutVisible(phaseT:number,opened:boolean){return opened&&phaseT>=PAYOUT_SECONDS;}
export function mergeBet<T extends {id:number}>(rows:T[],row:T){const index=rows.findIndex(r=>r.id===row.id);return index<0?[...rows,row]:rows.map(r=>r.id===row.id?{...r,...row}:r);}