// Star Sovereign II — lasers, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function lasers(x1,y1,x2,y2,n,col){let o='';for(let i=0;i<n;i++){const b=(i*0.23).toFixed(2),j=(i%3-1)*4;o+=`<line x1="${x1}" y1="${y1+j}" x2="${x2}" y2="${y2-j}" stroke="${i%2?col:'#fff6d6'}" stroke-width="2" opacity="0"><animate attributeName="opacity" values="0;1;0" dur=".25s" begin="${b}s" repeatCount="${Math.max(2,8-i)}"/></line>`}return o}
