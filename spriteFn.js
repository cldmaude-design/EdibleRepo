// Star Sovereign II — spriteFn, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function spriteFn(name,w,h,fn){if(SPR[name]!==undefined)return SPR[name];if(typeof document.createElement!=='function')return SPR[name]='';
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(!g)return SPR[name]='';
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const col=fn(x,y);if(col){g.fillStyle=col;g.fillRect(x,y,1,1)}}return SPR[name]=c.toDataURL()}
