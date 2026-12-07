import * as T from 'three';
import { diamondCollection, diamondItemById, FASHION_ART as A, type DiamondCollection } from './diamond-fashion';

type V = [number,number,number];
// Meshes are in character-local units; thumbnails and every player share these factories.
export function fashionModel(id:string, detail:'full'|'sleeve'='full'):T.Group {
  const root=new T.Group(), collection=diamondCollection(id), item=diamondItemById.get(id);
  if(!collection || !item) return root;
  const c:DiamondCollection=collection;
  const materials=new Map<string,T.MeshStandardMaterial>();
  const mat=(color:string,metal=false)=>{
    const key=color+metal;let m=materials.get(key);
    if(!m){m=new T.MeshStandardMaterial({color,roughness:metal?0.28:0.72,metalness:metal?0.65:0,side:T.DoubleSide});materials.set(key,m);}return m;
  };
  function mesh(geo:T.BufferGeometry,col:string,pos:V=[0,0,0],scale:V=[1,1,1],rot:V=[0,0,0],parent:T.Group=root,metal=false){
    const m=new T.Mesh(geo,mat(col,metal));m.position.set(...pos);m.scale.set(...scale);m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  const ball=(col:string,pos:V,size:V,parent:T.Group=root)=>mesh(new T.SphereGeometry(1,16,12),col,pos,size,[0,0,0],parent);
  const box=(col:string,pos:V,size:V,parent:T.Group=root)=>mesh(new T.BoxGeometry(...size),col,pos,[1,1,1],[0,0,0],parent);
  const ring=(col:string,pos:V,r:number,t:number,rot:V=[0,0,0],parent:T.Group=root)=>mesh(new T.TorusGeometry(r,t,6,32),col,pos,[1,1,1],rot,parent);
  const line=(col:string,points:V[],r:number,parent:T.Group=root)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,r,5,false),col,[0,0,0],[1,1,1],[0,0,0],parent);
  const lathe=(col:string,points:[number,number][],pos:V,parent:T.Group=root)=>mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),32),col,pos,[1,1,1],[0,0,0],parent);
  function bow(pos:V,col=c.accent,size=1,parent:T.Group=root){
    for(const s of [-1,1]){ball(col,[pos[0]+s*0.012*size,pos[1],pos[2]],[0.014*size,0.009*size,0.005*size],parent);line(col,[[pos[0],pos[1],pos[2]],[pos[0]+s*0.009*size,pos[1]-0.013*size,pos[2]],[pos[0]+s*0.015*size,pos[1]-0.021*size,pos[2]]],0.003*size,parent);}
    ball(c.trim,pos,[0.005*size,0.005*size,0.005*size],parent);
  }
  function star(pos:V,r:number,col:string,parent:T.Group=root){
    const shape=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,rr=i%2?r*0.45:r;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
    mesh(new T.ExtrudeGeometry(shape,{depth:0.003,bevelEnabled:false}),col,pos,[1,1,1],[0,0,0],parent,col===A.gold);
  }
  function ear(form:string,s:number,parent:T.Group=root){
    const rabbit=form==='rabbit',cat=form==='cat'||form==='pilot';const x=s*0.073,y=rabbit?0.4:0.357;
    if(cat){mesh(new T.ConeGeometry(0.035,0.065,3),c.base,[x,y,0],[1,1,0.5],[0,0,-s*0.18],parent);mesh(new T.ConeGeometry(0.022,0.04,3),c.accent,[x,y,0.018],[1,1,0.3],[0,0,-s*0.18],parent);}
    else {ball(c.base,[x,y,0],[rabbit?0.025:0.035,rabbit?0.078:0.035,0.025],parent);ball(c.accent,[x,y,0.022],[rabbit?0.014:0.022,rabbit?0.06:0.022,0.006],parent);}
  }
  const fluffy=c.form==='plush'||c.form==='blanket';
  if(detail==='sleeve') {
    lathe(c.base,[[0.021,0],[0.022,-0.035],[0.025,-0.051],[0,-0.052]],[0,0,0]);
    ring(c.trim,[0,-0.047,0],0.022,0.004,[Math.PI/2,0,0]);
    if(c.form==='dress')bow([0,-0.045,0.024],c.accent,0.65);
    return root;
  }
  if(item.kind==='outfit'){
    if(fluffy){
      lathe(c.base,[[0,0.065],[0.053,0.07],[0.07,0.09],[0.075,0.13],[0.063,0.165],[0.04,0.186],[0,0.19]],[0,0,0]);
      ball(c.trim,[0,0.126,0.056],[0.039,0.048,0.014]);
      for(let i=0;i<3;i++)ball(c.accent,[0,0.095+i*0.024,0.072],[0.0035,0.0035,0.0035]);
      if(c.form==='blanket')for(let i=0;i<4;i++)star([0.035*Math.sin(i*2),0.075+i*0.025,0.071],0.009,c.trim);
      if(c.head==='cat')line(c.base,[[0,0.09,-0.06],[0.07,0.06,-0.1],[0.1,0.12,-0.13]],0.017);
      if(c.head==='bear'||c.head==='rabbit')ball(c.base,[0,0.09,-0.07],[0.019,0.019,0.018]);
      bow([0,0.18,0.055]);
    }else{
      lathe(c.base,[[0,0.09],[0.052,0.095],[0.059,0.13],[0.05,0.17],[0.027,0.19],[0,0.19]],[0,0,0]);
      for(const s of [-1,1]) mesh(new T.ConeGeometry(0.023,0.028,3),c.trim,[s*0.016,0.18,0.047],[1,1,0.3],[0,0,s*0.7]);
      if(c.form==='uniform'||c.form==='royal'){
        box(c.trim,[0,0.135,0.057],[0.006,0.066,0.003]);
        for(let i=0;i<4;i++)ball(c.accent,[0,0.105+i*0.016,0.061],[0.003,0.003,0.003]);
        mesh(new T.ConeGeometry(0.011,0.045,4),c.trim,[0.01,0.155,0.061],[1,1,0.3],[0,0,0.17]);
        box(c.trim,[0.031,0.15,0.049],[0.018,0.022,0.006]);star([0.031,0.152,0.055],0.006,c.accent);
      }else if(c.form==='dress'){
        bow([0,0.175,0.055],c.accent,1.4);box(c.accent,[0,0.115,0.057],[0.09,0.009,0.006]);
        for(const s of [-1,1])line(c.trim,[[s*0.03,0.166,0.049],[s*0.022,0.139,0.058],[s*0.012,0.12,0.061]],0.002);
      }else if(c.form==='knit'){
        for(let i=-3;i<=3;i++)line(c.trim,[[i*0.012,0.103,0.049],[i*0.012+0.003,0.126,0.057],[i*0.012-0.003,0.15,0.055],[i*0.012,0.166,0.048]],0.0012);
        bow([0,0.184,0.05],c.accent,0.7);
      }else if(c.form==='pajama'){
        for(let i=-2;i<=2;i++)box(c.trim,[i*0.018,0.13,0.055],[0.004,0.065,0.003]);star([0.027,0.158,0.063],0.012,c.accent);bow([0,0.18,0.06]);
      }else {for(const s of [-1,1])box(c.trim,[s*0.03,0.136,0.056],[0.009,0.074,0.004]);star([0,0.14,0.061],0.02,c.accent);}
    }
  }
  if(item.kind==='pants'){
    if(c.form==='dress'||c.id==='cocoa'){
      for(let layer=0;layer<2;layer++){
        lathe(layer?c.base:c.trim,[[0.044,0.11-layer*0.012],[0.058,0.09-layer*0.012],[0.083,0.055-layer*0.01],[0.084,0.05-layer*0.01]],[0,0,0]);
        ring(c.trim,[0,0.05-layer*0.01,0],0.081,0.004,[Math.PI/2,0,0]);
      }
      for(let i=0;i<12;i++){const a=i*Math.PI/6;line(c.accent,[[Math.sin(a)*0.048,0.1,Math.cos(a)*0.048],[Math.sin(a)*0.08,0.055,Math.cos(a)*0.08]],0.0015);}
      bow([0,0.1,-0.055],c.accent,1.6);
    }else{
      for(const s of [-1,1]){
        lathe(fluffy?c.base:c.trim,[[0.024,0.09],[0.027,0.06],[0.025,0.022],[0,0.021]],[s*0.027,0,0]);
        if(c.id==='blue-rush'){box(c.base,[s*0.049,0.06,0.004],[0.012,0.023,0.029]);ring(A.gold,[s*0.048,0.045,0.023],0.009,0.001);}
        if(c.form==='pajama')for(let j=0;j<3;j++)box(c.base,[s*0.026+(j-1)*0.013,0.05,0.025],[0.004,0.055,0.002]);
      }
    }
  }
  if(item.kind==='shoes'){
    ball(c.base,[0,-0.052,0.014],[0.03,0.018,0.044]);
    ball(c.trim,[0,-0.065,0.015],[0.031,0.008,0.044]);
    lathe(c.base,[[0.027,-0.049],[0.026,-0.024],[0,-0.022]],[0,0,0]);ring(c.trim,[0,-0.026,0],0.026,0.005,[Math.PI/2,0,0]);
    if(fluffy)for(const x of [-0.012,0,0.012])ball(c.accent,[x,-0.05,0.048],[0.005,0.005,0.003]);
    else {for(let i=0;i<3;i++)box(c.trim,[0,-0.04+i*0.004,0.039],[0.027,0.002,0.004]);bow([0,-0.024,0.029],c.accent,0.5);}
  }
  if(item.kind==='hat'){
    if(fluffy||['rabbit','bear','cat','hamster','alien','pilot'].includes(c.head)){
      // Open hood: the face remains visible through a forward-facing opening, never covered by a sphere.
      mesh(new T.SphereGeometry(0.108,24,16,Math.PI,Math.PI),c.base,[0,0.26,-0.008],[1,1,1]);
      ring(c.trim,[0,0.262,0.05],0.092,0.014,[0,0,0]);
      for(const s of [-1,1]){
        if(c.head==='alien'){line(c.base,[[s*0.055,0.335,0],[s*0.08,0.375,0],[s*0.09,0.382,0]],0.007);ball(c.accent,[s*0.09,0.383,0],[0.014,0.014,0.014]);}
        else ear(c.head,s);
        bow([s*0.067,0.297,0.067],c.accent,0.6);
      }
      if(c.head==='pilot')for(const s of [-1,1]){ball(A.dark,[s*0.038,0.32,0.057],[0.034,0.019,0.012]);ball(A.lens,[s*0.038,0.321,0.068],[0.027,0.014,0.004]);box(c.base,[s*0.091,0.22,0],[0.024,0.078,0.025]);}
    }else if(c.head==='horns'){
      line(c.base,[[-0.09,0.29,0],[-0.068,0.34,0],[0,0.354,0],[0.068,0.34,0],[0.09,0.29,0]],0.01);
      for(const s of [-1,1]){line(A.dark,[[s*0.055,0.335,0],[s*0.075,0.37,0],[s*0.05,0.403,0.003],[s*0.053,0.415,0.01]],0.013);bow([s*0.072,0.333,0.022],c.trim,0.9);}
    }else if(c.head==='halo'){
      ring(c.accent,[0,0.385,0],0.078,0.005,[Math.PI/2,0,0]);star([0,0.385,0.078],0.015,A.gold);
      for(const s of [-1,1])for(let i=0;i<3;i++)ball(c.trim,[s*(0.085+i*0.014),0.362-i*0.01,0],[0.025,0.012,0.007]);
    }else if(c.head==='crown'){
      mesh(new T.CylinderGeometry(0.08,0.078,0.025,24,1,true),A.gold,[0,0.34,0],[1,1,1],[0,0,0],root,true);
      for(let i=0;i<8;i++){const a=i*Math.PI/4;mesh(new T.ConeGeometry(0.016,0.047,4),A.gold,[Math.sin(a)*0.077,0.368,Math.cos(a)*0.077]);ball(c.accent,[Math.sin(a)*0.081,0.34,Math.cos(a)*0.081],[0.007,0.009,0.007]);}
    }else if(c.head==='santa'){
      lathe(c.trim,[[0.093,0.317],[0.095,0.33],[0.085,0.338],[0,0.338]],[0,0,0]);
      line(c.base,[[0,0.33,0],[0.015,0.38,0],[0.062,0.387,0],[0.085,0.36,0]],0.039);ball(A.white,[0.094,0.352,0],[0.019,0.019,0.019]);
    }else if(c.head==='straw'){
      mesh(new T.CylinderGeometry(0.12,0.12,0.01,32),c.base,[0,0.328,0]);ball(c.base,[0,0.34,0],[0.08,0.039,0.08]);ring(c.accent,[0,0.341,0],0.078,0.004,[Math.PI/2,0,0]);
    }else if(c.head==='feather'){
      for(const s of [-1,1])for(let i=0;i<5;i++)ball(A.white,[s*(0.064+i*0.014),0.33+i*0.014,-0.008],[0.012,0.035-i*0.003,0.008]);box(c.base,[-0.055,0.303,0.065],[0.028,0.009,0.006]);box(c.base,[-0.055,0.303,0.065],[0.009,0.028,0.006]);
    }else {
      line(c.trim,[[-0.085,0.278,0],[-0.07,0.329,0],[0,0.349,0],[0.07,0.329,0],[0.085,0.278,0]],0.008);
      if(c.head==='ribbon')bow([0,0.354,0.035],c.accent,2);
      else for(let i=0;i<2;i++)ball(c.accent,[0.064-i*0.01,0.326+i*0.007,0.035],[0.006,0.006,0.004]);
    }
  }
  if(item.kind==='jewelry'){
    mesh(new T.SphereGeometry(0.094,24,16,0,Math.PI*2,0,Math.PI*0.52),c.hair,[0,0.28,-0.004]);
    for(let i=0;i<7;i++){
      const x=(i-3)*0.021;line(c.hair,[[x*0.7,0.33,0.05],[x,0.303,0.073],[x*1.07,0.272+(i%3)*0.007,0.08]],0.015);
    }
    for(const s of [-1,1]){
      line(c.hair,[[s*0.078,0.3,-0.015],[s*0.087,0.255,0],[s*0.088,0.203,-0.006],[s*0.069,0.193,0]],0.019);
      if(['cupid','merry','dream-sweet'].includes(c.id)){ball(c.hair,[s*0.102,0.282,-0.035],[0.035,0.05,0.03]);line(c.hair,[[s*0.105,0.28,-0.03],[s*0.124,0.23,-0.02],[s*0.104,0.19,-0.02]],0.016);bow([s*0.09,0.3,0],c.accent,0.7);}
    }
    if(c.id==='starlight')for(const [i,color] of ['#e86877','#eac654','#8ac98c','#70b7e6'].entries())line(color,[[0.025+i*0.004,0.337,0.051],[0.04+i*0.004,0.315,0.078]],0.004);
  }
  if(item.kind==='glasses'){
    if(['cocoa','school','blue-rush','sand-snow'].includes(c.id)){
      for(const s of [-1,1]){
        if(c.id==='sand-snow')star([s*0.033,0.253,0.099],0.029,c.accent);
        else {ring(c.trim,[s*0.032,0.254,0.097],0.025,0.0025);if(c.id==='blue-rush')ball(A.lens,[s*0.032,0.254,0.098],[0.022,0.017,0.002]);}
      }box(c.trim,[0,0.254,0.098],[0.014,0.003,0.004]);
    }
    if(c.id==='santa-summer')for(let i=0;i<7;i++)ball(A.white,[(i-3)*0.018,0.207-Math.sin(i*Math.PI/6)*0.017,0.071],[0.016,0.02,0.012]);
  }
  if(item.kind==='wings'){
    for(const s of [-1,1]){
      const wing=new T.Group();wing.position.set(s*0.03,0.164,-0.043);wing.userData['flutter']=s;root.add(wing);
      if(c.back==='bat'){
        const sh=new T.Shape();sh.moveTo(0,0);sh.bezierCurveTo(s*0.07,0.06,s*0.11,0.09,s*0.14,0.07);sh.lineTo(s*0.12,-0.03);sh.quadraticCurveTo(s*0.09,0.014,s*0.08,-0.035);sh.quadraticCurveTo(s*0.046,-0.003,0,0);
        mesh(new T.ExtrudeGeometry(sh,{depth:0.004,bevelEnabled:false}),c.trim,[0,0,0],[1,1,1],[0,0,0],wing);
        line(c.base,[[0,0,0.005],[s*0.07,0.061,0.005],[s*0.14,0.07,0.005]],0.003,wing);
        line(c.base,[[s*0.07,0.061,0.006],[s*0.08,-0.03,0.006]],0.003,wing);
      }else if(c.back==='angel')for(let i=0;i<7;i++){
        const m=ball(A.white,[s*(0.038+i*0.015),0.025-i*0.011,0],[0.026,0.049-i*0.003,0.008],wing);m.rotation.z=-s*(0.45+i*0.09);
      }else {lathe(c.base,[[0.038,0.045],[0.065,0],[0.087,-0.11]],[0,0,0],wing);line(A.gold,[[s*0.04,0.04,0],[s*0.065,0,0],[s*0.085,-0.11,0]],0.003,wing);star([0,-0.06,-0.07],0.018,A.gold,wing);}
    }
    if(c.back==='bat')line(c.trim,[[0,0.105,-0.05],[0.025,0.04,-0.09],[0.07,0.065,-0.09]],0.005);
  }
  if(item.kind==='backpack'){
    const back=new T.Group();back.position.set(0,0.14,-0.07);back.userData['sway']=true;root.add(back);
    if(c.back==='key'){
      line(A.gold,[[0,0,0],[0,0,-0.042]],0.007,back);for(const s of [-1,1])ring(A.gold,[s*0.025,0,-0.045],0.024,0.005,[0,0,0],back);star([0,0,-0.05],0.012,A.gold,back);
    }else if(c.back==='carrot'){
      mesh(new T.ConeGeometry(0.032,0.12,20), '#ed963f',[0,0,-0.025],[1,1,1],[0,0,0.45],back);
      for(const s of [-1,0,1])ball('#73b66c',[s*0.016,0.075,-0.025],[0.009,0.03,0.006],back);
    }else if(c.back==='pillow'){
      ball(c.accent,[0,0,-0.02],[0.055,0.043,0.02],back);star([0,0,-0.044],0.021,c.trim,back);
    }else if(c.back==='star'){star([0,0,-0.02],0.065,c.trim,back);star([0,0,-0.025],0.042,A.gold,back);}
    else {ball(c.trim,[0,0,-0.012],[0.037,0.044,0.022],back);box(c.accent,[0,-0.015,-0.034],[0.045,0.023,0.012],back);ring(c.base,[0,0.045,-0.008],0.014,0.004,[0,0,0],back);}
  }
  if(item.kind==='pet'){
    root.position.set(0.19,0.03,-0.04);root.userData['bob']=true;
    ball(A.white,[0,0.03,0],[0.034,0.037,0.03]);ball(A.white,[0,0.079,0.004],[0.033,0.03,0.029]);
    for(const s of [-1,1]){ball(A.dark,[s*0.012,0.081,0.031],[0.003,0.004,0.003]);if(c.pet==='rabbit')ball(A.white,[s*0.017,0.122,0],[0.009,0.029,0.008]);}
    if(c.pet==='rabbit')for(const s of [-1,1])for(let i=0;i<3;i++)ball(c.base,[s*(0.035+i*0.009),0.05+i*0.009,-0.007],[0.016,0.01,0.006]);
    else {ball('#e69a43',[0,0.074,0.036],[0.005,0.004,0.014]);mesh(new T.ConeGeometry(0.033,0.04,20),c.accent,[0,0.118,0]);}
  }
  return root;
}

