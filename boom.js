// Star Sovereign II — boom, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function boom(x,y,at,col,rep){let o='';for(let i=0;i<10;i++){const a=i*36*Math.PI/180,d=14+(i%3)*6,r=rep?'repeatCount="indefinite"':'fill="freeze"';
 o+=`<rect x="${x}" y="${y}" width="4" height="4" fill="${i%2?'#ffd166':col||'#ff6b4a'}" opacity="0"><animate attributeName="opacity" values="0;1;0" dur=".9s" begin="${at}s" ${r}/><animate attributeName="x" from="${x}" to="${x+Math.cos(a)*d}" dur=".9s" begin="${at}s" ${r}/><animate attributeName="y" from="${y}" to="${y+Math.sin(a)*d}" dur=".9s" begin="${at}s" ${r}/></rect>`}return o}
