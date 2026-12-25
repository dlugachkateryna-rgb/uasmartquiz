// Рівні 101+ для «Пончик Судоку»: поле 10×10, саме розбиття на кольори має КІЛЬКА розв'язків,
// а єдиним розв'язок роблять підказки: 🦊 лисиця (на ній і навколо неї качок немає) та 🌊 озеро (поруч рівно одна качка).
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let R=Math.random;const ri=n=>Math.floor(R()*n);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function placeQueens(n){const col=new Array(n),used=new Array(n).fill(false);
  function go(r){if(r===n)return true;for(const c of shuffle([...Array(n).keys()])){if(used[c])continue;if(r>0&&Math.abs(c-col[r-1])<=1)continue;used[c]=true;col[r]=c;if(go(r+1))return true;used[c]=false}return false}
  return go(0)?col:null}
function grow(n,col){const reg=Array.from({length:n},()=>new Array(n).fill(-1));const fr=[];
  for(let r=0;r<n;r++){reg[r][col[r]]=r;fr.push([r,col[r]])}let left=n*n-n;const D=[[1,0],[-1,0],[0,1],[0,-1]];
  while(left>0){const [r,c]=fr[ri(fr.length)];const opts=D.map(([dr,dc])=>[r+dr,c+dc]).filter(([a,b])=>a>=0&&b>=0&&a<n&&b<n&&reg[a][b]<0);
    if(!opts.length)continue;const [a,b]=opts[ri(opts.length)];reg[a][b]=reg[r][c];fr.push([a,b]);left--}return reg}
function allSolutions(n,reg,limit){const out=[];const usedC=new Array(n).fill(false),usedR=new Array(n).fill(false);const col=new Array(n);
  function go(r){if(out.length>=limit)return;if(r===n){out.push(col.slice());return}
    for(let c=0;c<n;c++){if(usedC[c]||usedR[reg[r][c]])continue;if(r>0&&Math.abs(c-col[r-1])<=1)continue;
      usedC[c]=usedR[reg[r][c]]=true;col[r]=c;go(r+1);usedC[c]=usedR[reg[r][c]]=false;if(out.length>=limit)return}}
  go(0);return out}
const near=(sol,r,c)=>{let k=0;for(let dr=-1;dr<=1;dr++){const rr=r+dr;if(rr<0||rr>=sol.length)continue;if(Math.abs(sol[rr]-c)<=1&&!(dr===0&&sol[rr]===c))k++}return k};
const on=(sol,r,c)=>sol[r]===c;
function make(n,seed,lakeShare){
  R=mulberry(seed);
  for(let t=0;t<3000;t++){
    const col=placeQueens(n);if(!col)continue;const reg=grow(n,col);
    const sols=allSolutions(n,reg,400);if(sols.length<3||sols.length>=400)continue;
    const target=sols.find(s=>s.every((v,i)=>v===col[i]))||sols[0];
    let alive=sols.filter(s=>s!==target);const hints=[];const taken=new Set();
    while(alive.length){
      let best=null;
      for(let r=0;r<n;r++)for(let c=0;c<n;c++){const k=r*n+c;if(taken.has(k)||on(target,r,c))continue;
        if(hints.some(h=>Math.abs(Math.floor(h.k/n)-r)<=1&&Math.abs(h.k%n-c)<=1))continue;
        const nb=near(target,r,c);let type=null;
        if(nb===0)type='f';else if(nb===1&&R()<lakeShare)type='w';if(!type)continue;
        const kill=alive.filter(s=>type==='f'?(on(s,r,c)||near(s,r,c)>0):(on(s,r,c)||near(s,r,c)!==1)).length;
        const sc=kill+R()*0.5;if(kill>0&&(!best||sc>best.sc))best={k,type,sc,r,c};}
      if(!best)break;
      hints.push(best);taken.add(best.k);
      alive=alive.filter(s=>best.type==='f'?!(on(s,best.r,best.c)||near(s,best.r,best.c)>0):!(on(s,best.r,best.c)||near(s,best.r,best.c)!==1));
    }
    if(alive.length)continue;
    return {n,r:reg.map(x=>x.join('')).join('').replace(/\d/g,d=>d),reg,s:target.join(''),f:hints.filter(h=>h.type==='f').map(h=>h.k).sort((a,b)=>a-b),w:hints.filter(h=>h.type==='w').map(h=>h.k).sort((a,b)=>a-b),score:Math.log2(sols.length)+hints.length,sols:sols.length};
  }
}
const N=+process.argv[3]||200;const out=[];let seed=777001;
while(out.length<N){const p=make(10,seed++,.35);if(p)out.push(p)}
out.sort((a,b)=>a.score-b.score);
const lv=out.map(p=>({n:10,r:p.reg.map(row=>row.map(v=>v.toString(36)).join('')).join(''),s:p.s,e:0,f:p.f,w:p.w}));
require('fs').writeFileSync(process.argv[2],JSON.stringify(lv));
console.log(lv.length,'sols range',out[0].sols,out[out.length-1].sols,'hints avg',(out.reduce((a,p)=>a+p.f.length+p.w.length,0)/out.length).toFixed(1));
