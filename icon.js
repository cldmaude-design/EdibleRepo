// Star Sovereign II — icon, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function icon(k){const [col,rows]=ICONS[k];let r='';rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch==='#')r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}));return `<svg class="ico" viewBox="0 0 7 7" fill="${col}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`}
