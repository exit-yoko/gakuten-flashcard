// 声の聞き取り。スマホ任せの音声認識は使わず、本人の「ド」〜「シ」の声を覚えて、いちばん近いものを選ぶ。
// 音声はこの端末の外に出ない。
const Voice=(()=>{
// v,n: 声らしさの境目と必要なコマ数 / min: 静けさとの差(dB) / cut: 切りそろえる深さ(dB) / m: 母音の重み
const P={v:.5,n:4,min:12,cut:45,m:.5};
const HOP=.01,WIN=.025,BANDS=26,CEP=12;

// 1コマ(25ms)の波形から、音量(dB)、帯域ごとの強さ、声らしさ(0〜1)を取り出す
let DCT;
function extractor(sr){
  const n=Math.round(sr*WIN);let N=1;while(N<n)N*=2;
  const win=Float32Array.from({length:n},(_,i)=>.54-.46*Math.cos(2*Math.PI*i/(n-1)));
  const cos=new Float32Array(N/2),sin=new Float32Array(N/2),rev=new Uint32Array(N);
  for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=-Math.sin(2*Math.PI*i/N)}
  for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;rev[i]=j}
  const mel=f=>2595*Math.log10(1+f/700),inv=m=>700*(10**(m/2595)-1);
  const lo=mel(120),hi=mel(Math.min(8000,sr/2*.95));
  const pt=Array.from({length:BANDS+2},(_,i)=>inv(lo+(hi-lo)*i/(BANDS+1))*N/sr);
  DCT=Array.from({length:CEP},(_,k)=>Float32Array.from({length:BANDS},(_,b)=>Math.cos(Math.PI*(k+1)*(b+.5)/BANDS)*(1+5.5*Math.sin(Math.PI*(k+1)/22))/BANDS));
  const q=Math.max(1,Math.round(sr/8000)),low=new Float32Array(Math.floor(n/q)),lmin=Math.floor(sr/q/520),lmax=Math.floor(sr/q/85);
  // 声は同じ波が規則正しくくり返す。クリック音や息、こすれる音はくり返さない
  const voiced=(x,at)=>{
    let p=0;for(let i=0;i<low.length;i++){let v=0;for(let j=0;j<q;j++)v+=x[at+i*q+j];v/=q;low[i]=v-.9*p;p=v}low[0]=0;
    let best=0;for(let l=lmin;l<=lmax&&l<low.length-40;l++){let a=0,b=1e-12,c=1e-12;for(let i=l;i<low.length;i++){const u=low[i],w=low[i-l];a+=u*w;b+=u*u;c+=w*w}best=Math.max(best,a/Math.sqrt(b*c))}
    return best};
  const re=new Float32Array(N),im=new Float32Array(N),lg=new Float32Array(BANDS);
  return {n,hop:Math.round(sr*HOP),frame(x,at){
    re.fill(0);im.fill(0);
    for(let i=0;i<n;i++){const p=x[at+i]-.95*(i?x[at+i-1]:x[at]);re[rev[i]]=p*win[i]}
    for(let s=2;s<=N;s*=2)for(let h=s/2,st=N/s,i=0;i<N;i+=s)for(let k=0;k<h;k++){
      const c=cos[k*st],d=sin[k*st],a=i+k,b=a+h,tr=re[b]*c-im[b]*d,ti=re[b]*d+im[b]*c;
      re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti}
    let sum=0;
    for(let b=0;b<BANDS;b++){let e=0;const l=pt[b],m=pt[b+1],h=pt[b+2];
      for(let k=Math.ceil(l);k<h;k++)e+=(re[k]*re[k]+im[k]*im[k])*(k<m?(k-l)/(m-l):(h-k)/(h-m));
      e/=n*n;sum+=e;lg[b]=Math.log(e+1e-12)}
    return {db:10*Math.log10(sum+1e-12),b:lg.slice(),v:voiced(x,at),x:x.slice(at,at+Math.round(sr*HOP))};
  }};
}

