import { EMPTY_LOOK, type Look, type Style, type WearKind } from './fashion';

export type FashionForm = 'plush' | 'blanket' | 'dress' | 'uniform' | 'pajama' | 'royal' | 'summer' | 'knit';
export type HeadForm = 'rabbit' | 'bear' | 'cat' | 'hamster' | 'alien' | 'horns' | 'halo' | 'crown' | 'pilot' | 'santa' | 'straw' | 'ribbon' | 'band' | 'feather';
export interface DiamondCollection {
  id: string; name: string; style: Style; form: FashionForm; head: HeadForm;
  base: string; trim: string; accent: string; hair: string; eye: string;
  back?: 'bat' | 'angel' | 'cape' | 'key' | 'bag' | 'carrot' | 'pillow' | 'star';
  pet?: 'rabbit' | 'snowman';
}
// Shared literal art palette: scene materials and generated shop portraits use the same roles.
export const FASHION_ART = { skin:'#ffdcc5', white:'#fff8f1', dark:'#252530', gold:'#f5c34b', blush:'#f49fb0', lens:'#83c9ef' } as const;
export const DIAMOND_COLLECTIONS: DiamondCollection[] = [
  {id:'sand-snow',name:'Người Tuyết Cát',style:'cute',form:'summer',head:'straw',base:'#eed39a',trim:'#69a358',accent:'#e9993c',hair:'#f7df9b',eye:'#a37b3a',pet:'snowman'},
  {id:'merry',name:'Búp Bê Hộp Nhạc Merry',style:'royal',form:'dress',head:'ribbon',base:'#ab283e',trim:'#f4ddb0',accent:'#317052',hair:'#f6d89c',eye:'#a95b35',back:'key'},
  {id:'festival-demon',name:'Mùa Lễ Hội Quỷ',style:'edgy',form:'dress',head:'horns',base:'#392635',trim:'#a82b45',accent:'#e2b047',hair:'#e99452',eye:'#af519a',back:'bat'},
  {id:'christmas-red',name:'Giáng Sinh Tai Mèo',style:'cute',form:'knit',head:'santa',base:'#ce3545',trim:'#fff2e5',accent:'#e7c367',hair:'#794a3a',eye:'#825935'},
  {id:'christmas-blue',name:'Giáng Sinh Mũ Len',style:'cute',form:'knit',head:'cat',base:'#79b6d8',trim:'#fff3e2',accent:'#c9e6fa',hair:'#eef1f9',eye:'#6386a5'},
  {id:'santa-summer',name:'Giáng Sinh Cơ Bắp',style:'street',form:'summer',head:'santa',base:'#f4d8bb',trim:'#c4323d',accent:'#e6bd4f',hair:'#f4eee2',eye:'#93664a',back:'bag'},
  {id:'fame',name:'Đại Sảnh Danh Vọng',style:'royal',form:'royal',head:'crown',base:'#29282d',trim:'#e9bf4d',accent:'#8cd4ee',hair:'#24262e',eye:'#71b8c8',back:'cape'},
  {id:'blanket-cat',name:'Chăn Choàng Mèo Meo',style:'cute',form:'blanket',head:'cat',base:'#87b8ee',trim:'#f7fbff',accent:'#b4d7fa',hair:'#304571',eye:'#6c98d2'},
  {id:'blanket-hamster',name:'Chăn Choàng Hamster',style:'cute',form:'blanket',head:'hamster',base:'#ed9ebe',trim:'#fff6ed',accent:'#f7c2d7',hair:'#ba9ed2',eye:'#a884c2'},
  {id:'blanket-rabbit',name:'Chăn Choàng Thỏ Cưng',style:'cute',form:'blanket',head:'rabbit',base:'#f2ce60',trim:'#fff8ef',accent:'#e8ab42',hair:'#694c40',eye:'#ab8457'},
  {id:'blanket-alien',name:'Chăn Choàng Ngoài Hành Tinh',style:'cute',form:'blanket',head:'alien',base:'#99c95b',trim:'#f9f8e9',accent:'#c7e39a',hair:'#9295aa',eye:'#6ea05e'},
  {id:'starlight',name:'Hộ Vệ Ánh Sao',style:'royal',form:'uniform',head:'halo',base:'#e3effa',trim:'#5394d2',accent:'#f3cc59',hair:'#355da9',eye:'#5d96df',back:'star'},
  {id:'cocoa',name:'Một Tách Ca Cao',style:'street',form:'knit',head:'band',base:'#f0e8db',trim:'#68554e',accent:'#bc9665',hair:'#6b514b',eye:'#99a378',back:'bag'},
  {id:'soft-rabbit',name:'Thỏ Xinh Mềm Mại',style:'cute',form:'plush',head:'rabbit',base:'#fff3db',trim:'#e8dac1',accent:'#edb5b2',hair:'#eed899',eye:'#987357',back:'carrot'},
  {id:'soft-bear',name:'Gấu Xinh Mềm Mại',style:'cute',form:'plush',head:'bear',base:'#a7734c',trim:'#704d38',accent:'#eed5a4',hair:'#aaa0a2',eye:'#765957',back:'pillow'},
  {id:'pure-rabbit',name:'Thỏ Trong Sáng',style:'cute',form:'dress',head:'rabbit',base:'#abc8f3',trim:'#fff7ed',accent:'#4776b0',hair:'#f2e8d8',eye:'#658ac2',pet:'rabbit'},
  {id:'healing',name:'Thiên Thần Chữa Lành',style:'cute',form:'dress',head:'feather',base:'#96c7d9',trim:'#f1f6f4',accent:'#32657c',hair:'#edda8d',eye:'#b69238',back:'angel'},
  {id:'cupid',name:'Quỷ Cupid',style:'edgy',form:'dress',head:'horns',base:'#282731',trim:'#e3488d',accent:'#f4f0e9',hair:'#e4458e',eye:'#b95394',back:'bat'},
  {id:'blue-rush',name:'Blue Rush',style:'street',form:'uniform',head:'pilot',base:'#f0f3f5',trim:'#282d3b',accent:'#6797d2',hair:'#beddf5',eye:'#789bca',back:'bag'},
  {id:'school',name:'Đường Đến Trường Hối Hả',style:'street',form:'uniform',head:'band',base:'#f1f0df',trim:'#414849',accent:'#6f9b87',hair:'#8b8378',eye:'#77949e',back:'bag'},
  {id:'dream-sweet',name:'Giấc Mơ Ngọt Ngào',style:'cute',form:'pajama',head:'ribbon',base:'#d1bdec',trim:'#f5effa',accent:'#f1d778',hair:'#efcfae',eye:'#a587c4',back:'pillow'},
  {id:'dream-night',name:'Giấc Mơ Êm Đềm',style:'cute',form:'pajama',head:'band',base:'#e7ddf3',trim:'#ad94d3',accent:'#f3d97d',hair:'#4c515c',eye:'#7192b8',back:'pillow'},
];
export interface DiamondItem { id:string; collection:string; kind:WearKind; name:string; icon:string; price:number; style:Style; color:string; }
const SLOTS: Record<WearKind,{name:string;price:number;icon:string}> = {
  outfit:{name:'Áo / bộ đồ',price:80,icon:'👗'},pants:{name:'Quần / váy',price:50,icon:'👖'},shoes:{name:'Giày',price:30,icon:'👟'},
  hat:{name:'Mũ / tai',price:60,icon:'🎩'},glasses:{name:'Gương mặt / kính',price:30,icon:'👓'},jewelry:{name:'Tóc',price:50,icon:'💇'},
  wings:{name:'Cánh / áo choàng',price:120,icon:'🪽'},backpack:{name:'Phụ kiện',price:100,icon:'🎒'},pet:{name:'Thú đồng hành',price:150,icon:'🐇'},
};
export const DIAMOND_ITEMS: DiamondItem[] = DIAMOND_COLLECTIONS.flatMap(c => {
  const kinds:WearKind[] = ['outfit','pants','shoes','hat','glasses','jewelry'];
  if(c.back) kinds.push(['bat','angel','cape'].includes(c.back)?'wings':'backpack');
  if(c.pet) kinds.push('pet');
  return kinds.map(kind=>({id:`df_${c.id}_${kind}`,collection:c.id,kind,name:`${c.name} · ${SLOTS[kind].name}`,icon:SLOTS[kind].icon,price:SLOTS[kind].price,style:c.style,color:c.base}));
});
export const diamondItemById = new Map(DIAMOND_ITEMS.map(i=>[i.id,i]));
export function diamondCollection(id:string|null|undefined):DiamondCollection|undefined {
  const item=diamondItemById.get(id??'');
  return item?DIAMOND_COLLECTIONS.find(c=>c.id===item.collection):undefined;
}
export function collectionLook(id:string):Look {
  const look={...EMPTY_LOOK};
  for(const item of DIAMOND_ITEMS) if(item.collection===id) look[item.kind]=item.id;
  return look;
}