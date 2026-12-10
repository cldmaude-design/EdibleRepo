// Star Sovereign II — pxStar, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function pxStar(cx,cy,R,col){let o='';const px=3;for(let y=-R-2;y<=R+2;y++)for(let x=-R-2;x<=R+2;x++){const d=Math.sqrt(x*x+y*y);if(d>R+2)continue;
 o+=`<rect x="${cx+x*px}" y="${cy+y*px}" width="${px}" height="${px}" fill="${d>R?col:d>R-2?shade(col,1.15):'#fff6d6'}" opacity="${d>R?.35:1}"/>`}return o}
