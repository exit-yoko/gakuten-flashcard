// node cmp.cjs voice.js dir snr [classes]
const V=require(process.argv[2]),fs=require('fs'),d=process.argv[3]+'/',snr=+process.argv[4],click=process.argv[5]==='c';
if(process.env.K)Object.assign(V.P,JSON.parse(process.env.K));const NE=21;let redo=0,R=[0,0,0,0,0],conf={},mis=0,per=[];
for(const f of fs.readdirSync(d).filter(x=>/f32$/.test(x))){const b=fs.readFileSync(d+f),x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)).slice();
 const lab=fs.readFileSync(d+f.replace('f32','txt'),'utf8').split('\n').map(l=>l.split(' ').map(Number));
 const ns=.03*10**(-snr/20);let p=0;for(let i=0;i<x.length;i++){p=.9*p+(Math.random()-.5);x[i]=x[i]*.3+p*ns*2}
 if(click)for(let j=0;j<lab.length;j++)if(j%3===0){const s=(j?lab[j-1][1]:0)+17000;for(let i=0;i<2500;i++)x[s+i]+=(Math.random()-.5)*.06*Math.exp(-i/600)}
 const got=[];let pos=0;const l=new V.Listener(48000,{word:u=>got.push([u,pos])});for(;pos<x.length;pos+=1024)l.push(x.subarray(pos,pos+1024));
 const it=lab.map(([k,e],i)=>{const h=got.filter(([u,t])=>t>=(i?lab[i-1][1]+16000:0)&&t<e+28000);return{k,u:h[0]?.[0]}});
 const bank=Array.from({length:7},(_,k)=>it.slice(0,NE).filter(i=>i.k===k&&i.u).map(i=>i.u));let ok=0,n=0;
 // 登録の失敗をまねる: 数個を別の音の声に取り違える
 if(process.env.BAD){const nb=+process.env.BAD;for(let j=0;j<nb;j++){const k=(j*3)%7;bank[k][0]=it.find((q,i)=>i>=NE+7*(j+1)&&q.k===(k+2)%7&&q.u).u}
  if(V.odd&&process.env.FIX){for(let z=0;z<9;z++){const o=V.odd(bank);if(!o.length)break;const {k,i}=o[0];redo++;bank[k].splice(i,1);const c=it.slice(63).filter(q=>q.k===k&&q.u);if(c.length)bank[k].push(c[z%c.length].u)}}}

 const far=V.limit(bank);
 for(const i of it.slice(NE)){n++;if(!i.u){R[3]++;continue}const r=V.rank(i.u,bank),near=r.find(q=>q.k===i.k).d/r[0].d;
  if(r[0].d>far)R[4]++;else if(r[0].k===i.k){R[0]++;ok++}else{near<1.2?R[1]++:R[2]++;conf[i.k+'>'+r[0].k]=(conf[i.k+'>'+r[0].k]||0)+1}}
 per.push(f.slice(0,5)+(100*ok/n|0));mis+=it.slice(0,NE).filter(i=>!i.u).length}
const n=R.reduce((a,b)=>a+b);console.log(process.env.K||'',process.argv.slice(2,6).map(s=>s.split('/').pop()).join(' '),'n',n,'ok%',(100*R[0]/n).toFixed(1),'[ok,near,wrong,missed,far]',R+'','enrollmiss',mis,'redo',redo,per.join(' '),JSON.stringify(conf))
