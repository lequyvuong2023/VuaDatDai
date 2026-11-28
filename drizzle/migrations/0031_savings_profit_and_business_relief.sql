DO $$ DECLARE def text; BEGIN
SELECT pg_get_functiondef('public.company_action(text,uuid,integer,text,text,bigint,text,integer,uuid)'::regprocedure) INTO def;
def:=replace(def,'c < _amount + 3000000','c < _amount');
def:=replace(def,'coins - _amount - 3000000','coins - _amount');
def:=replace(def,'PERFORM g_tax(uid, ''Lệ phí môn bài'', 3000000);','NULL; -- Tax exempt startup capital.');
def:=replace(def,'Không đủ tiền (vốn + lệ phí môn bài 3 triệu)','Không đủ vốn'); EXECUTE def;
SELECT pg_get_functiondef('public.g_bank_accrue(uuid)'::regprocedure) INTO def;
def:=replace(def,'coll bigint;','coll bigint; gain numeric; tax bigint;');
def:=replace(def,'UPDATE profiles SET savings = round(savings * power(1 + 0.05/365, days), 2), bank_accrual = now() WHERE id = uid;','SELECT round(savings * (power(1 + 0.05/365, days)-1),2) INTO gain FROM public.profiles WHERE id=uid; tax:=public.g_income_tax(uid,''Lãi tiết kiệm'',floor(gain)::bigint); UPDATE public.profiles SET savings=savings+gain-tax,bank_accrual=now() WHERE id=uid; PERFORM public.g_tax(uid,''Thuế lãi tiết kiệm lũy tiến'',tax);'); EXECUTE def;
END $$;