// Star Sovereign II marker block ANIM — extracted verbatim from index.html (main 38a5564)
// Read-only reference. Do not edit here; the live copy is in index.html.
/*ANIM-BEGIN*/
// Star Sovereign animation toolkit (AN). Deterministic: every frame is a pure function of t, so scenes can be scrubbed and exported frame-exact.
// A scene = {W,H,dur,voices,setup(params)->{draw(g,t)}}. Pixel art is drawn on a small canvas (180x100) and scaled up with nearest-neighbour.
const AN=(()=>{
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,seg=(t,a,b)=>clamp((t-a)/(b-a)),ease=x=>x*x*(3-2*x),lerp=(a,b,x)=>a+(b-a)*x;
function rng(seed){let s=(seed>>>0)||1;return()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const hx=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],bay=(x,y)=>(BAY[(y&3)*4+(x&3)]+.5)/16;
// ---- drawing primitives (all on whole pixels) ----
function rect(g,x,y,w,h,c,a){g.globalAlpha=a==null?1:a;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);g.globalAlpha=1}
function px(g,x,y,c,a){rect(g,x,y,1,1,c,a)}
function line(g,x0,y0,x1,y1,c,a,th){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy,n=0;g.globalAlpha=a==null?1:a;g.fillStyle=c;th=th||1;for(;n++<400;){g.fillRect(x0,y0-(th>>1),1,th);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}g.globalAlpha=1}
function ring(g,cx,cy,rx,ry,c,a){const n=Math.max(12,Math.round((rx+ry)*3));g.globalAlpha=a;g.fillStyle=c;for(let i=0;i<n;i++){const t=i/n*6.2832;g.fillRect(Math.round(cx+Math.cos(t)*rx),Math.round(cy+Math.sin(t)*ry),1,1)}g.globalAlpha=1}
function disc(g,cx,cy,r,c,a){g.globalAlpha=a;g.fillStyle=c;r=Math.max(0,r);for(let y=-r;y<=r;y++){const w=Math.round(Math.sqrt(r*r-y*y));g.fillRect(Math.round(cx-w),Math.round(cy+y),w*2+1,1)}g.globalAlpha=1}
// layered pixel fireball: white core, expanding ember cloud that cools orange -> red -> ash
function boom(g,x,y,u,sz,k){if(u<0||u>=1)return;const cols=['#fff4d0','#ffd36b','#ff9a3c','#e8521f','#8a2a18','#4a4038'],ci=Math.min(5,Math.floor(u*6));
 if(u<.16)disc(g,x,y,Math.round(sz*.55*(1-u/.16)+1),'#ffffff',1);
 for(let i=0;i<11;i++){const a=i*.571+k*1.3,rd=sz*(.15+u*.95)*(.55+.45*((i*7+k)%5)/4),r2=Math.max(0,Math.round(sz*(.42-.3*u)*(.6+.4*((i*3+k)%4)/3)));disc(g,x+Math.cos(a)*rd,y+Math.sin(a)*rd*.85,r2,cols[Math.min(5,ci+(i%3===0?1:0))],(1-u*u)*.95)}
 if(u<.6)ring(g,x,y,sz*(.5+u*1.5),sz*(.5+u*1.5)*.8,'#ffd9a0',(1-u/.6)*.55)}
function noise2(seed){const h=(x,y)=>{let n=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1013904223))|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
 return(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);return lerp(lerp(h(xi,yi),h(xi+1,yi),u),lerp(h(xi,yi+1),h(xi+1,yi+1),u),v)}}
// ---- ships: procedural hull, faces right, engine at the left ----
function ship(style,L,H,seed,P){
 let __d=false;try{__d=!!dlc||!!(RUNA&&RUNA.mm)}catch(e){}if(__d&&window.R3&&R3.L&&R3.L.vShip&&(style==='vorrani'||style==='thal')){const LB=R3.L,v=style==='vorrani',raw=v?LB.vShip(L,Math.max(8,H*1.15),seed,{rim:'#ffcf9a'}):LB.tShip(L,Math.max(7,H*1.05),seed,{}),cc=LB.trim(raw),W2=cc.width,H2=cc.height,ff=mk(W2,H2),fg=ff.getContext('2d');fg.translate(W2,0);fg.scale(-1,1);fg.drawImage(cc,0,0);return v?{c:cc,f:ff,w:W2,h:H2,L,cy:H2>>1,tail:1,nose:L}:{c:ff,f:cc,w:W2,h:H2,L,cy:H2>>1,tail:1,nose:L}}
 const r=rng(seed),W=L+3,HH=H+8,c=mk(W,HH),g=c.getContext('2d'),cy=HH>>1,half=[];
 for(let x=0;x<L;x++){const u=x/(L-1);let h;
  if(style==='thal')h=u<.18?H*.22:u<.6?H*.5:u<.84?H*.34:Math.max(.8,H*.18*(1-(u-.84)/.16)+.6);
  else if(style==='vorrani')h=H*.46*Math.pow(Math.sin(Math.PI*Math.min(1,u*.92+.05)),.55)*(1-Math.pow(u,6)*.85);
  else if(style==='celest')h=H*.5*Math.pow(Math.sin(Math.PI*Math.min(1,u*.98+.01)),.8);
  else h=u<.72?H*.46:Math.max(.8,H*.46*(1-(u-.72)/.28)+.5);
  half.push(Math.max(1,Math.round(h)))}
 const fill=(x,y,col)=>{g.fillStyle=col;g.fillRect(x,y,1,1)};
 for(let x=0;x<L;x++){const h=half[x];for(let dy=-h;dy<h;dy++){const k=(dy+h)/(2*h);fill(x+1,cy+dy,k<.3?P.hi:k<.72?P.mid:P.dk)}}
 // panel seams and windows
 for(let x=3;x<L-3;x+=style==='thal'?6:5){const h=half[x];if(h>2)for(let dy=-h+1;dy<h-1;dy++)if((dy+x)%3)fill(x+1,cy+dy,P.dk)}
 const nw=Math.max(3,L>>2);for(let i=0;i<nw;i++){const x=2+Math.floor(r()*(L*.7)),h=half[x];if(h>2){const dy=Math.floor((r()-.5)*(h*1.2));fill(x+1,cy+dy,P.w)}}
 if(style==='thal'){for(const u of[.3,.52]){const x=Math.floor(L*u);g.fillStyle=P.mid;g.fillRect(x,cy-half[x]-2,4,2);g.fillStyle=P.hi;g.fillRect(x,cy-half[x]-2,4,1);g.fillStyle=P.mid;g.fillRect(x,cy+half[x],4,2);g.fillStyle=P.dk;g.fillRect(x,cy+half[x]+1,4,1);fill(x+4,cy-half[x]-1,P.acc)}
  g.fillStyle=P.acc;g.fillRect(Math.floor(L*.2),cy-1,Math.floor(L*.5),1)}
 if(style==='vorrani'){for(const u of[.22,.36,.5,.64]){const x=Math.floor(L*u),h=half[x],n=u<.4?3:2;for(let k=1;k<=n;k++){fill(x+1,cy-h-k,k===n?P.acc:P.mid);fill(x+1,cy+h+k-1,k===n?P.acc:P.dk)}}
  g.fillStyle=P.acc;for(let x=Math.floor(L*.55);x<L-2;x+=2)fill(x+1,cy-1,P.acc)}
 if(style==='celest'){g.fillStyle=P.acc;g.fillRect(Math.floor(L*.15),cy,Math.floor(L*.7),1)}
 if(style==='kethari'){for(const u of[.25,.5]){const x=Math.floor(L*u);g.fillStyle=P.hi;g.fillRect(x,cy-half[x]-2,5,2);g.fillStyle=P.acc;g.fillRect(x+1,cy-half[x]-2,3,1)}}
 // outline: opaque pixel with a transparent 4-neighbour
 const d=g.getImageData(0,0,W,HH),dd=d.data,o=hx(P.o),op=(x,y)=>x>=0&&y>=0&&x<W&&y<HH&&dd[(y*W+x)*4+3]>0,edge=[];
 for(let y=0;y<HH;y++)for(let x=0;x<W;x++)if(op(x,y)&&!(op(x-1,y)&&op(x+1,y)&&op(x,y-1)&&op(x,y+1)))edge.push([x,y]);
 for(const[x,y]of edge){g.fillStyle=y<cy?P.hi:P.o;if(y<cy&&op(x,y+1)&&!op(x,y-1))g.fillStyle=P.hi;else g.fillStyle=P.o;g.fillRect(x,y,1,1)}
 for(let x=2;x<L-2;x++){const h=half[x];if(!op(x+1,cy-h-1))continue}
 const f=mk(W,HH),fg=f.getContext('2d');fg.translate(W,0);fg.scale(-1,1);fg.drawImage(c,0,0);
 return{c,f,w:W,h:HH,L,cy,tail:1,nose:L}}
