import pyopenjtalk,numpy as np,os,glob
from pyopenjtalk import HTSEngine
rng=np.random.default_rng(1)
V=[glob.glob(os.path.dirname(pyopenjtalk.__file__)+'/htsvoice/*.htsvoice')[0]]+['dev/out/hts/%s.htsvoice'%e for e in('neutral','happy','angry','sad')]
N=['ド','レ','ミ','ファ','ソ','ラ','シ'];os.makedirs('dev/out/syn',exist_ok=True)
L={(k,s):pyopenjtalk.extract_fullcontext(N[k]+s) for k in range(7) for s in('','ー','ッ')}
def rs(x,r):return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
for v,p in enumerate(V):
  for fs in ((1.0,1.2) if v<2 else (1.12,)):
    out=[];lab=[]
    for t in range(15):
      for k in range(7):
        e=HTSEngine(p.encode());e.set_speed(rng.uniform(.7,1.35)*1/fs) ;e.add_half_tone(rng.uniform(-3,4))
        x=np.array(e.synthesize(L[k,rng.choice(['','','ー','ッ'])]),dtype=float);sr=e.get_sampling_frequency()
        x=rs(x,fs*rng.uniform(.97,1.03)*sr/48000)
        a=rng.uniform(-.25,.25);x[1:]=x[1:]+a*x[:-1]
        th=np.abs(x)>.01*np.abs(x).max();i=np.where(th)[0];x=x[i[0]:i[-1]]
        x*=rng.uniform(.25,1)/np.abs(x).max();out+=[np.zeros(int(48000*rng.uniform(.6,1))),x];lab.append((k,sum(map(len,out))))
    y=np.concatenate(out+[np.zeros(24000)]).astype('f4');n=f'dev/out/syn/{v}_{fs}'
    y.tofile(n+'.f32');open(n+'.txt','w').write('\n'.join(f'{k} {e}' for k,e in lab))