export function disposeFashion(root:T.Object3D){
  const geometry=new Set<T.BufferGeometry>(), materials=new Set<T.Material>();
  root.traverse(o=>{if(o instanceof T.Mesh){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
  geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}

export function portraitScene(c:DiamondCollection):T.Group {
  const root=new T.Group();
  const skin=new T.Mesh(new T.SphereGeometry(0.09,24,18),new T.MeshStandardMaterial({color:A.skin,roughness:0.7}));skin.position.y=0.255;root.add(skin);
  for(const s of [-1,1]){
    const eye=new T.Mesh(new T.SphereGeometry(1,12,10),new T.MeshBasicMaterial({color:c.eye}));eye.position.set(s*0.031,0.254,0.081);eye.scale.set(0.014,0.019,0.007);root.add(eye);
    const shine=new T.Mesh(new T.SphereGeometry(0.005,8,6),new T.MeshBasicMaterial({color:A.white}));shine.position.set(s*0.031+0.003,0.26,0.088);root.add(shine);
    const arm=new T.Group();arm.position.set(s*0.07,0.17,0);arm.rotation.z=s*0.15;arm.add(fashionModel(`df_${c.id}_outfit`,'sleeve'));root.add(arm);
    const foot=new T.Group();foot.position.set(s*0.027,0.07,0);foot.add(fashionModel(`df_${c.id}_shoes`));root.add(foot);
  }
  for(const kind of ['outfit','pants','jewelry','hat','glasses','wings','backpack'] as const)root.add(fashionModel(`df_${c.id}_${kind}`));
  return root;
}