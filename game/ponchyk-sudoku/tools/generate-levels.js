// Generate unique-solution "one duck per region/row/column, no touching" puzzles, deterministic (seeded).
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let R=Math.random;
const ri=n=>Math.floor(R()*n);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function placeQueens(n){
  const col=new Array(n),used=new Array(n).fill(false);
  function go(r){if(r===n)return true;for(const c of shuffle([...Array(n).keys()])){if(used[c])continue;if(r>0&&Math.abs(c-col[r-1])<=1)continue;used[c]=true;col[r]=c;if(go(r+1))return true;used[c]=false}return false}
  return go(0)?col:null;
}
function grow(n,col){
  const reg=Array.from({length:n},()=>new Array(n).fill(-1));const fr=[];
  for(let r=0;r<n;r++){reg[r][col[r]]=r;fr.push([r,col[r]])}
  let left=n*n-n;const D=[[1,0],[-1,0],[0,1],[0,-1]];
  while(left>0){
    // pick a random region-cell on frontier, biased to make irregular shapes
    const [r,c]=fr[ri(fr.length)];const opts=D.map(([dr,dc])=>[r+dr,c+dc]).filter(([a,b])=>a>=0&&b>=0&&a<n&&b<n&&reg[a][b]<0);
    if(!opts.length)continue;const [a,b]=opts[ri(opts.length)];reg[a][b]=reg[r][c];fr.push([a,b]);left--;
  }
  return reg;
}
function solve(n,reg,limit=2){ // count solutions (row by row), return {count,nodes}
  let count=0,nodes=0;const usedC=new Array(n).fill(false),usedR=new Array(n).fill(false);const col=new Array(n);
  function go(r){if(count>=limit)return;if(r===n){count++;return}
    for(let c=0;c<n;c++){if(usedC[c]||usedR[reg[r][c]])continue;if(r>0&&Math.abs(c-col[r-1])<=1)continue;nodes++;
      usedC[c]=usedR[reg[r][c]]=true;col[r]=c;go(r+1);usedC[c]=usedR[reg[r][c]]=false;if(count>=limit)return}}
  go(0);return {count,nodes};
}
// human-ish difficulty: how far simple deductions get (singles in row/col/region + elimination)
function deduce(n,reg){
  const st=Array.from({length:n},()=>new Array(n).fill(0)); // 0 unknown, 1 duck, -1 x
  let steps=0,changed=true;
  const place=(r,c)=>{st[r][c]=1;for(let i=0;i<n;i++){if(st[r][i]===0)st[r][i]=-1;if(st[i][c]===0)st[i][c]=-1}
    for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(st[a][b]===0&&reg[a][b]===reg[r][c])st[a][b]=-1;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const a=r+dr,b=c+dc;if(a>=0&&b>=0&&a<n&&b<n&&st[a][b]===0)st[a][b]=-1}};
  while(changed){changed=false;steps++;
    const groups=[];for(let i=0;i<n;i++){groups.push([...Array(n).keys()].map(j=>[i,j]));groups.push([...Array(n).keys()].map(j=>[j,i]))}
    for(let k=0;k<n;k++){const g=[];for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(reg[a][b]===k)g.push([a,b]);groups.push(g)}
    for(const g of groups){if(g.some(([a,b])=>st[a][b]===1))continue;const cand=g.filter(([a,b])=>st[a][b]===0);
      if(cand.length===1){place(...cand[0]);changed=true;}
      else if(cand.length>1){ // cells that would kill this group if a duck placed elsewhere — elimination: cell adjacent to all candidates
        for(let a=0;a<n;a++)for(let b=0;b<n;b++){if(st[a][b]!==0)continue;if(cand.some(([x,y])=>x===a&&y===b))continue;
          if(cand.every(([x,y])=>Math.abs(x-a)<=1&&Math.abs(y-b)<=1)){st[a][b]=-1;changed=true}}}
    }
  }
  const solved=st.flat().filter(v=>v===1).length===n;
  return {solved,steps};
}
function make(n,seed){
  R=mulberry(seed);
  for(let tries=0;tries<4000;tries++){
    const col=placeQueens(n);if(!col)continue;const reg=grow(n,col);
    const s=solve(n,reg);if(s.count!==1)continue;
    const d=deduce(n,reg);
    return {n,reg,sol:col,nodes:s.nodes,easy:d.solved,steps:d.steps};
  }
}
// плавна складність: довше на малих полях, перші рівні кожного розміру — найпростіші,
// «хитрі» (не розв'язуються простою логікою) — лише в кінці розмірів 8×8 і більше
const plan=[[5,15,0],[6,20,0],[7,20,0],[8,20,.25],[9,16,.35],[10,9,.4]]; // size, count, частка хитрих
const levels=[];let seed=20261225;
for(const [n,cnt,hardShare] of plan){
  const pool=[];for(let i=0;i<cnt*(n>=10?12:6);i++){const p=make(n,seed++);if(p)pool.push(p)}
  pool.forEach(p=>p.score=p.nodes+p.steps*3);
  const easy=pool.filter(p=>p.easy).sort((a,b)=>a.score-b.score), hard=pool.filter(p=>!p.easy).sort((a,b)=>a.score-b.score);
  let nh=Math.min(hard.length,Math.round(cnt*hardShare)), ne=Math.min(easy.length,cnt-nh); nh=Math.min(hard.length,cnt-ne);
  const pickSpread=(arr,k,upto)=>{const used=new Set(),out=[];const m=Math.max(k,Math.floor(arr.length*upto));for(let i=0;i<k&&used.size<arr.length;i++){let j=Math.min(arr.length-1,Math.floor(i*(m-1)/Math.max(1,k-1)));while(used.has(j)&&j<arr.length-1)j++;while(used.has(j)&&j>0)j--;used.add(j);out.push(arr[j])}return out.sort((a,b)=>arr.indexOf(a)-arr.indexOf(b))};
  const chosen=[...pickSpread(easy,ne,n<=6?.6:.85),...pickSpread(hard,nh,.5)];
  chosen.forEach(p=>levels.push({n:p.n,r:p.reg.map(row=>row.join('')).join(''),s:p.sol.join(''),e:p.easy?1:0}));
}
const fs=require('fs');fs.writeFileSync(process.argv[2],JSON.stringify(levels));
console.log(levels.length, levels.map(l=>l.n+(l.e?'':'*')).join(' '));