function put(g,sp,x,y,o){o=o||{};g.globalAlpha=o.a==null?1:o.a;g.drawImage(o.flip?sp.f:sp.c,Math.round(x-sp.w/2),Math.round(y-sp.h/2));g.globalAlpha=1}
// ---- planets: dithered sphere lit from behind (thin bright crescent), dark side with city lights ----
function planetBody(pal,R,seed,Ld,rr,po){
 // po.hq (12-01): 9-tone ramp, finer terrain, coast glints, cloud bands, ice caps, two-tone atmosphere. Without it the old look is unchanged.
 if(po&&po.hq)return planetHQ(pal,R,seed,Ld,rr);
 const M=5,D=R*2+M*2,c=mk(D,D),g=c.getContext('2d'),im=g.createImageData(D,D),d=im.data,n1=noise2(seed),n2=noise2(seed+7),rp=pal.ramp.map(hx),at=hx(pal.atm),mask=new Uint8Array(D*D);
 for(let y=0;y<D;y++)for(let x=0;x<D;x++){const nx=(x-D/2+.5)/R,ny=(y-D/2+.5)/R,r2=nx*nx+ny*ny,o=(y*D+x)*4;
  if(r2<=1){const nz=Math.sqrt(1-r2),lon=Math.atan2(nx,nz),lat=Math.asin(ny),f=n1(lon*2.4+3,lat*2.8+3)*.6+n1(lon*5,lat*6)*.3+n2(lon*11,lat*12)*.1,land=f>.5,lit=nx*Ld[0]+ny*Ld[1]+nz*Ld[2];
   let s=lit>0?Math.pow(lit,.65)*.95:0;s+=(land?.09:0)+(f-.5)*.22;if(lit<=0)s=Math.max(0,s*.28+(land?.1:.02));s+=Math.pow(r2,7)*(lit>-.15?.45:.07);
   const lv=Math.min(4,Math.floor(clamp(s)*4+bay(x,y)));d[o]=rp[lv][0];d[o+1]=rp[lv][1];d[o+2]=rp[lv][2];d[o+3]=255;if(lit<-.06&&r2<.86&&(land||f>.46))mask[y*D+x]=1}
  else if(r2<=1.15){const rr2=Math.sqrt(r2),lt=clamp((nx/rr2*Ld[0]+ny/rr2*Ld[1])*1.8),a=(1.15-r2)/.15*lt*.9;if(a>bay(x,y)){d[o]=at[0];d[o+1]=at[1];d[o+2]=at[2];d[o+3]=255}}}
 g.putImageData(im,0,0);return planetLights(c,D,R,mask,rr)}
function planetHQ(pal,R,seed,Ld,rr){
 const M=7,D=R*2+M*2,c=mk(D,D),g=c.getContext('2d'),im=g.createImageData(D,D),d=im.data,n1=noise2(seed),n2=noise2(seed+7),n3=noise2(seed+13),mask=new Uint8Array(D*D);
 const r5=pal.ramp.map(hx),rp=[];for(let i=0;i<4;i++){rp.push(r5[i]);rp.push(r5[i].map((v,k)=>Math.round((v+r5[i+1][k])/2)))}rp.push(r5[4]);
 const at=hx(pal.atm),at2=at.map(v=>Math.round(v*.55+255*.45));
 for(let y=0;y<D;y++)for(let x=0;x<D;x++){const nx=(x-D/2+.5)/R,ny=(y-D/2+.5)/R,r2=nx*nx+ny*ny,o=(y*D+x)*4;
  if(r2<=1){const nz=Math.sqrt(1-r2),lon=Math.atan2(nx,nz),lat=Math.asin(ny),f=n1(lon*2.4+3,lat*2.8+3)*.55+n1(lon*5,lat*6)*.27+n2(lon*11,lat*12)*.12+n2(lon*23,lat*25)*.06,land=f>.5,lit=nx*Ld[0]+ny*Ld[1]+nz*Ld[2];
   const cl=n3(lon*3.2+9,lat*10+2)*.65+n3(lon*8,lat*20)*.35,cloud=cl>.6?clamp((cl-.6)*6):0,ice=Math.abs(lat)>1.18;
   let s=lit>0?Math.pow(lit,.6)*.95:0;s+=(land?.1+(f-.5)*.5:(f-.5)*.3);if(land&&f<.515&&lit>.05)s+=.12;if(ice)s+=lit>0?.35:.05;
   if(lit<=0)s=Math.max(0,s*.25+(land?.08:.02));else s=s*(1-cloud*.55)+cloud*.55*(.45+lit*.6);
   s+=Math.pow(r2,7)*(lit>-.15?.5:.07);
   const lv=Math.min(8,Math.floor(clamp(s)*8+bay(x,y)));d[o]=rp[lv][0];d[o+1]=rp[lv][1];d[o+2]=rp[lv][2];d[o+3]=255;if(lit<-.06&&r2<.88&&(land||f>.47)&&cloud<.5&&!ice)mask[y*D+x]=1}
  else if(r2<=1.2){const rr2=Math.sqrt(r2),lt=clamp((nx/rr2*Ld[0]+ny/rr2*Ld[1])*1.8+.05),a=(1.2-r2)/.2*lt;if(a>bay(x,y)*.95){const k=r2<1.07?at2:at;d[o]=k[0];d[o+1]=k[1];d[o+2]=k[2];d[o+3]=255}}}
 g.putImageData(im,0,0);return planetLights(c,D,R,mask,rr)}
function planetLights(c,D,R,mask,rr){
 // city lights: hubs with gaussian scatter, plus a few thin roads
 const lights=[],cands=[];for(let i=0;i<D*D;i++)if(mask[i])cands.push(i);
 const gs=()=>(rr()+rr()+rr()-1.5)*2;
 for(let h=0;h<20&&cands.length;h++){const k=cands[Math.floor(rr()*cands.length)],hx0=k%D,hy0=Math.floor(k/D),n=14+Math.floor(rr()*30),sp=2.2+rr()*4.5;
  lights.push({x:hx0-D/2,y:hy0-D/2,b:2});for(let i=0;i<n;i++){const x=Math.round(hx0+gs()*sp),y=Math.round(hy0+gs()*sp*.8);if(x>=0&&y>=0&&x<D&&y<D&&mask[y*D+x])lights.push({x:x-D/2,y:y-D/2,b:0})}}
 for(let i=0;i<60&&cands.length;i++){const k=cands[Math.floor(rr()*cands.length)];lights.push({x:k%D-D/2,y:Math.floor(k/D)-D/2,b:0})}
 const seen=new Set();const L2=lights.filter(l=>{const key=Math.round(l.x)+','+Math.round(l.y);if(seen.has(key))return false;seen.add(key);return true});
 return{c,D,R,lights:L2.map(l=>({...l,ph:rr()*6.28,w:rr()<.28}))}}
// ---- palettes ----
const STY={
 Vorrani:{style:'vorrani',P:{hi:'#c9553f',mid:'#8e2f2c',dk:'#4d1a1f',o:'#240b0f',w:'#ffb35c',acc:'#d9cfae'},trail:'#ff9a3c',shot:'#ffb35c',deb:['#8e2f2c','#4d1a1f','#d9cfae']},
 Celest:{style:'celest',P:{hi:'#f4ecd0',mid:'#c8b98a',dk:'#7d7258',o:'#38331f',w:'#fff6c8',acc:'#ffe9a8'},trail:'#ffe9a8',shot:'#fff2b8',deb:['#c8b98a','#7d7258','#fff6c8']},
 Kethari:{style:'kethari',P:{hi:'#9fd8ff',mid:'#4f8fbf',dk:'#27476b',o:'#0e1d35',w:'#e9f7ff',acc:'#6fe0ff'},trail:'#7fe9ff',shot:'#9fe8ff',deb:['#4f8fbf','#27476b','#9fd8ff']},
 Thal:{style:'thal',P:{hi:'#a6b8ae',mid:'#6f8a80',dk:'#3a5048',o:'#17231f',w:'#ffb347',acc:'#7fd0a0'},trail:'#8fe0c0',shot:'#b8f0d0',deb:['#6f8a80','#3a5048','#a6b8ae']}};
const PL={
 Thal:{ramp:['#070c0c','#13201d','#2a4a40','#5b8a78','#b4d8c4'],atm:'#8fe0c0',light:'#d8f0e4'},
 Vorrani:{ramp:['#0e0608','#2a1013','#5a2321','#9a4234','#e8a088'],atm:'#ff9a6c',light:'#ffb35c'},
 Celest:{ramp:['#09090f','#1c1a2a','#4a4568','#9a93bd','#f0e8ff'],atm:'#d8d0ff',light:'#fff0b8'},
 Kethari:{ramp:['#060a12','#0e1c34','#22507f','#4f9ad0','#c0e8ff'],atm:'#7fc8ff',light:'#8fefff'}};
