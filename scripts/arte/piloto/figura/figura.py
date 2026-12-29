import sys, math; sys.path[:0]=['/tmp/fig','/tmp/bdg/scripts/arte']
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix, noise
from corpo import *; from cabeca import head, front_y
import base
H=.256
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
MATS={}
def mat(c,rough=.62,metal=0,sss=0,sheen=0,coat=0,bump=None,img=None,glow=0):
    k=(c,rough,metal,sss,sheen,coat,bump,img,glow)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(str(len(MATS))); m.use_nodes=True; t=m.node_tree; n=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
    I=n.inputs; I['Base Color'].default_value=(*base.rgb(c),1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal
    I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(1,.45,.3); I['Subsurface Scale'].default_value=.006
    I['Sheen Weight'].default_value=sheen; I['Coat Weight'].default_value=coat
    if glow: I['Emission Color'].default_value=(*base.rgb(c),1); I['Emission Strength'].default_value=glow
    if img:
        i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(img); i.interpolation='Cubic'; i.extension='EXTEND'; t.links.new(i.outputs[0],I['Base Color'])
    if bump:
        tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); no=t.nodes.new('ShaderNodeTexNoise'); b=t.nodes.new('ShaderNodeBump')
        mp.inputs['Scale'].default_value=bump[0]; b.inputs['Strength'].default_value=bump[1]; b.inputs['Distance'].default_value=.002; no.inputs['Detail'].default_value=3
        t.links.new(tc.outputs['UV' if bump[2]=='uv' else 'Object'],mp.inputs[0]); t.links.new(mp.outputs[0],no.inputs['Vector']); t.links.new(no.outputs[0],b.inputs['Height']); t.links.new(b.outputs[0],I['Normal'])
        if bump[2]=='uv':
            r=t.nodes.new('ShaderNodeValToRGB'); a=np.array(base.rgb(c)); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72
            r.color_ramp.elements[0].color=(*(a*.62),1); r.color_ramp.elements[1].color=(*np.minimum(a*1.3+.004,1),1); t.links.new(no.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],I['Base Color'])
    MATS[k]=m; return m
def obj(v,f,m,sub=0,solid=0,offset=1,name='o'):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,q)) for q in f]); me.update()
    for q in me.polygons:q.use_smooth=True
    if m: me.materials.append(m)
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    if solid: s=o.modifiers.new('e','SOLIDIFY'); s.thickness=solid; s.offset=offset; s.use_rim=True
    return o
def tube(p,r,m,cyc=False,flat=None):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=4; c.resolution_u=6; c.use_fill_caps=True
    s=c.splines.new('POLY' if len(p)>24 else 'BEZIER'); T=s.points if len(p)>24 else s.bezier_points; T.add(len(p)-1); rr=r if hasattr(r,'__len__') else [r]*len(p)
    for a,q,x in zip(T,p,rr):
        a.co=(*q,1) if len(p)>24 else tuple(q); a.radius=x
        if len(p)<=24: a.handle_left_type=a.handle_right_type='AUTO'
    s.use_cyclic_u=cyc; c.materials.append(m); o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); return o
def ball(p,r,m,rot=(0,0,0)): return base.ball(tuple(p),r if hasattr(r,'__len__') else r,m,rot)

