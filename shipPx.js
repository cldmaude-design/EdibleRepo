// Star Sovereign II — shipPx, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function shipPx(k,x,y,col,flip){if(col===RIFT_COL)return alienPx(k,x,y,flip);const m=flip?-1:1;if(k==='c')return `<rect x="${x}" y="${y}" width="4" height="2" fill="${col}"/><rect x="${x+(flip?-1:4)}" y="${y}" width="1" height="1" fill="#fff"/>`;
 if(k==='f')return `<rect x="${x}" y="${y}" width="8" height="3" fill="${col}"/><rect x="${flip?x-2:x+8}" y="${y+1}" width="2" height="1" fill="#fff"/><rect x="${x+2}" y="${y-1}" width="3" height="1" fill="${col}"/>`;
 return `<rect x="${x}" y="${y}" width="13" height="5" fill="${col}"/><rect x="${x+4}" y="${y-2}" width="5" height="2" fill="${col}"/><rect x="${flip?x-2:x+13}" y="${y+2}" width="2" height="1" fill="#fff"/><rect x="${x+1}" y="${y+1}" width="2" height="1" fill="#0a1020"/>`}