// 流れてくる音から、声が出ているところだけを切り出す。
// まわりの静けさとの差で見るので、小さい声でも拾える
class Listener{
  constructor(sr,on){this.x=extractor(sr);this.on=on;this.buf=new Float32Array(0);this.pre=[];this.cur=null;this.floor=null;this.warm=0;this.hits=0;this.calm=0;this.active=true}
  reset(){this.cur=null;this.pre=[];this.hits=0;this.calm=0}
  push(s){
    const b=new Float32Array(this.buf.length+s.length);b.set(this.buf);b.set(s,this.buf.length);
    let at=0;for(;at+this.x.n<=b.length;at+=this.x.hop)this.step(this.x.frame(b,at));
    this.buf=b.slice(at);
  }
  step(f){
    if(this.floor==null)this.floor=f.db;
    if(this.warm<15){this.warm++;this.floor=Math.min(this.floor,f.db)+.05;this.pre.push(f);return}
    const up=f.db-this.floor;
    this.on.level?.(Math.max(0,Math.min(1,up/35)),!!this.cur);
    if(!this.cur){
      this.floor+=(f.db-this.floor)*(up<0?.25:up<8?.03:.006);
      this.pre.push(f);if(this.pre.length>16)this.pre.shift();
      if(!this.active){this.hits=0;this.calm=0;return}
      // 言いかけの途中から拾うと出だしが欠けるので、いったん静かになるまで待つ
      if(this.calm<6){this.calm=up>8?0:this.calm+1;return}
      this.hits=up>8?this.hits+1:Math.max(0,this.hits-1);
      if(this.hits>=4){this.cur=this.pre.splice(0);this.quiet=0;this.peak=Math.max(...this.cur.map(p=>p.db));this.on.start?.()}
      return;
    }
    this.cur.push(f);this.peak=Math.max(this.peak,f.db);
    this.quiet=f.db<Math.max(this.floor+6,this.peak-22)?this.quiet+1:0;
    if(this.quiet>=20||this.cur.length>220){
      const f=this.cur,long=f.length>220,u=trim(f,this.floor,this.peak);
      if(long)this.floor=Math.min(...f.slice(-100).map(p=>p.db));
      this.cur=null;this.hits=0;
      // 声らしいコマが少ないものは、物音や息とみなして捨てる
      const say=f.filter(p=>p.v>P.v&&p.db>this.peak-20).length>=P.n;
      long||u.length<8||this.peak-this.floor<P.min||!say?this.on.drop?.(long,f.map(p=>p.x)):this.on.word?.(shape(u,this.peak),{peak:this.peak,floor:this.floor,pcm:f.map(p=>p.x)});
    }
  }
}
// 特徴に「動き」(前後のコマとの差)を足す。子音から母音への変わり方が、音を見分ける手がかりになる
const MOVE=1;
function shape(f,peak){
  // いちばん強い帯域からずっと下は切りそろえる。静かすぎる部屋で、無音の帯域のゆれを拾わないため
  const cut=Math.max(...f.flatMap(p=>[...p.b]))-P.cut/4.343;
  const cep=p=>DCT.map(d=>{let t=0;for(let b=0;b<BANDS;b++)t+=d[b]*Math.max(cut,p.b[b]);return t});
  const v=f.map(p=>[...cep(p),Math.max(-30,p.db-peak)*.25]),at=i=>v[Math.max(0,Math.min(v.length-1,i))];
  return v.map((x,i)=>[...x,...x.map((_,k)=>(at(i+2)[k]-at(i-2)[k])*MOVE)]);
}
function trim(f,floor,peak){
  const a=Math.max(floor+5,peak-32),b=Math.max(floor+6,peak-22);
  let i=0,j=f.length;while(i<j&&f[i].db<a)i++;while(j>i&&f[j-1].db<b)j--;
  return f.slice(Math.max(0,i-1),j);
}