const SCENES={};
// ---- Fleet ending: forces drive forward (win) or are pushed back (loss), then the losing homeworld is bombarded ----
SCENES.fleet={W:360,H:200,dur:40,
 // v8 (12-01): four acts, 40 s. 1 CLASH (0-11): the losing side is battered in deep space. 2 RETREAT (11-17): its survivors break and run for home,
 // a straggler is picked off, the winners give chase (stars streak). 3 LAST STAND (17-31): above the homeworld, 6 defence platforms (gun batteries,
 // missile silos, railguns) and the surviving ships fight back; p.dark platforms sit dark and sparking (sabotage) and die first; the more platforms
 // fight, the more attackers they kill (0-3) and the worse the attackers' damage. The defending flagship dies last. 4 BOMBARDMENT (31-40): the v7 lances.
 // Ships show damage in stages and break in two; weapons = shells (flak on misses), missile salvos (point-defence kills), railguns (punch-through).
 // p = {win, few, emp, neutrals, seed, dark: platforms disabled (0-4)}
 voices:[{id:'v1',t0:1.0,t1:9.5},{id:'v2',t0:26.0,t1:30.4},{id:'v3',t0:30.5,t1:31.6},{id:'v4',t0:32.0,t1:35.0},{id:'v5',t0:35.1,t1:37.2},{id:'v6',t0:37.3,t1:39.6}],
 setup(p){
  const W=360,H=200,win=p.win!==false,emp=p.emp||'Vorrani',nl=p.neutrals==null?2:Math.min(2,p.neutrals),mirror=!win,few=!!p.few&&!win;
  const AE=win?emp:'Thal',DE=win?'Thal':emp,SA=STY[AE],SD=STY[DE],PN=PL[DE],r=rng(p.seed||4242);
  const RAIL={Vorrani:'#ff4f7a',Thal:'#7fffd8',Celest:'#fff2a0',Kethari:'#7fd8ff'},MEX={Vorrani:'#ffb35c',Thal:'#c8ffe4',Celest:'#fff6c8',Kethari:'#bff4ff'};
  const LCOL={Vorrani:['#fff4d8','#ffb347','#ff4a3c','#b0206e'],Thal:['#f0fff8','#8affd8','#2fc0b0','#5a4aff'],Celest:['#fffbe8','#ffe9a8','#ffb070','#c060ff'],Kethari:['#f0fbff','#9fe8ff','#3aa0ff','#7a40ff']};
  const LC=LCOL[AE]||LCOL.Vorrani;
  const K={flag:[92,34],cap:[64,24],esc:[36,14]},SPA={},SPD={};
  for(const k in K){SPA[k]=ship(SA.style,K[k][0],K[k][1],k.length*7+1,SA.P);SPD[k]=ship(SD.style,K[k][0],K[k][1],k.length*9+3,SD.P)}
  const FA=[['flag',100,100],['cap',76,64],['cap',76,136],['esc',52,34],['esc',48,84],['esc',48,118],['esc',52,168]].map(a=>({k:a[0],x:a[1],y:a[2]}));
  const FD=[['flag',258,100],['cap',282,62],['cap',282,138],['esc',306,34],['esc',310,86],['esc',310,116],['esc',306,168]].map(a=>({k:a[0],x:a[1],y:a[2]}));
  const present=i=>!few||[0,4,6].includes(i),STRAG=few?4:5;
  // deaths (act 1 clash, act 2 straggler, act 3 last stand; the defending flagship dies last)
  const dieD=Array(7).fill(null),dieA=Array(7).fill(null);
  Object.entries(few?{4:13.2,6:25.6,0:28.9}:{4:3.0,6:5.2,1:8.0,5:13.2,3:21.8,2:25.6,0:28.9}).forEach(([i,d])=>dieD[i]=d);
  dieA[3]=6.4;
  // planet + platforms
  const R=96,PXF=290,PX=t=>lerp(640,PXF,ease(seg(t,16.4,20))),PY=104,Ld=(()=>{const v=[.88,-.22,-.4],m=Math.hypot(...v);return v.map(a=>a/m)})();
  const PLT=[[-80,-86,'gun'],[-100,-30,'rail'],[-104,22,'gun'],[-86,72,'mis'],[-62,-74,'mis'],[-70,86,'rail']].map(a=>({x:a[0],y:a[1],ty:a[2]}));
  const nDark=Math.max(0,Math.min(4,p.dark==null?0:p.dark|0)),dk=[];{const ord=[2,4,0,5,1,3];for(let k=0;k<nDark;k++)dk.push(ord[(k+((p.seed||0)%3))%6])}
  PLT.forEach((q,k)=>q.dark=dk.includes(k));const active=PLT.filter(q=>!q.dark).length;
  {let a=0,b=0;const nA=active-PLT.filter(q=>!q.dark).length;PLT.forEach(q=>{if(q.dark)q.die=19.9+(a++)*.6});const act=PLT.filter(q=>!q.dark);act.forEach((q,k)=>q.die=23.2+k*(7/Math.max(1,act.length-1||1)))}
  // the more platforms fight, the more attackers they take with them
  const lossA=Math.max(0,Math.min(3,active-2));[[5,22.6],[4,25.0],[2,27.4]].slice(0,lossA).forEach(([i,d])=>dieA[i]=d);
  // ---- positions
  const bob=(i,t,a)=>Math.sin(t*1.3+i*1.7)*a*2,lean={};
  const DS={0:[-104,100],1:[-120,52],2:[-122,150],3:[-126,44],4:[-128,170],5:[-124,76],6:[-124,136]};
  const fleeT=i=>11.1+i*.14+(i===STRAG?.5:0);
  const pA=(i,t)=>{let x=FA[i].x+28*ease(seg(t,.2,11))+18*ease(seg(t,12,14.5))-70*ease(seg(t,14.5,19.5))+bob(i,t,.6),y=FA[i].y+bob(i+3,t,1.1);const L=lean['A'+i];if(L){const u=seg(t,L.t0,L.d);x-=u*u*4;y+=u*u*L.dy}return[x,y]};
  const pD=(i,t)=>{let x,y;if(t<17){x=FD[i].x+ease(seg(t,1,10))*20+bob(i,t,.6);y=FD[i].y+bob(i+3,t,1.1);const ft=fleeT(i),u=ease(seg(t,ft,ft+2.6));x+=u*(i===STRAG?16:320);y+=u*(i===STRAG?6:(FD[i].y<100?-10:10))}
   else{const s=DS[i];x=PX(t)+s[0]+bob(i,t,.6);y=s[1]+bob(i+3,t,1.1)}const L=lean['D'+i];if(L){const u=seg(t,L.t0,L.d);x+=u*u*4;y+=u*u*L.dy}return[x,y]};
  const pP=(k,t)=>[PX(t)+PLT[k].x,PY+PLT[k].y];
  const DIE=S=>S==='A'?dieA:dieD,F=S=>S==='A'?FA:FD,STS=S=>S==='A'?SA:SD;
  const fleeing=(i,t)=>t>=fleeT(i)&&t<17;
  const face=(S,i,t)=>S==='A'?1:S==='P'?-1:fleeing(i,t)?1:-1;
  const live=(S,i,t)=>{if(S==='P')return t<PLT[i].die+.01;if(S==='D'&&!present(i))return false;const d=DIE(S)[i];return d==null||t<d};
  const pos=(S,i,t)=>S==='A'?pA(i,t):S==='D'?pD(i,t):pP(i,t);
  const onScr=(S,i,t)=>{const[x]=pos(S,i,t);return x>-20&&x<W+10};
  const armed=(S,i,t)=>live(S,i,t)&&onScr(S,i,t)&&(S==='P'?!PLT[i].dark&&t>19.6:S==='D'?!fleeing(i,t):true);
  const shipSp=(S,i)=>(S==='A'?SPA:SPD)[F(S)[i].k];
  const muz=(S,i,t)=>{const[x,y]=pos(S,i,t);if(S==='P')return[x-8,y];const sp=shipSp(S,i);return[x+face(S,i,t)*(sp.L/2-2),y]};
  // ---- planet surface
  const pl=planetBody(PN,R,p.seed||77,Ld,rng(99),{hq:1}),TS=24;
  const SK=[[-52,-8,20,7.3],[-68,24,22,7.9],[-40,-44,18,8.4],[-20,20,24,8.9],[-64,-28,22,9.3],[-8,-20,20,9.7],[-44,52,22,10.1],[4,44,20,10.5],[-28,-64,18,10.8],[-76,-56,16,11.2]].map(s=>[s[0],s[1],s[2],s[3]+TS]);
  const neutralsAt=[[-20,20,3],[4,44,7]].slice(0,nl);
  const lights=pl.lights.map(l=>{let ext=null;for(const s of SK){const d=Math.hypot(l.x-s[0],l.y-s[1]);if(d<s[2]*1.2){const e=s[3]+.08+d*.04+r()*.25;if(ext==null||e<ext)ext=e}else if(d<s[2]*2&&r()<.5){const e=s[3]+.5+d*.05+r()*.6;if(ext==null||e<ext)ext=e}}
   if(ext==null&&r()<.3)ext=35.6+r()*2.2;return{...l,ext}});
  const fire=SK.map(s=>{const dots=[],rad=Math.round(s[2]*1.15);for(let y=-rad;y<=rad;y++)for(let x=-rad;x<=rad;x++){const d=Math.hypot(x,y*1.15)/s[2];if(d<=1.1&&Math.hypot(s[0]+x,s[1]+y)<R-1)dots.push({x:Math.round(s[0])+x,y:Math.round(s[1])+y,d:d+(r()-.5)*.45,ph:r()*6.28})}return dots});
  const cracks=SK.map(s=>{const out=[];for(let k=0;k<4;k++){let a=k/4*6.28+r()*.9,x=s[0],y=s[1];const pts=[[x,y]];for(let j=0;j<6;j++){a+=(r()-.5)*.8;x+=Math.cos(a)*s[2]*.2;y+=Math.sin(a)*s[2]*.18;if(Math.hypot(x,y)>R-2)break;pts.push([x,y])}out.push(pts)}return out});
  const P=[],sparks=(t,x,y,n,cols,sp,life,dir,cone)=>{for(let i=0;i<n;i++){const a=dir==null?r()*6.28:dir+(r()-.5)*(cone||1),v=sp*(.3+r()*.7);P.push({t0:t,x,y,vx:Math.cos(a)*v*2,vy:Math.sin(a)*v*2,g:0,life:life*(.5+r()*.5),c:cols[Math.floor(r()*cols.length)],a:1,sz:r()<.4?3:2})}};
  const shakes=[];
  // ---- weapons: events {w,S,si,T,ti,t,th,hit,dmg,off,cv,pd}
  const EV=[],TT={shell:.5,mis:1.0},PTY={shell:'gun',mis:'mis',rail:'rail'};
  const shooters=(side,t,w)=>{const o=[];if(side==='A'){FA.forEach((s,j)=>{if(armed('A',j,t)&&(w==='rail'?['flag','cap'].includes(s.k):w==='mis'?s.k!=='flag':true))o.push(['A',j])})}
   else{FD.forEach((s,j)=>{if(armed('D',j,t)&&(w==='rail'?['flag','cap'].includes(s.k):w==='mis'?s.k!=='flag':true))o.push(['D',j])});PLT.forEach((q,k)=>{if(armed('P',k,t)&&q.ty===PTY[w]){o.push(['P',k]);o.push(['P',k])}})}return o};
  const sideOf=T=>T==='A'?'DP':'A';
  const shoot=(w,T,ti,th,o)=>{o=o||{};const t=w==='rail'?th:th-(TT[w]+(w==='mis'?r()*.2:0));if(t<.55)return null;let src=o.src;if(!src){const c=shooters(sideOf(T),Math.max(.6,t),w);if(!c.length)return null;src=c[Math.floor(r()*c.length)]}
   if(!armed(src[0],src[1],t))return null;const e={w,S:src[0],si:src[1],T,ti,t,th,hit:o.hit!==false,dmg:o.dmg!=null?o.dmg:(w==='rail'?2:1),off:o.off||[0,0],cv:(r()-.5)*70,pd:null};EV.push(e);return e};
  const salvo=(T,ti,th,n,o)=>{o=o||{};const c=shooters(sideOf(T),th-1.1,'mis');if(!c.length)return;const src=c[Math.floor(r()*c.length)];for(let k=0;k<n;k++){const e=shoot('mis',T,ti,th+k*.08,{src,hit:!o.miss,off:o.miss?[(r()-.5)*30,(r()-.5)*30]:[0,0]});if(e&&(o.pd===k||o.miss&&k%2===0)&&T!=='P'&&live(T,ti,th-.3)){e.pd=e.t+(e.th-e.t)*(.6+r()*.2);e.hit=false}}};
  const killer=(T,ti,d)=>{if(T==='A'){const rc=shooters('DP',d,'rail');if(rc.length&&r()<.7)return shoot('rail',T,ti,d,{src:rc[0],dmg:3});return salvo(T,ti,d-.16,3,{})}
   if(armed('A',0,d-.4)&&r()<.75)return shoot('rail',T,ti,d,{src:['A',0],dmg:3});const rc=shooters('A',d,'rail');if(rc.length)return shoot('rail',T,ti,d,{src:rc[0],dmg:3});salvo(T,ti,d-.16,3,{})};
  for(const S of['A','D'])DIE(S).forEach((d,i)=>{if(d==null||(S==='D'&&!present(i)))return;const t0=Math.max(.95,d-2.4),n=d>20?5:4;
   for(let k=0;k<n;k++){const th=t0+(d-.35-t0)*k/(n-1);if(k%2)salvo(S,i,th,3,{pd:2});else shoot('shell',S,i,th)}killer(S,i,d);lean[S+i]={t0:d-1.1,d,dy:(r()<.5?-1:1)*(3+r()*3)}});
  // platforms: dark ones die to a single railgun shot; active ones are worn down first
  PLT.forEach((q,k)=>{if(!q.dark){shoot('shell','P',k,q.die-1.6);shoot('mis','P',k,q.die-.9)}const rc=shooters('A',q.die,'rail');shoot('rail','P',k,q.die,{src:rc.length?rc[k%rc.length]:['A',0],dmg:3})});
  // survivors take damage; the attackers' damage scales with how many platforms fight
  FA.forEach((s,i)=>{if(dieA[i]!=null)return;const n=(s.k==='flag'?1:1)+Math.round(active*.5);for(let k=0;k<n;k++){const th=k<1?2+r()*7:20+r()*10;r()<.5?shoot('shell','A',i,th):salvo('A',i,th,2,{pd:1})}});
  FD.forEach((s,i)=>{if(dieD[i]!=null||!present(i))return;for(let k=0;k<3;k++)shoot('shell','D',i,2+r()*8)});
  // ambient fire: the clash, the chase, the last stand (flak screens scale with live batteries)
  const amb=(a,b,n,T)=>{for(let k=0;k<n;k++){const th=a+(b-a)*k/n+r()*.08,Ts=T||(r()<.5?'A':'D'),al=[];F(Ts).forEach((_,j)=>live(Ts,j,th+.2)&&onScr(Ts,j,th)&&!(Ts==='D'&&(!present(j)||fleeing(j,th)))&&al.push(j));if(!al.length)continue;const ti=al[Math.floor(r()*al.length)],q=r();
   if(q<.62)shoot('shell',Ts,ti,th,{hit:false,dmg:0,off:[(r()-.5)*36,(r()<.5?-1:1)*(8+r()*14)]});else if(q<.86)salvo(Ts,ti,th,3,{miss:1});else shoot('rail',Ts,ti,th,{hit:false,dmg:0,off:[0,(r()<.5?-1:1)*(10+r()*12)]})}};
  amb(1,10.6,80);amb(20,30.6,24+active*9,'A');amb(20,30.6,18,'D');
  for(let k=0;k<6;k++){const i=STRAG;if(present(i))shoot(k%2?'mis':'shell','D',i,11.6+k*.25,{hit:k%3===0,dmg:k%3===0?1:0,off:k%3?[(r()-.5)*20,(r()-.5)*20]:[0,0]})}
  EV.sort((a,b)=>a.t-b.t);
  const DMG={};EV.forEach(e=>{if(!e.hit||e.pd!=null)return;(DMG[e.T+e.ti]=DMG[e.T+e.ti]||[]).push([e.th,e.dmg])});
  const dmgAt=(S,i,t)=>{let s=0;for(const[th,d]of DMG[S+i]||[])if(th<=t)s+=d;return s};
  const stage=(S,i,t)=>{const d=dmgAt(S,i,t);return d>=5?3:d>=3?2:d>=1?1:0};
  // damaged sprite variants per ship + broken halves
  const opaq=c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,o=[];for(let y=1;y<c.height-1;y++)for(let x=1;x<c.width-1;x++){const i=(y*c.width+x)*4;if(d[i+3]&&d[i+3-4]&&d[i+3+4]&&d[i+3-c.width*4]&&d[i+3+c.width*4])o.push([x,y])}return o};
  const flipC=c=>{const f=mk(c.width,c.height),q=f.getContext('2d');q.translate(c.width,0);q.scale(-1,1);q.drawImage(c,0,0);return f};
  const VAR={};for(const S of['A','D'])F(S).forEach((s,i)=>{const sp=shipSp(S,i),rr=rng(1000+i*31+(S==='A'?7:0)),pts=opaq(sp.c),pk=()=>pts[Math.floor(rr()*pts.length)],D=[];for(let k=0;k<12;k++)D.push(pk());
   const st=[sp.c];for(let s2=1;s2<=3;s2++){const c=mk(sp.w,sp.h),q=c.getContext('2d');q.drawImage(sp.c,0,0);q.globalCompositeOperation='source-atop';const big=sp.L>60?1:0;
    for(let k=0;k<4+s2*2;k++){const[x,y]=D[k];q.globalAlpha=.55+s2*.1;q.fillStyle='#120a08';q.beginPath();q.arc(x,y,1.5+big+rr()*1.5,0,7);q.fill()}
    if(s2>=2)for(let k=4;k<(s2===2?7:12);k++){const[x,y]=D[k];q.globalAlpha=1;q.fillStyle='#050303';q.fillRect(x-1,y-1,2+big,2);q.fillStyle=s2===3?'#ff8a3c':'#c84a20';q.fillRect(x+1+big,y-1,1,1);q.fillRect(x-2,y,1,1)}
    if(s2===3){q.globalAlpha=1;for(let k=0;k<4;k++){const[a,b]=D[4+k],[c2,d2]=D[8+(k%4)];q.fillStyle=k%2?'#ff6a2a':'#ffb347';let x=a,y=b;for(let j=0;j<10;j++){x+=(c2-a)/10;y+=(d2-b)/10+(rr()-.5);q.fillRect(Math.round(x),Math.round(y),1,1)}}
     q.globalCompositeOperation='destination-out';for(let k=0;k<3+big*2;k++){const x=Math.floor(rr()*sp.L),y=rr()<.5?0:sp.h-4;q.fillRect(x,y+Math.floor(rr()*4),2+Math.floor(rr()*3),3)}}
    st.push(c)}
   const sx=Math.floor(sp.w*(.42+rr()*.16)),half=(a,b)=>{const c=mk(b-a,sp.h);c.getContext('2d').drawImage(st[3],a,0,b-a,sp.h,0,0,b-a,sp.h);return c};
   VAR[S+i]={st,fl:st.map(flipC),br:D.slice(4,12),sx,rear:half(0,sx),front:half(sx,sp.w)}});
  // breach smoke
  const stT=(S,i,n)=>{for(const[th]of(DMG[S+i]||[]).slice().sort((a,b)=>a[0]-b[0])){if(stage(S,i,th)>=n)return th}return null};
  for(const S of['A','D'])F(S).forEach((s,i)=>{if(S==='D'&&!present(i))return;const t2=stT(S,i,2);if(t2==null)return;const sp=shipSp(S,i),V=VAR[S+i],d=DIE(S)[i],end=d!=null?d:39;
   for(let t=t2;t<end;t+=.15){if(!onScr(S,i,t))continue;const[x,y]=pos(S,i,t),fc=face(S,i,t),b=V.br[Math.floor(r()*(stage(S,i,t)>=3?8:3))],bx=x+fc*(b[0]-sp.w/2),by=y+b[1]-sp.h/2;P.push({t0:t,x:bx,y:by,vx:-fc*(8+r()*6),vy:-1-r()*3,g:0,life:1.3+r()*.6,c:r()<.5?'#55504b':'#3c3835',a:.6,sz:2,grow:1});if(r()<.25)P.push({t0:t,x:bx,y:by,vx:(r()-.5)*20,vy:(r()-.5)*20,g:0,life:.35,c:'#ffd98a',a:1,sz:1})}});
  // impact sparks
  EV.forEach(e=>{if(e.pd!=null||!e.hit)return;const[tx,ty]=pos(e.T,e.ti,e.th),x=tx+e.off[0],y=ty+e.off[1],deb=e.T==='P'?['#6f8a80','#a6b8ae','#3a5048']:STS(e.T).deb;
   if(e.w==='shell')sparks(e.th,x,y,6,['#fff4c8','#ffb347',deb[0]],34,.55);else if(e.w==='mis'){sparks(e.th,x,y,9,['#fff4c8','#ffb347','#ff6a3c',deb[0]],42,.7);shakes.push({t:e.th,a:1.4})}
   else{const[mx,my]=muz(e.S,e.si,e.t);sparks(e.th,x,y,16,['#ffffff',RAIL[e.S==='A'?AE:DE]||'#fff',...deb],80,.9,Math.atan2(ty-my,tx-mx),.7);shakes.push({t:e.th,a:2.6})}});
  // deaths
  const deaths=[];for(const S of['A','D'])DIE(S).forEach((d,i)=>{if(d==null||(S==='D'&&!present(i)))return;const[x,y]=pos(S,i,d),big=F(S)[i].k==='flag',st=STS(S),sz=F(S)[i].k==='esc'?10:big?24:16;deaths.push({t:d,x,y,sz,S,i,big,rot:(r()<.5?-1:1)*(.18+r()*.12),fc:face(S,i,d)});
   sparks(d,x,y,big?40:20,['#fff4c8','#ffb347','#ff6a3c'],58,1.2);sparks(d,x,y,big?30:14,st.deb,30,2.8);shakes.push({t:d,a:big?8:3.5,d:big?.9:.5});
   for(let k=0;k<(big?12:5);k++)P.push({t0:d+.1+k*.12,x:x+(r()-.5)*sz,y:y+(r()-.5)*sz*.6,vx:(r()-.5)*12,vy:-4-r()*8,g:0,life:3,c:'#4a4440',a:.7,sz:4})});
  PLT.forEach((q,k)=>{const[x,y]=pP(k,q.die);sparks(q.die,x,y,q.dark?12:22,['#ffffff','#ffe9a8','#a6b8ae','#6f8a80'],60,1.1);shakes.push({t:q.die,a:q.dark?1.5:3})});
  // lance ejecta
  SK.forEach(s=>{for(let k=0;k<16;k++){const a=Math.atan2(s[1],s[0])+(r()-.5)*2.6,v=26+r()*40;P.push({t0:s[3]+.04,lx:s[0],ly:s[1],vx:Math.cos(a)*v,vy:Math.sin(a)*v-8,pg:30,life:1.4+r()*1.2,c:r()<.3?'#ffffff':r()<.6?LC[1]:'#ff6a3c',a:1,sz:r()<.3?2:1,ej:1})}shakes.push({t:s[3],a:5.5,d:.7})});
  // evacuation craft
  const ev=[];for(let i=0;i<16;i++){const a=Math.PI*(.6+r()*.8),d=16+r()*60,sx=Math.cos(a)*d*.9-28,sy=Math.sin(a)*d*.7,dir=Math.atan2(sy,sx)+(r()-.5)*.5,t0=29.6+r()*3.4,sp=14+r()*10;let die=null;
   for(const s of SK){if(s[3]<t0)continue;const tt=s[3],age=tt-t0,x=sx+Math.cos(dir)*sp*age,y=sy+Math.sin(dir)*sp*age;if(Math.hypot(x-s[0],y-s[1])<s[2]+12){die=tt;break}}ev.push({sx,sy,dir,t0,sp,die})}
  // background, stars that streak during the chase
  const bg=mk(W,H),bgg=bg.getContext('2d');{const a=hx('#05070f'),b=hx('#0c1024'),c=hx('#1a1230'),im=bgg.createImageData(W,H),dd=im.data;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*4,u=y/H,band=Math.max(0,1-Math.abs((x/W-.3)+(u-.5)*.6)*3.2)*.6,s=u*.5+band;const q=s*3+bay(x,y)-.5,k=q>2?c:q>1?b:a;dd[o]=k[0];dd[o+1]=k[1];dd[o+2]=k[2];dd[o+3]=255}bgg.putImageData(im,0,0)}if(window.R2&&R2.bg)R2.bg('fleet',bgg);// DLC ART v3

  const stars=[0,1,2].map(l=>Array.from({length:[130,70,30][l]},()=>({x:r()*W,y:r()*H,b:r()})));
  const pan=t=>ease(seg(t,0,40))*90+340*ease(seg(t,12,18.5)),vel=t=>(pan(t+.04)-pan(t-.04))/.08;
  const plClip=(g,cx,cy,fn)=>{g.save();g.beginPath();g.arc(cx,cy,R-.5,0,7);g.clip();fn();g.restore()};
  const beam=(g,x0,y0,x1,y1,w,c,a)=>line(g,x0,y0,x1,y1,c,a,w);
  const PDMG=k=>dmgAt('P',k,1e9);
  return{draw(g,t){
   g.imageSmoothingEnabled=false;
   let sx=0,sy=0;for(const s of shakes){const a=t-s.t,dd=s.d||.5;if(a>=0&&a<dd){const m=s.a*(1-a/dd);sx+=Math.round(Math.sin(a*83+s.t)*m);sy+=Math.round(Math.cos(a*71+s.t)*m)}}
   g.save();if(mirror){g.translate(W,0);g.scale(-1,1)}g.translate(sx*(mirror?-1:1),sy);
   g.drawImage(bg,0,0);
   const pn=pan(t),v=vel(t);
   stars.forEach((L,l)=>L.forEach(s=>{const sp=[.12,.3,.6][l],x=((s.x-pn*sp)%W+W)%W,c=s.b>.8?'#cfd8f0':s.b>.4?'#8f9bc0':'#59648c',st=Math.min(40,v*sp*.09);if(st>1.5)line(g,x,s.y,x+st,s.y,c,l===2?.8:.5,1);else{px(g,x,s.y,c,l===2?1:.8);if(l===2&&s.b>.85){px(g,x+1,s.y,c,.4);px(g,x-1,s.y,c,.4);px(g,x,s.y+1,c,.4);px(g,x,s.y-1,c,.4)}}}));
   // ---- planet
   const cx=PX(t),cy=PY;
   if(cx<W+R+12){const D=pl.D;g.drawImage(pl.c,Math.round(cx-D/2),Math.round(cy-D/2));
    const pc=(lx,ly)=>[cx+lx,cy+ly],burn=seg(t,31.6,37.5);
    if(burn>0){ring(g,cx,cy,R+2,R+2,'#ff5a2c',.35*burn);ring(g,cx,cy,R+3,R+3,'#b02a1a',.3*burn);ring(g,cx,cy,R+1,R+1,'#ffb347',.2*burn)}
    plClip(g,cx,cy,()=>{
     SK.forEach((s,i)=>{const a=t-s[3];if(a<0)return;const k=clamp(a*2.2),grow=.45+.55*clamp(a/2.5);disc(g,cx+s[0],cy+s[1],Math.round(s[2]*1.05),'#0a0605',.4*clamp(a/1.2));fire[i].forEach(d=>{if(d.d>grow*1.1)return;const f=.78+.22*Math.sin(t*8+d.ph),v2=k*(1.08-d.d)*f*(1-.3*seg(t,36.5,40));if((window.R3&&R3.isDLC&&R3.isDLC())?v2>.14+(((((d.x>>1)*73856093)^((d.y>>1)*19349663))>>>0)%100)/100*.26:v2>.08+bay(d.x+99,d.y+99)*.55)px(g,cx+d.x,cy+d.y,v2>.9?'#ffd98a':v2>.66?'#e8852f':v2>.42?'#b8381a':v2>.22?'#6e1c10':'#3a0e08')})});
     SK.forEach((s,i)=>{const a=t-s[3];if(a<.05)return;const gr=clamp(a/1.2),cool=.75-.5*seg(a,1.5,5);cracks[i].forEach(pts=>{const n=Math.max(1,Math.floor(pts.length*gr));for(let j=1;j<n;j++){const[x0,y0]=pts[j-1],[x1,y1]=pts[j],hot=1-j/pts.length;line(g,cx+x0,cy+y0,cx+x1,cy+y1,hot>.6&&a<1.5?'#ffd98a':hot>.3&&a<3?'#ff7a2c':'#8a2414',(.4+.6*hot)*cool,1)}})});
     SK.forEach(s=>{const a=t-s[3];if(a<0||a>1.8)return;const u=a/1.8,rr2=s[2]*(.6+u*4.2);ring(g,cx+s[0],cy+s[1],rr2,rr2*.92,'#ffe9c0',(1-u)*.7);ring(g,cx+s[0],cy+s[1],rr2-2,(rr2-2)*.92,LC[1],(1-u)*.45);ring(g,cx+s[0],cy+s[1],rr2*.7,rr2*.64,'#ffffff',(1-u)*(1-u)*.5)})});
    const lc=PN.light;lights.forEach(l=>{let a=.8+.2*Math.sin(t*2.2+l.ph),on=true;if(l.ext!=null){if(t>l.ext)on=false;else if(t>l.ext-.3&&Math.sin(t*60+l.ph)<0)on=false}if(!on){if(l.ext!=null&&t>l.ext&&t<l.ext+4&&l.b===0&&((l.ph*13)|0)%5===0)rect(g,cx+l.x,cy+l.y,2,2,'#5a1a10',.8);return}
     const c2=l.w?'#ffd98a':lc;if(l.b){rect(g,cx+l.x-2,cy+l.y,7,2,c2,a*.35);rect(g,cx+l.x,cy+l.y-2,3,6,c2,a*.35);rect(g,cx+l.x,cy+l.y,3,2,'#fff',a)}else{px(g,cx+l.x,cy+l.y,c2,a);px(g,cx+l.x+1,cy+l.y,c2,a*.5)}});
    neutralsAt.forEach(([lx,ly,si])=>{const e=SK[si][3]-.1;let on=t<e;if(t>e-.7&&t<e&&Math.sin(t*22)<-.2)on=false;if(on){const a=.75+.25*Math.sin(t*3+lx),h=t>20?1:seg(t,18,20);rect(g,cx+lx-6,cy+ly-4,14,10,'#c9b6ff',.14*a*h);rect(g,cx+lx-4,cy+ly,10,2,'#c9b6ff',a*h);rect(g,cx+lx,cy+ly-2,2,2,'#f2eaff',a*h);rect(g,cx+lx,cy+ly+2,2,2,'#c9b6ff',a*h);rect(g,cx+lx-6,cy+ly,2,2,'#8f7ad0',a*h);rect(g,cx+lx+6,cy+ly,2,2,'#8f7ad0',a*h)}});
    SK.forEach(s=>{const a=t-s[3];if(a<0)return;const[x,y]=pc(s[0],s[1]);if(a<.12)disc(g,x,y,Math.round(s[2]*(.9-a*3)),'#ffffff',1);boom(g,x,y,a/1.1,s[2]*1.05,Math.round(s[3]*10));
     if(a<7){for(let k=0;k<7;k++){const age=a-k*.32;if(age<0||age>4.8)continue;const ang=-Math.PI/2+(((k*37)%11)/11-.5)*1.2,sp=5+((k*53)%7);const u=age/4.8;rect(g,x+Math.cos(ang)*sp*2*age+(k%2?2:-2)*age*.8,y+Math.sin(ang)*sp*2*age*.9,2+Math.round(age),2+Math.round(age),k%2?'#5a5550':'#3c3835',(1-u)*.6);if(age>.6)rect(g,x+Math.cos(ang)*sp*2*age+(k%2?4:-4)*age*.8+2,y+Math.sin(ang)*sp*2*age*.9,2,2,'#7a2a1a',(1-u)*.5)}}});
    ev.forEach(e=>{if(t<e.t0)return;const age=t-e.t0;if(e.die!=null&&t>e.die){const a=t-e.die;if(a<.3){const x=cx+e.sx+Math.cos(e.dir)*e.sp*(e.die-e.t0),y=cy+e.sy+Math.sin(e.dir)*e.sp*(e.die-e.t0);rect(g,x-1,y-1,4,4,'#fff',1-a/.3)}return}
     const x=cx+e.sx+Math.cos(e.dir)*e.sp*age,y=cy+e.sy+Math.sin(e.dir)*e.sp*age;if(x<-6||x>W+6||y<-6||y>H+6)return;rect(g,x,y,4,2,'#ffffff',1);rect(g,x,y-1,2,1,'#cfe0ee',.9);for(let k=1;k<=7;k++)px(g,x-Math.cos(e.dir)*k*1.6,y-Math.sin(e.dir)*k*1.6,'#9fb4cc',.75-k*.09)});
    // ---- defence platforms: gun batteries, missile silos, railguns; dark ones are sabotaged
    const HUL=DE==='Thal'?['#6f8a80','#a6b8ae','#3f5048','#17231f']:[SD.P.mid,SD.P.hi,SD.P.dk,SD.P.o],LIT=PN.light;
    PLT.forEach((q,k)=>{const[x,y]=pP(k,t);if(t>q.die+.6)return;if(t>=q.die){const u=(t-q.die)/.6;boom(g,x,y,u,q.dark?9:13,k+40);ring(g,x,y,6+u*18,6+u*18,'#ffffff',.6*(1-u));return}
     const dkk=q.dark,dm=PDMG(k)>0&&dmgAt('P',k,t)>0,hc=dkk?['#3a3c40','#55585e','#24262a','#101114']:HUL;
     const RC=RAIL[DE]||'#7fffd8',on=!dkk;
     // station: hub, ring, spars; weapon faces the attackers (left)
     rect(g,x-1,y-11,3,22,hc[2]);rect(g,x,y-11,1,22,hc[1]);rect(g,x-3,y-12,7,2,hc[0]);rect(g,x-3,y+10,7,2,hc[0]);
     ring(g,x,y,9,9,hc[2],1);ring(g,x,y,8,8,hc[1],.8);disc(g,x,y,6,hc[0],1);disc(g,x-1,y-1,4,hc[1],.6);disc(g,x,y,2,on?LIT:'#2a1010',on?.75+.25*Math.sin(t*5+k):1);
     if(on){px(g,x-3,y-12,LIT,Math.sin(t*4+k)>0?1:.3);px(g,x+3,y+11,LIT,Math.sin(t*4+k+1.5)>0?1:.3)}
     if(q.ty==='gun'){rect(g,x-18,y-3,12,2,hc[1]);rect(g,x-18,y+2,12,2,hc[1]);rect(g,x-8,y-4,4,9,hc[2]);const f=armedFire(k,t);if(f){disc(g,x-20,y-2,2,'#ffe9a8',1);disc(g,x-20,y+3,2,'#ffe9a8',1)}}
     else if(q.ty==='mis'){rect(g,x-16,y-5,10,11,hc[0]);rect(g,x-16,y-5,10,1,hc[1]);for(let j=0;j<4;j++)rect(g,x-15+(j%2)*5,y-3+Math.floor(j/2)*5,3,3,on?((Math.floor(t*4)+j)%4?'#1a1a1a':LIT):'#1a1a1e')}
     else{rect(g,x-26,y-1,20,3,hc[0]);rect(g,x-26,y-1,20,1,hc[1]);for(let j=0;j<5;j++)rect(g,x-24+j*4,y-3,2,7,on?RC:'#3a3c40',on?.5+.5*Math.sin(t*6+j):1)}
     if(dkk){const f=Math.sin(t*13+k*3.1);if(f>.7){px(g,x+((k*7)%9)-4,y-2,'#ffe9a8');px(g,x+((k*7)%9)-3,y-3,'#ffb347',.7);px(g,x+((k*7)%9)-5,y-1,'#fff',.6)}for(let j=0;j<3;j++){const u=((t*.7+k*.3+j/3)%1);rect(g,x+2+u*6,y-6-u*14,1+Math.round(u*2),1+Math.round(u*2),'#55585e',.5*(1-u))}}
     if(dm&&!dkk&&Math.sin(t*17+k)>.4)px(g,x+3,y-2,'#ff8a3c')})}
   function armedFire(k,t){for(const e of EV){if(e.S==='P'&&e.si===k&&t-e.t>=0&&t-e.t<.07)return 1}return 0}
   // ---- ships
   const drawS=(S,i)=>{if(S==='D'&&!present(i))return;const sp=shipSp(S,i),st=STS(S),V=VAR[S+i],d=DIE(S)[i];
    if(d!=null&&t>=d){const a=t-d;if(a<.25)return;const D2=deaths.find(z=>z.S===S&&z.i===i),[x0,y0]=pos(S,i,d),dr=D2.fc,fl=dr<0,fade=1-seg(a,F(S)[i].k==='esc'?1.6:1,F(S)[i].k==='esc'?3.6:2.4);if(fade<=0)return;
     const half=(c,ox,vx,vy,rot)=>{g.save();g.globalAlpha=fade;g.translate(Math.round(x0+dr*(ox+vx*a)),Math.round(y0+vy*a));if(fl)g.scale(-1,1);g.rotate(rot*a);g.drawImage(c,Math.round(-c.width/2),Math.round(-c.height/2));g.restore();g.globalAlpha=1};
     const rw=V.rear.width,fw=V.front.width;half(V.rear,-sp.w/2+rw/2-1,-4,D2.rot*-14,-D2.rot);half(V.front,sp.w/2-fw/2+1,7,D2.rot*14,D2.rot*1.3);
     if(a<4)for(let k=0;k<5;k++){const f=Math.sin(t*34+k*2.1+i);if(f<-.2)continue;const ex=x0+dr*(V.sx-sp.w/2+(k%2?3:-3)+(k%2?7:-4)*a),ey=y0+(k-2)*sp.h*.12+D2.rot*(k%2?14:-14)*a;px(g,ex,ey,f>.6?'#ffe9a8':'#ff7a2c',fade);if(k<2)px(g,ex+dr,ey-1,'#ff6a3c',.6*fade)}
     return}
    if(!onScr(S,i,t))return;const[x,y]=pos(S,i,t),sg=stage(S,i,t),fc=face(S,i,t),fl=fc<0;
    const tl=-fc,boost=(S==='D'&&fleeing(i,t))||(S==='A'&&t>12&&t<16.5)?2.2:1,sput=sg>=3&&Math.sin(t*23+i)<-.3,n=(6+((Math.sin(t*40+i)>0)?2:0)+(sp.L>60?4:0))*(sput?.4:1)*boost;for(let k=1;k<=n+3;k++){const al=1-k/(n+4);px(g,x+tl*(sp.L/2+k),y,st.trail,al);if(sp.L>40){px(g,x+tl*(sp.L/2+k),y-1,st.trail,al*.55);px(g,x+tl*(sp.L/2+k),y+1,st.trail,al*.55)}}
    const L=lean[S+i],tilt=L?fc*Math.sign(L.dy)*.12*Math.pow(seg(t,L.t0,L.d),2):0,img=(fl?V.fl:V.st)[sg];
    if(Math.abs(tilt)<.02)g.drawImage(img,Math.round(x-sp.w/2),Math.round(y-sp.h/2));else{g.save();g.translate(Math.round(x),Math.round(y));g.rotate(tilt);g.drawImage(img,Math.round(-sp.w/2),Math.round(-sp.h/2));g.restore()}
    if(sg>=2)V.br.slice(0,sg>=3?8:3).forEach((b,k)=>{const bx=x+fc*(b[0]-sp.w/2),by=y+b[1]-sp.h/2,f=Math.sin(t*(19+k*3)+k*1.7+i);if(f>-.1)px(g,bx,by,f>.7?'#fff0b0':'#ff8a3c',.95);if(f>.5)px(g,bx-fc,by-1,'#ff5a2c',.7)});
    EV.forEach(e=>{if(e.T===S&&e.ti===i&&e.hit&&e.pd==null){const a=t-e.th;if(a>=0&&a<(e.w==='rail'?.12:.08)){const ox=((e.th*97)%(sp.L*.6))-sp.L*.3;rect(g,x+ox-3,y-2,e.w==='mis'?8:6,4,'#fff4d8',.9)}}})};
   for(let i=0;i<7;i++)drawS('D',i);for(let i=0;i<7;i++)drawS('A',i);
   // ---- weapons
   EV.forEach(e=>{if(t<e.t-.45||t>e.th+2.2)return;const st=e.S==='P'?{shot:PN.light}:STS(e.S),own=e.S==='A'?AE:DE,rc=RAIL[own]||'#fff',[mx,my]=muz(e.S,e.si,e.t),[tx0,ty0]=pos(e.T,e.ti,e.th),tx=tx0+e.off[0],ty=ty0+e.off[1],fd=e.S==='P'?-1:face(e.S,e.si,e.t);
    if(e.w==='shell'){const a=t-e.t,dur=e.th-e.t;
     if(a>=0&&a<.07){rect(g,mx-1,my-1,3,3,'#ffffff');px(g,mx+fd*2,my,st.shot);px(g,mx+fd*3,my,st.shot,.6);px(g,mx,my-2,st.shot,.6);px(g,mx,my+2,st.shot,.6)}
     if(a>=0&&a<dur){const u=a/dur,hx2=lerp(mx,tx,u),hy2=lerp(my,ty,u),bx=lerp(mx,tx,Math.max(0,u-.14)),by=lerp(my,ty,Math.max(0,u-.14));line(g,bx,by,hx2,hy2,st.shot,.5,1);rect(g,hx2-1,hy2-1,2,2,'#ffffff',1)}
     if(!e.hit){const b=t-e.th;if(b>=0&&b<.9){const u=b/.9;if(b<.08)disc(g,tx,ty,2,'#ffe9a8',1);disc(g,tx,ty,Math.round(2+u*4),'#5a5550',(1-u)*.65);disc(g,tx+1,ty-1,Math.round(1+u*2),'#8a8580',(1-u)*.5)}}}
    else if(e.w==='mis'){const a=t-e.t,end=e.pd!=null?e.pd:e.th,dur=e.th-e.t;if(a<0)return;
     const dx=tx-mx,dy=ty-my,ln=Math.hypot(dx,dy)||1,ccx=(mx+tx)/2-dy/ln*e.cv,ccy=(my+ty)/2+dx/ln*e.cv,B=u=>{const w2=1-u;return[w2*w2*mx+2*w2*u*ccx+u*u*tx,w2*w2*my+2*w2*u*ccy+u*u*ty]};
     const uh=clamp(Math.min(t,end)-e.t)/dur;
     for(let k=0;k<16;k++){const u=uh-k*.035;if(u<0)break;const[x,y]=B(u),age=(t-(e.t+u*dur));const al=.55*(1-age/1.6);if(al<=0)continue;rect(g,x,y,age>.5?2:1,age>.5?2:1,age<.15?'#c8c0b8':'#6a6560',al)}
     if(t<end){const[x,y]=B(uh);px(g,x,y,'#ffffff');px(g,x-Math.sign(dx),y,MEX[own]||st.shot,Math.sin(t*50+e.cv)>0?1:.5)}
     if(e.pd!=null){const pt=e.T==='P'?{shot:PN.light}:STS(e.T),[px0,py0]=muz(e.T,e.ti,e.pd);for(let k=0;k<3;k++){const ts=e.pd-.24+k*.08,b=t-ts;if(b<0||b>.08)continue;const[x,y]=B(clamp((ts+.08-e.t)/dur)),u=b/.08;line(g,lerp(px0,x,Math.max(0,u-.3)),lerp(py0,y,Math.max(0,u-.3)),lerp(px0,x,u),lerp(py0,y,u),pt.shot,.8,1)}
      const b=t-e.pd;if(b>=0&&b<.35){const[x,y]=B(clamp((e.pd-e.t)/dur));disc(g,x,y,Math.round(3-b*6),'#ffd98a',1-b/.35);ring(g,x,y,2+b*14,2+b*14,'#ffe9c0',.6*(1-b/.35))}}
     else if(e.hit){const b=t-e.th;if(b>=0)boom(g,tx,ty,b/.6,7,Math.round(e.th*10))}
     else{const b=t-e.th;if(b>=0&&b<.5)ring(g,tx,ty,2+b*10,2+b*10,'#ffd9a0',.5*(1-b/.5))}}
    else{const a=t-e.th;if(a<-.4||a>.9)return;const dx=tx-mx,dy=ty-my,ln=Math.hypot(dx,dy)||1,ex=tx+dx/ln*(e.hit?90:220),ey=ty+dy/ln*(e.hit?90:220);
     if(a<0){const u=seg(a,-.4,0);disc(g,mx,my,Math.round(1+u*3),rc,.35+.5*u);for(let k=0;k<4;k++){const an=k*1.571+t*9,rd=10*(1-u);px(g,mx+Math.cos(an)*rd,my+Math.sin(an)*rd,'#ffffff',.9)}return}
     if(a<.28){const u=a/.28;beam(g,mx,my,ex,ey,5,rc,.35*(1-u));beam(g,mx,my,ex,ey,2,rc,.8*(1-u));beam(g,mx,my,ex,ey,1,'#ffffff',1-u*.6);if(a<.05){disc(g,mx,my,4,'#ffffff',1);if(e.hit)disc(g,tx,ty,5,'#ffffff',1)}}
     beam(g,mx,my,ex,ey,1,rc,.22*(1-a/.9))}});
   // ---- orbital lances
   let flash=0;const LS=[0,1,2].filter(j=>dieA[j]==null);
   SK.forEach((s,i)=>{const a=t-s[3];if(a<-.7||a>.5)return;const si=LS[i%LS.length],[bx,by]=pA(si,t),sp=SPA[FA[si].k],mx=bx+sp.L/2,my=by,tx=PX(t)+s[0],ty=PY+s[1];
    if(a<0){const u=seg(a,-.7,0);disc(g,mx,my,Math.round(2+u*4),LC[3],.2+.3*u);disc(g,mx,my,Math.round(1+u*2),LC[1],.5+.5*u);px(g,mx,my,'#ffffff',u);
     for(let k=0;k<8;k++){const an=k*.785+i,rd=22*(1-((u*2+k*.13)%1));px(g,mx+Math.cos(an)*rd,my+Math.sin(an)*rd,k%2?LC[1]:LC[2],.9)}
     if(a>-.12)line(g,mx,my,lerp(mx,tx,.15),lerp(my,ty,.15),LC[0],.5,1);return}
    const u=a/.5,wob=Math.sin(t*70+i)*.5+.5,w0=a<.04?.4:1-u*.5;
    beam(g,mx,my,tx,ty,Math.round(17*w0),LC[3],.3*(1-u)+.08*wob);beam(g,mx,my,tx,ty,Math.round(11*w0),LC[3],.45*(1-u*.8));beam(g,mx,my,tx,ty,Math.round(7*w0),LC[2],.75*(1-u*.7));beam(g,mx,my,tx,ty,Math.round(4*w0)+1,LC[1],.95*(1-u*.5));beam(g,mx,my,tx,ty,1,LC[0],1-u*.4);
    disc(g,mx,my,Math.round(4*(1-u))+2,LC[1],.9*(1-u));disc(g,mx,my,2,LC[0],1-u);
    const ddx=tx-mx,ddy=ty-my,L2=Math.hypot(ddx,ddy),ux=ddx/L2,uy=ddy/L2,ox=mx-PX(t),oy=my-PY,bq=ox*ux+oy*uy,cq=ox*ox+oy*oy-(R*1.12)**2,d2=bq*bq-cq;
    if(d2>0){const k=-bq-Math.sqrt(d2),fx=mx+ux*k,fy=my+uy*k;disc(g,fx,fy,Math.round(3*(1-u))+1,'#ffffff',.9*(1-u));line(g,fx-12*(1-u),fy,fx+12*(1-u),fy,LC[1],.8*(1-u),1);line(g,fx,fy-8*(1-u),fx,fy+8*(1-u),LC[2],.6*(1-u),1)}
    if(a<.2)disc(g,tx,ty,Math.round(s[2]*.55*(1-a/.2))+2,LC[0],.85*(1-a/.2));disc(g,tx,ty,Math.round(6*(1-u))+2,LC[1],.7*(1-u));if(a<.1)flash=Math.max(flash,.08*(1-a/.1))});
   // ---- particles
   P.forEach(q=>{const a=t-q.t0;if(a<0||a>q.life)return;const u=a/q.life;
    if(q.ej){const ox=q.lx+q.vx*a,oy=q.ly+q.vy*a,dd=Math.hypot(ox,oy)||1,pull=.5*q.pg*a*a,x=PX(t)+ox-ox/dd*pull,y=PY+oy-oy/dd*pull;if(Math.hypot(x-PX(t),y-PY)<R-2&&a>.2)return;rect(g,x,y,q.sz,q.sz,u<.25?q.c:u<.6?'#ff6a3c':'#6a2a1a',1-u*u)}
    else{const x=q.x+q.vx*a,y=q.y+q.vy*a+.5*q.g*a*a,sz=q.grow?q.sz+Math.floor(u*2):q.sz;rect(g,x,y,sz,sz,q.c,q.a*(1-u*u))}});
   deaths.forEach((d,k)=>{const a=t-d.t;boom(g,d.x,d.y,a/(d.big?1.4:1),d.sz*1.45,k);if(a>=0&&a<.7){const u=a/.7;ring(g,d.x,d.y,d.sz*(.5+u*2.4),d.sz*(.5+u*2.4)*.75,'#fff4d8',(1-u)*.7)}if(d.big&&a>.35)boom(g,d.x+14,d.y-6,(a-.35)/1,d.sz,k+9);if(a>.4)boom(g,d.x-8,d.y+5,(a-.4)/.8,d.sz*.6,k+3);if(a>.95)boom(g,d.x+10,d.y+4,(a-.95)/.7,d.sz*.45,k+5)});
   g.restore();
   if(flash>0)rect(g,0,0,W,H,'#fff6e8',flash);
   const haze=seg(t,32,38)*.24;if(haze>0)rect(g,0,0,W,H,'#2a0e08',haze);
   for(let i=0;i<12;i++){g.globalAlpha=.06;g.fillStyle='#000';g.fillRect(0,i,W,1);g.fillRect(0,H-1-i,W,1);g.fillRect(i,0,1,H);g.fillRect(W-1-i,0,1,H)}g.globalAlpha=1;
   const fade=1-seg(t,0,.9)+seg(t,38.8,40)*.35;if(fade>0)rect(g,0,0,W,H,'#000',Math.min(1,fade))}}}};
