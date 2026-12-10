// Star Sovereign II — portrait, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function portrait(cv,who,o){o=o||{};const K=o.s||3,S=24*K;cv.width=S;cv.height=S;const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
 const P={dreth:{k:'dreth',bg:['#1a0c10','#2a1216','#3e1a1c'],rim:'#ff9a6c',y:33},mor:{k:'mor',bg:['#0c1614','#13201d','#1e3330'],rim:'#8fe0c0',y:32},tamar:{k:'tamar',bg:['#141024','#1c1834','#2a2448'],rim:'#c9b6ff',y:32},ysk:{k:'dreth',bg:['#1a0c10','#2a1216','#3e1a1c'],rim:'#ffd36b',old:1,y:38,pal:{C:'#6e4a46',L:'#94706a',D:'#3e2422',UNI:'#7a1f2a',UT:'#d9cfae',PANT:'#2a0f14',G:'#ffd36b'}}}[who]||{k:'mor',bg:['#0c1614','#13201d','#1e3330'],rim:'#8fe0c0',y:32};
 // background: speaker-coloured light from the upper right, dithered 3-tone
 const w=mk(24,24),wg=w.getContext('2d');wg.imageSmoothingEnabled=false;
 for(let y=0;y<24;y++)for(let x=0;x<24;x++){const d=Math.hypot(x-16,y-6)/24;wg.fillStyle=rampPx(P.bg,1-d*1.5,x,y);wg.fillRect(x,y,1,1)}
 const f=mk(24,24),fg=f.getContext('2d');fg.imageSmoothingEnabled=false;
 AN.figure(fg,{x:12,y:P.y,dir:-1,k:P.k,old:P.old||o.old,pal:P.pal,gaze:[-1,0],mid:o.mid,flat:o.flat,smile:o.smile,frown:o.frown});
 // rim light on the right edge of the figure (the light side), in the speaker colour
 const d=fg.getImageData(0,0,24,24).data;wg.drawImage(f,0,0);wg.fillStyle=P.rim;for(let y=0;y<24;y++)for(let x=0;x<24;x++){const i=(y*24+x)*4;if(d[i+3]&&(x===23||!d[i+7]))wg.fillRect(x,y,1,1)}
 g.drawImage(w,0,0,S,S);
 g.fillStyle='#0b0d18';g.fillRect(0,0,S,K);g.fillRect(0,S-K,S,K);g.fillRect(0,0,K,S);g.fillRect(S-K,0,K,S);g.fillStyle=P.rim;g.globalAlpha=.8;g.fillRect(K,K,S-2*K,1);g.globalAlpha=1;
 return cv}
