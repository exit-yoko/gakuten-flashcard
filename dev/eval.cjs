const V=require('../voice.js'),fs=require('fs');const d=__dirname+'/out/syn/';
const Ws=[0];const cache={};
for(const [snr,g] of [[+process.argv[2],.3]]){const T=Ws.map(()=>[0,0,0]);let miss=0,extra=0,tot=0,lat=[],mar=[[],[]];const conf={};
for(const f of fs.readdirSync(d).filter(x=>/f32$/.test(x))){const b=fs.readFileSync(d+f),x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)).slice();
 const lab=fs.readFileSync(d+f.replace('f32','txt'),'utf8').split('\n').map(l=>l.split(' ').map(Number));
 const ns=g*.1*10**(-snr/20);let p=0;for(let i=0;i<x.length;i++){p=.9*p+(Math.random()-.5);x[i]=x[i]*g+p*ns*2}
 const got=[];let pos=0;const l=new V.Listener(48000,{word:u=>got.push([u,pos])});for(;pos<x.length;pos+=1024)l.push(x.subarray(pos,pos+1024));
 const it=lab.map(([k,e],i)=>{const h=got.filter(([u,t])=>t>=e-9000&&t<e+28000);if(h[0])lat.push((h[0][1]-e)/48);return{k,u:h[0]?.[0]}});
 miss+=it.filter(i=>!i.u).length;extra+=got.length-it.filter(i=>i.u).length;
 const bank=Array.from({length:7},(_,k)=>it.slice(0,21).filter(i=>i.k===k&&i.u).map(i=>i.u));
 for(const i of it.slice(21)){if(!i.u)continue;tot++;Ws.forEach((w,j)=>{const r=V.rank(i.u,bank),m=r[1].d/r[0].d;if(r[0].k===i.k)T[j][0]++;else if(m<1.12)T[j][1]++;else T[j][2]++;{mar[+(r[0].k!==i.k)].push(m);mar.d??=[];mar.d.push(r[0].d);if(r[0].k!==i.k){const c='ドレミファソラシ';conf[i.k+'>'+r[0].k]=(conf[i.k+'>'+r[0].k]||0)+1}}})}}
 lat.sort((a,b)=>a-b);mar[0].sort((a,b)=>a-b);mar.d.sort((a,b)=>a-b);
 console.log('snr',snr,'gain',g,'n',tot,'miss',miss,'extra',extra,'lat med/95',lat[lat.length>>1]|0,lat[lat.length*.95|0]|0,'[ok,ambig,wrong]',Ws.map((w,j)=>w+':'+T[j]).join('  '),'margin5%',mar[0][mar[0].length*.05|0]?.toFixed(2),'d50/99',mar.d[mar.d.length>>1].toFixed(1),mar.d[mar.d.length*.99|0].toFixed(1),JSON.stringify(conf))}
