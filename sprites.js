// Star Sovereign II — sprites, extracted verbatim from index.html (main 38a5564)
// Read-only reference.
function sprites(){
 const ship=["aa.........",".aab.......",".abbbb.....","aabbbbbbcc.",".abbbb.....",".aab.......","aa........."];
 const css=[];const put=(sel,url)=>{if(url)css.push(`${sel}{background-image:url(${url})}`)};
 put('.ship',sprite('ship',ship,{a:'#2f5a96',b:'#9fd8ff',c:'#ffffff'}));put('.arena .ship.tship',sprite('tship',ship,{a:'#1e5a3c',b:'#7fe0a8',c:'#ffffff'}));put('.arena .ship.tmor',sprite('tmor',ship,{a:'#1e5a3c',b:'#7fe0a8',c:'#ffd166'}));
 ['#6ee7a8','#ffc46b','#c58bff','#ff9ad5','#7cc4ff','#9be7ff'].forEach((col,i)=>put(`.ally.c${i}`,sprite('ally'+i,ship,{a:'#1b2547',b:col,c:'#ffffff'})));
 put('.bug i',sprite('bug',[".r.....r.","..rdddr..",".ddddddd.","rddoyoddr",".ddddddd.","..rdddr..",".r.....r."],{r:'#a01a2c',d:'#3c0814',o:'#ff3d33',y:'#ffcf9e'}));
 put('.thal',sprite('thal',["...gggggggg","..glllllllg",".glllldlllg","glllllllllg",".gllllllllg","..ggggggggg"],{g:'#3d5750',l:'#bcd0c6',d:'#2f4540'}));
 put('.kboom',sprite('boom',["....y....","..y.o.y..","...ooo...","y.owwwo.y",".oowwwoo.","y.owwwo.y","...ooo...","..y.o.y..","....y...."],{y:'#ffd27a',o:'#ff7a3d',w:'#ffffff'}));
 put('.flash,.spark',sprite('flash',["..w..",".wcw.","wcwcw",".wcw.","..w.."],{w:'#ffffff',c:'#9fd8ff'}));
 put('.sun',spriteFn('sun',15,15,(x,y)=>{const d=Math.hypot(x-7,y-7);return d>7.4?null:d>6.2?'#ff9a3c':d>3.5?((x+y)%2?'#ffd36b':'#ffb347'):'#fff4c8'}));
 put('.shield',spriteFn('shield',22,22,(x,y)=>{const d=Math.hypot(x-10.5,y-10.5);return d>10.8?null:d>9.6?'#9fd8ff':(d>8.4&&(x+y)%2)?'#4f8fbf':null}));
 put('.emp',spriteFn('emp',22,22,(x,y)=>{const d=Math.hypot(x-10.5,y-10.5);return d>10.8||d<9.6?null:'#bfe9ff'}));
 put('.maw',spriteFn('maw',24,20,(x,y)=>{const d=Math.hypot((x-12)/12,(y-10)/10);return d>1?null:d>.7?((x+y)%2?'#5a0a18':null):d>.4?((x+y)%2?'#7a0f22':'#4a0814'):'#8a1226'}));
 put('.arena',spriteFn('astars',48,40,(x,y)=>{const h=(x*73+y*151)%97;return h===0?'#9aa6d0':h===7&&(x+y)%3===0?'#4a568a':null}));
 const st=document.createElement('style');st.textContent=css.join('\n');document.head.appendChild(st)}