// ---- player ----
function player(canvas,scene,params,opts){opts=opts||{};const g=canvas.getContext('2d');canvas.width=scene.W;canvas.height=scene.H;const S=scene.setup(params||{});let t=0,t0=0,playing=false,raf=0;
 const api={dur:scene.dur,get t(){return t},get playing(){return playing},
  seek(x){t=clamp(x,0,scene.dur);S.draw(g,t);opts.onTick&&opts.onTick(t)},
  play(from){if(from!=null)t=from;playing=true;t0=performance.now();const loop=()=>{if(!playing)return;if(opts.alive&&!opts.alive()){playing=false;return}const now=performance.now(),dt=Math.min(.1,(now-t0)/1000);t0=now;t+=dt*(opts.rate?opts.rate(t):1);if(t>=scene.dur){api.seek(scene.dur);playing=false;opts.onEnd&&opts.onEnd();return}api.seek(t);raf=requestAnimationFrame(loop)};loop()},
  pause(){playing=false;cancelAnimationFrame(raf)},
  end(){playing=false;cancelAnimationFrame(raf);api.seek(scene.dur);opts.onEnd&&opts.onEnd()}};
 api.seek(0);return api}
// ---- Detente (placeholder, user will rework): both fleets close in, nobody fires, guns go dark, a peace banner rises ----
SCENES.detente={W:360,H:200,dur:15,setup(p){
 // v2 (11-29): Kessar Reach. Guns go dark ship by ship, the lock lines blink out, Dreth's flagship and Mor's meet on the line, the line is signed where it already was.
 // p.ob = the Olive Branch (your lone ship faces the line), p.dead = your ship was lost (three dark pieces drift; a ledger page drifts to Mor's flagship).
 const W=360,H=200,r=rng(31),SA=STY.Vorrani,SD=STY.Thal,ob=!!p.ob,dead=!!p.dead;
 const SPA={flag:ship(SA.style,92,34,8,SA.P),cap:ship(SA.style,64,24,22,SA.P),esc:ship(SA.style,36,14,15,SA.P),lone:ship(SA.style,48,18,41,SA.P)};
 const SPD={flag:ship(SD.style,92,34,39,SD.P),cap:ship(SD.style,64,24,30,SD.P),esc:ship(SD.style,36,14,21,SD.P)};
 const stars=[0,1,2].map(l=>Array.from({length:[150,80,36][l]},()=>({x:r()*W,y:r()*H,b:r()})));
 const FA=[['flag',96,100],['cap',62,62],['cap',62,138],['esc',30,36],['esc',30,164]],FD=[['flag',264,100],['cap',298,62],['cap',298,138],['esc',330,36],['esc',330,164]];
 const spurs=g=>{g.fillStyle='#120e14';g.beginPath();g.moveTo(130,0);g.lineTo(150,24);g.lineTo(168,16);g.lineTo(186,30);g.lineTo(206,0);g.fill();g.beginPath();g.moveTo(118,200);g.lineTo(140,174);g.lineTo(160,182);g.lineTo(182,166);g.lineTo(214,200);g.fill()};
 const txt=(g,s2,x,y,c,a,sz)=>{g.globalAlpha=a;g.fillStyle=c;g.font=(sz||16)+'px SovereignPixel, monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(s2,Math.round(x),Math.round(y));g.globalAlpha=1};
 return{draw(g,t){g.imageSmoothingEnabled=false;rect(g,0,0,W,H,'#04050c');
  stars.forEach((L,l)=>L.forEach(s=>{const x=((s.x-t*[.4,.9,1.8][l])%W+W)%W;px(g,x,s.y,s.b>.8?'#cfd8f0':s.b>.4?'#8f9bc0':'#59648c',l===2?1:.75)}));
  spurs(g);
  const meet=ease(seg(t,6,9.5)),eng=1-seg(t,3.5,5);
  // the Thal line: gun ports and lock lines go dark one ship at a time (from the far end), engines idle
  const lockT=i=>2.2+i*.35,tx=ob?110:96,ty=ob?142:100;
  FD.forEach(([k,x0,y0],i)=>{const sp=SPD[k],x=k==='flag'?lerp(x0,226,meet):x0,y=y0+Math.sin(t*1.1+i)*1.2;
   for(let n=1;n<=10;n++)px(g,x+sp.L/2+n,y,SD.trail,eng*(1-n/11));put(g,sp,x,y,{flip:true});
   const off=seg(t,lockT(4-i),lockT(4-i)+.3),ports=k==='flag'?5:2;for(let q=0;q<ports;q++)px(g,x-sp.L/2+10+q*(sp.L-20)/Math.max(1,ports-1),y+2,off<1?'#ff6a5a':'#1a2a24',1);
   if(off<1&&!(ob&&dead)){const fl=off>0&&Math.floor(t*20)%2?.15:1;line(g,x-sp.L/2,y,tx,ty,'#ff4d4d',.3*(1-off)*fl);rect(g,x-sp.L/2-1,y-1,3,3,'#ff4d4d',1-off)}});
  // your side
  if(ob){const ly=142+Math.sin(t*1.3)*1.2;
   if(dead){[[-1,-.6,.3],[1,.2,-.25],[.2,1,.4]].forEach(([dx,dy,ro],k)=>{g.save();g.translate(Math.round(110+dx*16+dx*t*.6),Math.round(ly+dy*12+dy*t*.4));g.rotate(ro+t*.03*(k-1));const pw=k===0?58:24;rect(g,-pw/2,-4,pw,8,'#2a2a36');rect(g,-pw/2,-4,pw,1,'#4a4a58');if(k===0)txt(g,'NO WEAPONS',0,1,'#e8e4d8',.8,8);g.restore()});
    // one page of the ledger drifts across to Mor's flagship
    const pg=seg(t,4,10),px0=lerp(116,214,ease(pg)),py0=lerp(ly-6,92,ease(pg))+Math.sin(t*2.2)*6*(1-pg);if(t>4){g.save();g.translate(Math.round(px0),Math.round(py0));g.rotate(Math.sin(t*1.7)*.35*(1-pg));rect(g,-6,-8,12,16,'#e8dcc0');for(let i=0;i<4;i++)rect(g,-4,-6+i*3,i<2?8:4,1,'#6a5a48',.8);g.restore()}}
   else{put(g,SPA.lone,110,ly);txt(g,'NO WEAPONS',110,ly+16,'#e8e4d8',.9*(1-seg(t,6,7)),8);for(let n=1;n<=10;n++)px(g,110-(SPA.lone.L/2+n),ly,SA.trail,.4*eng*(1-n/11))}
   // Dreth's flagship comes up from behind to meet Mor's on the line
   const fx=lerp(-60,134,meet),fy=100+Math.sin(t*1.3)*1.2;if(t>5.5){for(let n=1;n<=10;n++)px(g,fx-(SPA.flag.L/2+n),fy,SA.trail,(1-n/11)*(1-seg(t,9,10)));put(g,SPA.flag,fx,fy)}}
  else FA.forEach(([k,x0,y0],i)=>{const sp=SPA[k],x=k==='flag'?lerp(x0,134,meet):x0,y=y0+Math.sin(t*1.3+i)*1.2;
   for(let n=1;n<=10;n++)px(g,x-(sp.L/2+n),y,SA.trail,eng*(1-n/11));put(g,sp,x,y);
   const off=seg(t,lockT(4-i)+.15,lockT(4-i)+.45),ports=k==='flag'?5:2;for(let q=0;q<ports;q++)px(g,x-sp.L/2+10+q*(sp.L-20)/Math.max(1,ports-1),y+2,off<1?'#ffb347':'#2a1410',1);
   if(k==='flag'&&off<1)for(let q=0;q<4;q++)line(g,x+sp.L/2,y,FD[q+1][1]-SPD[FD[q+1][0]].L/2,FD[q+1][2],'#ff9a3c',.18*(1-off))});
  // the two flagships touch: a boarding light, then the line is signed where it already was
  const bl=seg(t,9.3,9.8)*(1-seg(t,13,14));if(bl>0){disc(g,180,100,10+Math.sin(t*6)*2,'#f4ecd0',.25*bl);rect(g,178,96,4,8,'#fff8e0',bl)}
  const ln=seg(t,10,11.6);if(ln>0)for(let y=0;y<H*ln;y+=8)rect(g,179,y,2,4,'#e8d44d',.9);
  // lanterns rise past the window (fleet) / candle points for the crew (lost)
  if(t>10.5){const R=rng(7);for(let k=0;k<16;k++){const x=R()*W,sp=10+R()*14,y=H+10-((t-10.5)*sp+R()*40);if(y<-10)continue;if(dead){disc(g,x,y,2,'#ffd98a',.35);px(g,x,y,'#fff4c8')}else{disc(g,x,y,5,'#ffb347',.14);rect(g,x-2,y-3,4,5,'#ffcf7a',.9)}}}
  const b=seg(t,11.8,13);if(b>0){rect(g,0,80,W,40,'#0d0a18',.85*b);rect(g,0,80,W,2,'#e8d44d',b);rect(g,0,118,W,2,'#e8d44d',b);txt(g,'PEACE',W/2,96,'#f4ecd0',b,24);
   if(dead)txt(g,'THEY ARE REMEMBERED',W/2,112,'#ffd166',b*seg(t,12.6,13.4),8);else if(ob)txt(g,'THE LINE WHERE IT ALREADY WAS',W/2,112,'#ffd166',b*seg(t,12.6,13.4),8)}
  for(let i=0;i<10;i++){g.globalAlpha=.08;g.fillStyle='#000';g.fillRect(0,i,W,1);g.fillRect(0,H-1-i,W,1);g.fillRect(i,0,1,H);g.fillRect(W-1-i,0,1,H)}g.globalAlpha=1;
  const f=1-seg(t,0,.6);if(f>0)rect(g,0,0,W,H,'#000',f)}}}};
return{clamp,seg,ease,lerp,rng,mk,SCENES,STY,PL,player,ship,planetBody,put,bay,hx,rect,px,line,ring,disc,boom,noise2}})();
/*ANIM-END*/
