// Star Sovereign II — fleetIcon, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function fleetIcon(fl,x,y,col,flip){let o='',row=0;const n={d:Math.min(2,fl.ships.d),f:Math.min(3,fl.ships.f),c:Math.min(5,fl.ships.c)};
 for(const k of ['d','f','c']){for(let i=0;i<n[k];i++)o+=shipPx(k,x+(flip?-1:1)*(i*(k==='d'?16:k==='f'?11:6)),y+row,col,flip);if(n[k])row+=k==='d'?8:k==='f'?6:4}
 return o}
