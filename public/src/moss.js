// Only fixed artwork is cached. Animation and camera coordinates stay out of the keys.
const mossPaths=new Map();
function mossPath(d){
  if(typeof Path2D!=='function')return null;
  if(!mossPaths.has(d))mossPaths.set(d,new Path2D(d));
  return mossPaths.get(d);
}
const velvetShapes=[
 ['M-26 1Q-23 -4 -16 -3Q-13 -10 -4 -6Q6 -12 12 -5Q22 -7 26 1Q21 5 15 3Q13 11 7 6Q1 3 -5 7Q-12 10 -16 4Q-22 6 -26 1Z','M-26 1Q-23 -5 -16 -4Q-13 -10 -4 -6Q6 -12 12 -5Q22 -7 26 1Q20 -1 16 1Q9 6 6 3Q-1 1 -7 4Q-14 6 -16 1Q-21 4 -26 1','M-24 0Q-21 -5 -16 -4Q-12 -10 -4 -6Q5 -12 12 -5Q20 -7 23 -2Q14 -4 9 -1Q3 -6 -4 -3Q-11 0 -15 -2Z','M-14 -4Q-11 -8 -6 -5Q-11 -3 -14 -4M0 -6Q5 -10 9 -6Q5 -7 0 -6'],
 ['M-26 1Q-23 -5 -15 -4Q-6 -11 1 -4Q8 -5 12 -2Q24 -3 26 2Q21 6 18 4Q14 2 9 7Q6 10 1 4Q-6 2 -12 6Q-18 10 -20 4Z','M-26 1Q-24 -5 -15 -4Q-6 -11 1 -4Q8 -5 12 -2Q24 -3 26 2Q17 0 14 2Q7 6 1 1Q-9 0 -13 3Q-18 6 -21 1Z','M-24 0Q-22 -4 -15 -4Q-7 -11 1 -4Q5 -5 10 -2Q-4 -1 -7 -3Q-13 0 -18 -1Z','M-15 -4Q-10 -9 -6 -5Q-11 -3 -15 -4M11 0Q16 -3 20 0Z'],
 ['M-26 1Q-24 -5 -18 -4Q-12 -9 -5 -5Q1 -10 7 -6Q21 -9 26 1Q19 2 18 9Q14 18 10 8Q6 4 2 7Q-4 12 -7 6Q-11 2 -17 5Q-24 5 -26 1','M-26 1Q-24 -5 -18 -4Q-12 -9 -5 -5Q1 -10 7 -6Q21 -9 26 1Q18 -2 15 7Q11 4 7 2Q1 2 -3 5Q-9 -1 -16 2Q-21 4 -26 1','M-25 0Q-22 -5 -17 -4Q-12 -9 -5 -5Q2 -10 7 -6Q18 -9 23 -2Q16 -5 11 -1Q7 -4 0 -2Q-6 0 -10 -3Q-14 0 -18 -1Z','M-4 -5Q0 -9 4 -5Q-1 -4 -4 -5M8 -5Q14 -8 18 -4Z']
].map(row=>row.map(d=>mossPath(d)));
const velvetGreens=[['#496b47','#77974f','#a6bc62','#c5d77e'],['#486f51','#6f9257','#97b56b','#bed182'],['#527544','#83a04c','#aaba5b','#ccda81']];
export function velvet(c,x,y,width,h,v=0,tone=0,r=0){
 c.save();c.translate(x,y);if(r)c.rotate(r);c.scale(width/52,h);
 const paths=velvetShapes[v],colors=velvetGreens[tone];
 for(let i=0;i<4;i++){c.fillStyle=colors[i];c.fill(paths[i])}
 c.restore()
}
const mossSkins=[
 ['M0 6Q1 -2 9 0Q16 -3 24 0Q35 -1 47 0Q58 -2 69 0Q76 1 84 0Q94 -2 99 0Q117 0 124 -2Q139 -2 146 0Q157 -1 160 4Q159 10 151 10Q144 15 131 11Q120 9 110 11Q103 15 92 11Q87 9 74 10Q56 11 48 10Q39 9 34 14Q28 17 20 12Q1 13 0 6',
 'M0 6Q1 -2 9 0Q16 -3 24 0Q35 -1 47 0Q58 -2 69 0Q76 1 84 0Q94 -2 99 0Q117 0 124 -2Q139 -2 146 0Q157 -1 160 4Q156 10 147 7Q139 11 130 8Q120 5 110 8Q104 12 96 8Q68 6 58 8Q46 6 38 8Q30 15 21 9Q14 7 9 9Q2 9 0 6',
 'M1 4Q2 -1 9 0Q16 -3 24 0Q35 -1 47 0Q58 -2 69 0Q76 1 84 0Q94 -2 99 0Q117 0 124 -2Q139 -2 146 0Q157 -1 159 3Q154 5 146 3Q136 6 129 4Q119 2 107 5Q93 3 80 4Q58 6 48 3Q38 3 33 5Q24 7 20 4Q10 3 1 4',
 'M5 1Q15 -3 23 0Q17 2 5 1M28 1Q34 -1 39 1Q34 3 28 1M81 2Q93 -2 102 1Q94 3 81 2M119 0Q132 -4 141 0Q127 2 119 0'],
 ['M0 5Q1 0 9 0Q26 -1 35 0Q45 0 53 -2Q61 -3 72 0Q86 -2 96 0Q106 1 117 -1Q130 -2 137 0Q156 -2 160 4Q160 11 148 11Q141 14 129 11Q112 9 104 13Q94 15 80 11Q62 8 52 11Q48 15 43 12Q29 9 21 11Q6 14 0 5',
 'M0 5Q1 0 9 0Q26 -1 35 0Q45 0 53 -2Q61 -3 72 0Q86 -2 96 0Q106 1 117 -1Q130 -2 137 0Q156 -2 160 4Q156 8 147 8Q140 11 128 8Q115 5 106 9Q94 12 84 8Q68 5 53 8Q46 11 40 8Q28 5 18 9Q6 10 0 5',
 'M1 4Q2 0 9 0Q26 -1 35 0Q45 0 53 -2Q61 -3 72 0Q86 -2 96 0Q106 1 117 -1Q130 -2 137 0Q155 -2 159 4Q149 2 142 5Q125 2 112 4Q105 6 88 4Q67 5 61 3Q46 3 42 5Q25 2 17 5Q10 3 1 4',
 'M8 1Q17 -1 25 1Q16 3 8 1M41 1Q60 -4 68 0Q54 3 41 1M78 1Q84 -1 92 1Q82 3 78 1M114 1Q128 -3 134 0Q124 3 114 1']
].map(row=>row.map(d=>mossPath(d)));
const mossPaint=['#4f7849','#80a355','#aec86b','#c9da83'];
// Each pair selects the end patches and one-sided patch, respectively.
const rareLogs=[[],[2,5],[6,3],[5,1]];
export function logStyle(level,index){
  return (rareLogs[level.stage]?.indexOf(index)??-1)+1;
}

