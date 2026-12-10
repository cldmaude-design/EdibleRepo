// Star Sovereign II — nebula, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function nebula(W,H,o){const c=mk(W,H),g=c.getContext('2d'),im=g.createImageData(W,H),d=im.data;const R=o.ramp.map(hex),L=o.lane.map(hex);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,u=x/W,v=y/H;
  const band=Math.max(0,1-Math.abs((u-o.cx)+(v-.5)*o.tilt)*o.w);let gas=fbm(nA,x/o.sc,y/o.sc)*band*1.5;
  const lane=Math.max(0,1-Math.abs((u-o.cx-.04)+(v-.5)*o.tilt+ (fbm(nB,x/30,y/30)-.5)*.12)*o.w*2.6)*fbm(nC,x/18,y/18);
  let q=clamp(gas-lane*.9)*(R.length-1)+bay(x,y)-.5;q=Math.max(0,Math.min(R.length-1,Math.round(q)));let col=R[q];
  if(lane>.35&&gas>.25){const lq=Math.max(0,Math.min(L.length-1,Math.round((lane-.35)*L.length*1.3+bay(x,y)-.5)));col=L[lq]}
  d[i]=col[0];d[i+1]=col[1];d[i+2]=col[2];d[i+3]=255}
 g.putImageData(im,0,0);return c}
