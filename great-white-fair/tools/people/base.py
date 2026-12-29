import numpy as np, json, glob, os
import os; D=os.environ.get('MAKEHUMAN','makehuman')+'/makehuman/data/'   # a copy of github.com/makehumancommunity/makehuman
def load():
    V=[];G={};g=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):g=l[2:].strip();G.setdefault(g,[])
        elif l.startswith('f '):
            q=[int(x.split('/')[0])-1 for x in l.split()[1:]]
            G[g].append([q[0],q[1],q[2]]); 
            if len(q)==4:G[g].append([q[0],q[2],q[3]])
    return np.array(V),{k:np.array(v) for k,v in G.items()}
def target(n):
    r=np.array([[float(x) for x in l.split()] for l in open(D+'targets/macrodetails/'+n+'.target') if l.strip() and l[0]!='#'])
    if r.ndim<2: return np.zeros(0,int),np.zeros((0,3))
    return r[:,0].astype(int),r[:,1:4]
def morph(V,spec):
    V=V.copy()
    for n,w in spec:
        i,d=target(n);V[i]+=d*w
    return V
