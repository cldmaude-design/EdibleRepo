// Star Sovereign II — pxPlanet, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function pxPlanet(cx,cy,R,col,unknown,ring){let o='';const px=3;const base=unknown?'#5b6380':col;
 for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){if(x*x+y*y>R*R)continue;const lit=(x+y)<-R*0.4?1.25:(x+y)>R*0.6?0.65:1;const band=!unknown&&Math.abs(y-Math.round(R/3))<1?0.88:1;
  o+=`<rect x="${cx+x*px}" y="${cy+y*px}" width="${px}" height="${px}" fill="${shade(base,lit*band)}"/>`}
 if(unknown)o+=`<text x="${cx}" y="${cy+7}" class="svq">?</text>`;
 if(ring)o+=`<rect x="${cx-(R+3)*px}" y="${cy-1}" width="${(2*R+7)*px}" height="3" fill="${ring===true?'#ffd166':ring}" opacity=".85"/>`;return o}
