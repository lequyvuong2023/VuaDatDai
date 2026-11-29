import { expect,it } from "vitest";
import { MAX_BET, validStake,payoutVisible,mergeBet } from "@/lib/betting";
it("mở rộng cược thường đến 50 tỷ, không vượt giới hạn",()=>{expect(validStake(50_000_000_000)).toBe(true);expect(validStake(MAX_BET+1)).toBe(false);});
it("kết quả mở trước tiền thưởng và không lộ khi bát đóng",()=>{expect(payoutVisible(6,true)).toBe(false);expect(payoutVisible(12,true)).toBe(true);expect(payoutVisible(12,false)).toBe(false);});
it("cập nhật cược theo delta không nhân đôi cược",()=>{expect(mergeBet([{id:1,amount:10}],{id:1,amount:20})).toEqual([{id:1,amount:20}]);});