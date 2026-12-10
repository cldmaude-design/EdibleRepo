// Star Sovereign II — sprite, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function sprite(name,rows,pal){if(SPR[name]!==undefined)return SPR[name];if(typeof document.createElement!=='function')return SPR[name]='';
 const h=rows.length,w=rows[0].length,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(!g)return SPR[name]='';
 rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(pal[ch]){g.fillStyle=pal[ch];g.fillRect(x,y,1,1)}}));return SPR[name]=c.toDataURL()}