export function fallen(c,x,y,w,style){
 c.save();c.translate(x,y);
 function paint(color,d){c.fillStyle=color;c.fill(mossPath(d))}
 const light=c.createLinearGradient(0,0,0,29);
 ['#d6a467','#bd8857','#a47551','#956849','#795441','#60483c'].forEach((v,i)=>light.addColorStop([0,.17,.36,.59,.84,1][i],v));
 c.save();c.scale(w/180,1);
 paint(light,'M0 14 Q0 2 9 1 C26 -1 39 2 56 .6 S90 1 101 1 Q120 -1 145 1 L170 1 Q180 2 180 15 Q179 30 170 29 Q150 27 133 29 C119 31 109 26 86 28 Q62 30 49 28 Q39 26 23 29 L9 28 Q0 28 0 14');
 paint('#ffe2a34d','M2 10 Q4 1 14 1 Q34 2 48 1.6 Q38 4 25 4 L30 5 Q8 4 2 10 M51 3 Q74 -1 96 2 Q78 2 69 5 L72 3Z');
 paint('#543b364d','M0 14 Q3 25 15 24 L28 23 Q45 20 57 24 Q68 27 94 24 L86 26 Q112 23 132 26 L161 22 L171 29 Q150 27 133 29 C119 31 109 26 86 28 Q62 30 49 28 Q39 26 23 29 L9 28 Q0 28 0 14');
 paint('#65423399','M3 16 Q10 12 22 13 Q31 13 40 9 L31 13 L34 13 Q16 14 3 16 M12 20 Q24 17 30 19 L24 19 L25 20Z M52 10 Q62 12 77 9 L69 12 L72 12 Q61 14 52 10 M74 18 Q92 13 113 18 L100 17 L104 19 Q90 16 74 18 M118 23 Q126 19 141 20 L137 21 L158 18 Q149 21 135 22 L136 21Z');
 paint('#efbd7e88','M7 17 Q18 14 26 15 L16 16Z M54 14 Q61 15 70 13 Q64 16 54 14 M81 19 Q89 17 97 19 L91 19 L93 20Z M108 22 L123 19 L119 21Z M136 24 L151 21 L146 23Z');
 c.restore();
 c.save();c.translate(w*(style===1?.49:.25),15);c.scale(.93,.79);c.rotate(-.11);
 paint('#754c38cc','M-18 6 Q-9 5 -6 -2 C-1 -11 4 -3 8 0 Q12 3 20 2 Q11 5 5 3 Q0 2 -4 5 Q-11 8 -18 6');
 paint('#b47e50','M-10 4 C-6 4 -6 -4 0 -4 C4 -4 3 0 8 2 C2 0 0 6 -10 4');
 paint('#744b37','M-4 2 C-3 -2 1 -4 2 0 Q2 3 -4 2');
 paint('#f4bf7c80','M-13 3 Q-7 0 -6 -4 Q-3 -9 3 -6 Q-2 -6 -4 -2 Q-6 2 -13 3');
 c.restore();
 c.translate(w-10,15);
 paint('#d7a26b','M-9 0 C-8 -15 8 -16 8 -1 C9 14 -9 16 -9 0');
 paint('#b57d50','M-6 4 C-11 -7 4 -15 6 -2 C7 7 -2 10 -4 4 C-6 -3 2 -5 2 0 Q1 3 -1 2 Q2 -2 -1 -1 C-6 2 2 9 4 1 C6 -11 -8 -7 -6 4 M-6 10 L-3 5 L-4 11Z');
 c.restore();
 onLog(c,x,y,w,style)
}
const endMoss=[
 ['#62443366','M106 4Q117 0 134 1L153 2Q158 3 159 8 Q154 5 148 7 Q145 9 141 8C136 8 138 14 130 13 Q126 13 123 9 Q120 7 115 8Z'],
 ['#537449','M106 4Q111 1 118 1Q125 -2 134 0Q143 -2 147 0Q157 0 159 7Q155 4 149 5C143 8 140 4 136 9Q131 15 125 10Q123 6 115 7Q110 7 106 4Z'],
 ['#89a653','M106 4Q111 1 118 1Q125 -2 134 0Q143 -2 147 0Q157 0 159 7Q153 2 147 4C143 6 136 2 133 8Q129 11 126 7Q124 4 117 5Q111 6 106 4'],
 ['#b2c76a','M107 4Q111 1 118 1Q125 -2 134 0Q143 -2 147 0Q154 0 157 4Q152 2 148 2Q143 4 138 2Q134 2 130 5Q127 2 122 3Q119 2 114 4Z'],
 ['#d3da85','M116 2Q124 -1 129 1Q124 1 122 2Z M138 1Q143 -1 146 1Q142 2 138 1']
].map(([color,d])=>[color,mossPath(d)]);
const patchArt=[
 ['#4f7449','M0 6Q1 0 9 0Q17 -2 23 0Q29 -2 37 0Q43 1 48 0Q60 1 65 6Q58 5 54 9Q47 11 42 9Q36 10 34 14Q29 19 24 13Q21 10 15 11Q3 13 0 6'],
 ['#81a352','M0 6Q1 0 9 0Q17 -2 23 0Q29 -2 37 0Q43 1 48 0Q60 1 65 6Q56 3 51 7Q44 6 38 7Q33 9 30 13Q24 6 16 8Q6 10 0 6'],
 ['#aec56b','M1 4Q2 0 9 0Q17 -2 23 0Q29 -2 37 0Q43 1 48 0Q55 0 61 4Q46 1 39 4Q31 3 27 6Q21 2 15 4Z'],
 ['#cad882','M7 2Q17 -2 22 1Q16 3 7 2M29 1Q36 -1 42 2Q36 1 29 1Z']
].map(([color,d])=>[color,mossPath(d)]);
export function onLog(c,x,y,w,style){
 if(style){
  c.save();c.translate(x,y);c.scale(w/160,1);
  if(style===1){
   c.save();c.scale(.77,.85);for(const [color,d] of patchArt){c.fillStyle=color;c.fill(d)}c.restore();
   for(const [color,d] of endMoss){c.fillStyle=color;c.fill(d)}
  }else{
   c.save();c.translate(160,0);c.scale(-1.35,1);for(const [color,d] of patchArt){c.fillStyle=color;c.fill(d)}c.restore();
   velvet(c,83,5,-32,.63,0,0);velvet(c,60,6,12,.42,1,0)
  }
  c.restore();return
 }

 const flip=x%7<3,paths=mossSkins[(x+y)%11<6?0:1];
 c.save();c.translate(flip?x+w:x,y);c.scale((flip?-1:1)*w/160,1);
 for(let i=0;i<4;i++){c.fillStyle=mossPaint[i];c.fill(paths[i])}
 c.restore()
}
