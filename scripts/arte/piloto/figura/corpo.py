"""Corpo adulto a partir da malha CC0 do MakeHuman: formas somadas, pose por esqueleto."""
import json, math
from pathlib import Path
import numpy as np
D=Path('/tmp/fig/src/makehuman/makehuman/data')
def load(shape):
    V=[];F=[];g=None;G={}
    for l in open(D/'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '): G.setdefault(g,[]).append([int(t.split('/')[0])-1 for t in l.split()[1:]])
    V=np.array(V)
    for name,w in shape:
        for l in open(D/'targets'/(name+'.target')):
            if l[0]=='#' or not l.strip(): continue
            i,x,y,z=l.split(); V[int(i)]+=w*np.array([float(x),float(y),float(z)])
    return V,G
SK=json.load(open(D/'rigs/default.mhskel')); WT=json.load(open(D/'rigs/default_weights.mhw'))['weights']
def rot(axis,deg):
    a=np.radians(deg);x,y,z=np.array(axis,float)/np.linalg.norm(axis);c,s=np.cos(a),np.sin(a);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
def pose(V,turns,scale={}):
    """turns: osso -> lista de (eixo, graus) no espaço do corpo em repouso, em volta da junta."""
    J={k:V[v].mean(0) for k,v in SK['joints'].items()}
    B=SK['bones']; M={}
    def mat(b):
        if b in M: return M[b]
        p=mat(B[b]['parent']) if B[b]['parent'] else np.eye(4)
        h=J[B[b]['head']]; R=np.eye(3)
        for ax,d in turns.get(b,[]): R=rot(ax,d)@R
        R=R*scale.get(b,1)
        L=np.eye(4); L[:3,:3]=R; L[:3,3]=h-R@h
        M[b]=p@L; return M[b]
    out=np.zeros((len(V),3)); tot=np.zeros(len(V)); Vh=np.c_[V,np.ones(len(V))]
    for b,ws in WT.items():
        idx=np.array([i for i,_ in ws],int); w=np.array([x for _,x in ws])
        if not len(idx): continue
        out[idx]+=w[:,None]*(Vh[idx]@mat(b).T)[:,:3]; tot[idx]+=w
    ok=tot>1e-6; out[ok]/=tot[ok,None]; out[~ok]=V[~ok]
    JP={k:(mat(b)@np.r_[J[B[b]['head']],1])[:3] for b in B for k in [b]}
    return out,JP
