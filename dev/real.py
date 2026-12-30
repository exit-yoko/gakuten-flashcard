import wave,numpy as np,glob,os
rng=np.random.default_rng(2);d=glob.glob('dev/out/fsdd/recordings')[0];o='dev/out/real';os.makedirs(o,exist_ok=True)
for sp in sorted({os.path.basename(f).split('_')[1] for f in glob.glob(d+'/*.wav')}):
  out=[];lab=[]
  for t in range(12):
    for k in range(7):
      w=wave.open(f'{d}/{k}_{sp}_{t}.wav');x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768
      x=np.interp(np.arange(0,len(x)-1,8000/48000),np.arange(len(x)),x);x=x/np.abs(x).max()*rng.uniform(.3,1)
      out+=[np.zeros(int(48000*rng.uniform(.7,1))),x];lab.append((k,sum(map(len,out))))
  np.concatenate(out+[np.zeros(30000)]).astype('f4').tofile(f'{o}/{sp}.f32');open(f'{o}/{sp}.txt','w').write('\n'.join(f'{k} {e}' for k,e in lab))