// 長さの違う2つの声を伸び縮みさせて重ね、違いの大きさを出す(DTW)
function dtw(a,b){
  const n=a.length,m=b.length,D=a[0].length;let p=new Float32Array(m+1).fill(1e9),q=new Float32Array(m+1);p[0]=0;
  for(let i=1;i<=n;i++){q.fill(1e9);
    for(let j=1;j<=m;j++){let d=0;const u=a[i-1],v=b[j-1];for(let k=0;k<D;k++){const t=u[k]-v[k];d+=t*t}
      d=Math.sqrt(d);q[j]=Math.min(p[j-1]+2*d,p[j]+d,q[j-1]+d)}
    [p,q]=[q,p]}
  return p[m]/(n+m);
}
// ドとソ、ミとシ、ファとラは母音が同じなので、出だしの子音の部分を別に比べて足す
const HEAD=14;
const mid=a=>{if(a.mid)return a.mid;const i=Math.floor(a.length*.4),j=Math.max(i+1,Math.ceil(a.length*.8)),m=new Array(CEP).fill(0);for(let t=i;t<j;t++)for(let k=0;k<CEP;k++)m[k]+=a[t][k]/(j-i);Object.defineProperty(a,'mid',{value:m});return m};
const euc=(a,b)=>{let d=0;for(let i=0;i<a.length;i++)d+=(a[i]-b[i])**2;return Math.sqrt(d)};
const dist=(a,b,w)=>dtw(a,b)+w*dtw(a.slice(0,HEAD),b.slice(0,HEAD))+P.m*euc(mid(a),mid(b));
const W=1.5;
// bank[k] = その音の見本の一覧。近い順に {k,d} を返す
function rank(u,bank){
  return bank.map((t,k)=>{const d=t.map(x=>dist(u,x,W)).sort((p,q)=>p-q);return {k,d:d.length>1?(d[0]*2+d[1])/3:d[0]??1e9}}).sort((p,q)=>p.d-q.d);
}

// 登録した見本のうち、仲間より別の音に近いものを探す。言いまちがいや雑音が混ざると全体が狂うため
function odd(bank){
  const bad=[];
  bank.forEach((t,k)=>t.forEach((x,i)=>{
    const own=Math.min(...t.filter((_,j)=>j!==i).map(y=>dist(x,y,W)));
    const other=Math.min(...bank.map((o,j)=>j===k?1e9:Math.min(...o.map(y=>dist(x,y,W)))));
    if(own>other)bad.push({k,i,r:own/other});
  }));
  return bad.sort((a,b)=>b.r-a.r);
}
// 見本どうしの違いの大きさから、「どの音でもない」とみなす境目を決める
function limit(bank){
  const d=bank.flatMap(t=>t.flatMap((a,i)=>t.slice(i+1).map(b=>dist(a,b,W)))).sort((a,b)=>a-b);
  return d.length?d[d.length>>1]*2:1e9;
}

// マイクを開く。開いている間は、ボタンを押さなくても聞き取れる
async function open(ctx,on){
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true,channelCount:1}});
  try{
    const l=new Listener(ctx.sampleRate,on),src=ctx.createMediaStreamSource(stream);
    const url=URL.createObjectURL(new Blob(['registerProcessor("tap",class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.i=0}process(a){const x=a[0][0];if(x){this.b.set(x,this.i);this.i+=x.length;if(this.i>=1024){this.port.postMessage(this.b);this.b=new Float32Array(1024);this.i=0}}return true}})'],{type:'text/javascript'}));
    await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url);
    const node=new AudioWorkletNode(ctx,'tap'),mute=ctx.createGain();mute.gain.value=0;
    node.port.onmessage=e=>l.push(e.data);
    src.connect(node).connect(mute).connect(ctx.destination);
    return {listener:l,live:()=>stream.getAudioTracks().some(t=>t.readyState==='live'&&!t.muted),
      close(){node.port.onmessage=null;src.disconnect();node.disconnect();stream.getTracks().forEach(t=>t.stop())}};
  }catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
}
const supported=()=>!!(navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode);
return {Listener,rank,limit,odd,P,open,supported};
})();
if(typeof module!=='undefined')module.exports=Voice;