class Body:
    def __init__(s,sexo='f',turns={},legs=1.09):
        g={'f':'female','m':'male'}[sexo]
        V,s.G=load([(f'macrodetails/caucasian-{g}-young',.5),(f'macrodetails/asian-{g}-young',.5),(f'macrodetails/universal-{g}-young-averagemuscle-averageweight',.5),(f'macrodetails/universal-{g}-young-averagemuscle-minweight',.5),(f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions',.8)])
        hip=-.1; low=V[:,1]<hip; V[low,1]=hip+(V[low,1]-hip)*legs
        s.rest=V; P,JP=pose(V,turns,{'neck01':1})
        idx=np.unique(np.concatenate([np.array(f) for f in s.G['body']])); s.z0=P[idx,1].min()/10
        s.P=s.w(P); s.J={k:s.w(v[None])[0] for k,v in JP.items()}; s.idx=idx
        s.R=np.zeros((len(V),0)); 
        def W(names):
            o=np.zeros(len(V))
            for b,ws in WT.items():
                if any(b.startswith(n) for n in names):
                    for i,x in ws:o[i]+=x
            return o
        s.arm=W(['upperarm','lowerarm','metacarpal','finger','wrist']); s.hand=W(['metacarpal','finger','wrist']); s.leg=W(['upperleg','lowerleg','foot','toe']); s.shin=W(['lowerleg','foot','toe']); s.foot=W(['foot','toe']); s.head=W(['head','jaw','neck','oculi','levator','orbic','oris','risor','special','temporalis','tongue','eye'])
        s.fing=W(['finger']); s.low=W(['lowerarm'])
        s.torso=1-np.clip(s.arm,0,1)
    def w(s,P): return np.c_[P[:,0],-P[:,2],P[:,1]]/10-np.array([0,0,getattr(s,'z0',0)])
    def piece(s,test,m,off=0,sub=2,solid=0,fold=None,flat=0):
        """Casca da malha do corpo: as faces em que todos os cantos passam em `test`."""
        fs=[f for f in s.G['body'] if all(test[i] for i in f)]; use=sorted({i for f in fs for i in f}); mp={i:k for k,i in enumerate(use)}
        o=obj(s.P[use],[[mp[i] for i in f] for f in fs],m,name='casca'); me=o.data
        bm=bmesh.new(); bm.from_mesh(me)
        for _ in range(int(flat)): bmesh.ops.smooth_vert(bm,verts=bm.verts,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        bm.normal_update(); bm.to_mesh(me); bm.free()
        md=o.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=sub; g=bpy.context.evaluated_depsgraph_get(); n=bpy.data.meshes.new_from_object(o.evaluated_get(g)); o.modifiers.clear(); o.data=n
        co=np.array([v.co for v in n.vertices]); nn=np.array([v.normal for v in n.vertices])
        d=np.array([off(p) if callable(off) else off for p in co]) 
        if fold: d=d+np.array([fold(Vector(p)) for p in co])
        co+=nn*d[:,None]; n.vertices.foreach_set('co',co.ravel()); n.update()
        for q in n.polygons:q.use_smooth=True
        if solid: a=o.modifiers.new('e','SOLIDIFY'); a.thickness=solid; a.offset=1
        return o
    def hull(s,test,z,band=.018,n=180,c=(0,0)):
        p=s.P[s.idx][test[s.idx]]; p=p[np.abs(p[:,2]-z)<band]
        th=np.linspace(0,2*np.pi,n,endpoint=False); D=np.c_[np.sin(th),-np.cos(th)]
        if len(p)<3: return s.hull(test,z,band*1.8,n,c)
        h=((p[:,:2]-c)@D.T).max(0); C=np.cos(th[:,None]-th[None]); q=np.where(C>.15,h[None]/np.maximum(C,.15),9); return q.min(1)
def smooth(a,k): 
    for _ in range(k): a=(np.roll(a,1,-1)+a*2+np.roll(a,-1,-1))/4
    return a
def vsmooth(R,k):
    """Alisa de cima para baixo sem misturar a primeira linha com a última."""
    for _ in range(k): R=(np.r_[R[:1],R[:-1]]+2*R+np.r_[R[1:],R[-1:]])/4
    return R
def garment(B,test,zs,off,m,opening=0,flare=None,fold=0,nf=11,c=(0,0),solid=.004,trim=None,seed=0,N=180,bottom=None,sym=True,trimw=.0035):
    """Pano em volta do corpo: segue a silhueta, abre na frente, cai reto e ganha pregas para baixo."""
    R=[]; prev=None; zs=np.array(zs); 
    for i,z in enumerate(zs):
        r=B.hull(test,z,n=N,c=c)+(off(z) if callable(off) else off)
        if flare is not None and prev is not None: r=np.maximum(r,prev+flare(z)*(zs[i-1]-z))
        R.append(r); prev=r
    R=smooth(np.array(R),3); R=vsmooth(R,6 if len(zs)>14 else 1)
    V=[];Fc=[]; C=160; edges=([],[],[],[])
    for i,z in enumerate(zs):
        t=i/(len(zs)-1); op=opening(z) if callable(opening) else opening
        for j in range(C+1):
            a=op+(2*np.pi-2*op)*j/C; r=np.interp(a,np.linspace(0,2*np.pi,N+1),np.r_[R[i],R[i][0]])
            pr=math.sin(a*nf+seed+1.2*math.sin(a*2+seed))*.62+math.sin(a*nf*1.7+seed*2)*.38
            r=r+fold*t**1.4*pr; zz=z+(bottom(a) if bottom else 0)*t**3
            p=(c[0]+math.sin(a)*r,c[1]-math.cos(a)*r,zz); V.append(p)
            if j==0: edges[0].append(p)
            if j==C: edges[1].append(p)
            if i==0: edges[2].append(p)
            if i==len(zs)-1: edges[3].append(p)
    for i in range(len(zs)-1):
        for j in range(C):
            a=i*(C+1)+j; Fc.append((a,a+C+1,a+C+2,a+1))
    o=obj(V,Fc,m,sub=1,solid=solid,offset=0)
    if trim:
        if (opening(zs[-1]) if callable(opening) else opening)>.001: tube(edges[0]+edges[3][1:-1]+edges[1][::-1],trimw,trim)
        else: tube(edges[3],trimw,trim)
    return o,edges
def lock(pts,w,m,thick=.34,rid=4,twist=0,outc=(0,0,.5),seed=0,N=44,S=22,tip=1.6):
    P=np.array(pts,float); n=len(P); K=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]
    t=np.linspace(0,1,N)*(n-1); i=np.minimum(t.astype(int),n-2); u=(t-i)[:,None]; a,b,c,d=K[i],K[i+1],K[i+2],K[i+3]
    C=.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3)
    D=np.gradient(C,axis=0); D/=np.linalg.norm(D,axis=1)[:,None]; O=C-np.array(outc); O/=np.linalg.norm(O,axis=1)[:,None]
    prev=None; V=[];UV=[]
    for k in range(N):
        s=k/(N-1); o=O[k]-D[k]*O[k].dot(D[k])
        if prev is not None: o=o/max(np.linalg.norm(o),1e-6)*.35+prev*.65; o-=D[k]*o.dot(D[k])
        o/=np.linalg.norm(o); prev=o; sd=np.cross(D[k],o); a=twist*s; o,sd=o*np.cos(a)+sd*np.sin(a),sd*np.cos(a)-o*np.sin(a)
        ww=w*(.12+.88*math.sin(min(1,s/.22)*math.pi/2)**.8)*(1-max(0,(s-.3)/.7)**tip)+.0009
        for j in range(S):
            q=2*np.pi*j/S; x=np.cos(q); y=np.sin(q); g=1+.20*np.cos(x*math.pi*rid+seed)*(1 if y>0 else .5)
            V.append(C[k]+sd*x*ww+o*y*ww*thick*g*(1-.25*x*x)); UV.append((x*w*9+seed,s))
    F=[(k*S+j,k*S+(j+1)%S,(k+1)*S+(j+1)%S,(k+1)*S+j) for k in range(N-1) for j in range(S)]+[tuple(range(S-1,-1,-1)),tuple((N-1)*S+j for j in range(S))]
    o=obj(V,F,m,sub=1); l=o.data.uv_layers.new(name='u')
    for q in o.data.loops: l.data[q.index].uv=UV[q.vertex_index]
    return o
def ridge(p,sx,sz,amp,seed=0): 
    q=Vector((p.x*sx+seed,p.y*sx,p.z*sz)); return amp*(1-2*abs(noise.noise(q)))
def studio(h=1.66):
    base.area((-1.5,-2.6,2.7),(0,0,1.1),1.6,62,'#fff3e4'); base.area((2.2,-1.8,1.5),(0,0,1.0),1.8,24,'#e3ebff'); base.area((1.2,2.4,2.6),(0,0,1.2),1.2,60,'#ffe3c4'); base.area((-1.8,2.0,1.6),(0,0,1.1),1.2,30,'#cfe0ff')
def shot(path,loc,to,lens,w=800,h=1100,sm=40): base.camera(loc,to,lens); base.render(path,w,h,sm,.55,view='Standard',ambient_color='#ccd0dc')
