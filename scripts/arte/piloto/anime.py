import math
from base import *
import bpy
DARK={}
def shade(P,grey,rough=.2,coat=0,glow=0):
    m=mat(grey,rough,0,coat,glow); m["tinge"]=1; return m
EX,EZ=.268,-.095
def disc(side,dx,dz,out,size,m,roll=0):
    p,t=on_face(side*EX+dx,EZ+dz,out); return ball(p,size,m,t)
def eyes(P,mood="calmo"):
    ink=mat("#15101a",.35); white=mat("#f7f4f2",.5,glow=.12)
    for side in(-1,1):
        s=lambda pts,r,m,o:tube([on_face(side*(EX+x),EZ+z,o)[0] for x,z in pts],r,m)
        disc(side,side*.0,0,-.02,(.142,.035,.158),white)
        cx=-side*.012
        disc(side,cx,-.004,-.004,(.108,.03,.15),shade(P,"#4a4a52",.25))      # aro escuro
        disc(side,cx,-.012,.006,(.094,.026,.134),shade(P,"#c4c4c4",.2))      # íris
        disc(side,cx,-.07,.014,(.07,.022,.066),shade(P,"#ffffff",.2,glow=.55)) # luz de baixo
        disc(side,cx,.01,.019,(.044,.02,.07),ink)                            # pupila
        disc(side,cx,.088,.016,(.092,.02,.05),shade(P,"#33333c",.3))         # sombra da pálpebra
        w=mat("#ffffff",.3,glow=1.6)
        disc(side,.036,.056,.042,(.031,.01,.038),w); disc(side,-.036,-.066,.04,(.015,.008,.018),w)
        # cílio de cima, grosso no canto de fora
        s(((-.135,.05),(-.085,.128),(0,.164),(.085,.146),(.142,.078),(.182,.092)),[.012,.026,.036,.04,.03,.004],ink,.022)
        s(((.1,.13),(.165,.15),(.2,.165)),[.02,.013,.003],ink,.024)
        s(((-.07,.222),(.02,.244),(.11,.214)),[.004,.009,.004],mat("#7a4030",.7),.004)
        s(((.0,-.155),(.07,-.142),(.125,-.088)),[.002,.007,.003],mat('#6a3a30',.7),.0)
def brows(P,tilt=0):
    h=P.tint(.6)
    for side in(-1,1):
        tube([on_face(side*x,z,.016)[0] for x,z in((.1,.19-tilt),(.24,.245),(.42,.2+tilt*.6))],[.012,.024,.005],h)
def nose_mouth(P,kind="sorriso"):
    lip=mat("#8c3b34",.6)
    pts={"sorriso":((-.085,-.375),(-.03,-.402),(.04,-.402),(.1,-.365)),"firme":((-.06,-.39),(0,-.384),(.06,-.39)),"canto":((-.07,-.392),(0,-.396),(.1,-.352))}[kind]
    tube([on_face(x,z,.004)[0] for x,z in pts],[.004,.014,.014,.004][:len(pts)] if len(pts)==4 else [.005,.013,.005],lip)
def lock(points,width,mat_,thick=.42,twist=0):
    """Mecha chata e pontuda: engrossa logo depois da raiz e afina até a ponta."""
    pts=[Vector(p) for p in points]; dense=[]
    n=len(pts)
    def cr(t):
        i=min(int(t*(n-1)),n-2); u=t*(n-1)-i
        p=[pts[max(0,i-1)],pts[i],pts[i+1],pts[min(n-1,i+2)]]
        return .5*((2*p[1])+(p[2]-p[0])*u+(2*p[0]-5*p[1]+4*p[2]-p[3])*u*u+(-p[0]+3*p[1]-3*p[2]+p[3])*u**3)
    N,S=fine(18,9),fine(10,6); verts=[];faces=[]
    for i in range(N+1):
        t=i/N; c=cr(t); d=(cr(min(1,t+.02))-cr(max(0,t-.02))).normalized()
        out=(c-HEAD).normalized(); out=out-d*out.dot(d); up=Vector((0,0,1)); up=up-d*up.dot(d); k=max(0,1-out.length*2.2); out=(out+up*k*1.2).normalized(); sidev=d.cross(out)
        w=width*(0.62+.38*math.sin(min(1,t/.35)*math.pi/2))*(1-max(0,(t-.35)/.65)**1.7)+.001
        for j in range(S):
            a=2*math.pi*j/S; ca,sa=math.cos(a),math.sin(a)
            ridge=1+.28*max(0,sa)**3
            verts.append(c+sidev*(ca*w)+out*(sa*w*thick*ridge))
    for i in range(N):
        for j in range(S):
            a=i*S+j;b=i*S+(j+1)%S; faces.append((a,b,b+S,a+S))
    faces.append(tuple(range(S-1,-1,-1))); faces.append(tuple(N*S+j for j in range(S)))
    me=bpy.data.meshes.new("mecha"); me.from_pydata(verts,[],faces); 
    for q in me.polygons:q.use_smooth=True
    import base
    o=base._add(me,mat_); m=o.modifiers.new("s","SUBSURF"); m.levels=m.render_levels=1
    return o
def f(x,z,o): return on_face(x,z,o)[0]
def sph(az,el,r=.8):
    a,e=math.radians(az),math.radians(el)  # az 0 = frente, positivo = direita de quem olha
    return HEAD+Vector((math.sin(a)*math.cos(e)*r,-math.cos(a)*math.cos(e)*r*.96,math.sin(e)*r))
def scalp(P,h): P.scalp(h,.34,-.6,.72,.07)
def fringe(h,items):
    for (az0,az1,low,w) in items:
        lock([sph(az0*.35,74,.77),sph(az0*.75+az1*.1,48,.86),sph(az0*.3+az1*.7,24,.85),sph(az1,low,.79)],w,h)
def crown(h,count=9,el=62,w=.21,start=70,end=290,low=-8,r=.88,seed=0):
    for i in range(count):
        az=start+(end-start)*i/(count-1); k=math.sin(i*2.4+seed)
        lock([sph(az,84,.76),sph(az,el,r),sph(az+4*k,28,r+.03),sph(az+9*k,low+9*k,r+.02+.05*k)],w,h)
def hair_long(P):
    h=P.tint(.46,coat=.05)
    with P.layer("cabelo-tras"):
        for i in range(13):
            az=82+196*i/12; k=math.sin(i*2.1)
            lock([sph(az,40,.8),sph(az,-5,.87),sph(az,-40,1.06)+Vector((0,.05,0)),Vector((math.sin(math.radians(az))*(.86+.08*k),.16-math.cos(math.radians(az))*.52,.42+.2*k)),Vector((math.sin(math.radians(az))*(.74+.12*k),.2-math.cos(math.radians(az))*.5,.0+.24*k))],.25,h)
    with P.layer("cabelo"):
        scalp(P,h); crown(h,10,low=-20)
        fringe(h,((-14,-34,-2,.17),(-30,-58,-16,.16),(6,-10,4,.15),(18,26,0,.17),(36,54,-14,.16)))
        for s in(-1,1): lock([sph(s*50,60,.8),sph(s*72,25,.88),sph(s*76,-20,.92),sph(s*66,-52,1.06),sph(s*58,-64,1.4)],.15,h)
def hair_spiky(P):
    h=P.tint(.46,coat=.05)
    with P.layer("cabelo"):
        scalp(P,h)
        for ring,(el,n,le,w) in enumerate(((8,9,.34,.2),(36,9,.4,.2),(64,6,.4,.19))):
            for i in range(n):
                az=70+220*(i+.5*(ring%2))/(n-1); k=math.sin(i*2.7+ring)
                b=sph(az,el,.72); d=(b-HEAD).normalized()
                lock([b,b+d*.2+Vector((0,.03,.03)),b+d*(le+.08*k)+Vector((.05*k,.1,-.08+.05*k))],w,h,.5)
        fringe(h,((-20,-44,-6,.17),(-8,-20,-12,.16),(6,6,-4,.17),(20,28,-10,.16),(38,56,-12,.17)))
        for s in(-1,1): lock([sph(s*60,52,.8),sph(s*78,18,.88),sph(s*80,-22,.84)],.13,h)
def hair_side(P):
    h=P.tint(.46,coat=.05)
    with P.layer("cabelo"):
        scalp(P,h); crown(h,11,low=-26,r=.86)
        for a,b,low,w in((24,-50,0,.2),(28,-26,6,.19),(30,-4,10,.18),(34,60,-6,.19)):
            lock([sph(a,72,.78),sph(a*.6+b*.2,56,.92),sph(a*.2+b*.7,34,.9),sph(b,low,.8)],w,h)
        for s in(-1,1): lock([sph(s*62,50,.8),sph(s*78,14,.86),sph(s*80,-28,.82)],.12,h)

def hands(P,skinm,body):
    for side,(elbow,hand) in P.hands("pe").items():
        e,h=body(Vector(elbow)),body(Vector(hand)); d=(h-e).normalized()
        tube([h-d*.17,h-d*.05],[.06,.062],skinm)
        ball(h,(.078,.07,.088),skinm)
        front=Vector((0,-1,0))
        for i in range(4):   # dedos fechados em volta do que segura
            z=.06-i*.04; k=1-abs(i-1.2)*.09
            tube([h+Vector((-side*.06,-.02,z)),h+Vector((-side*.055*0-side*.045,-.085*k,z)),h+Vector((side*.015,-.1*k,z-.004)),h+Vector((side*.06,-.062*k,z-.006))],[.022,.025,.025,.019],skinm)
        tube([h+Vector((side*.05,-.03,.07)),h+Vector((side*.03,-.085,.092)),h+Vector((-side*.03,-.1,.082))],[.028,.026,.018],skinm)
def cloth(profile,openang,folds,m,trim=None,cy=0,squash=.72,thick=.028,foldn=9,center=0,flare=None):
    """Tecido em volta do corpo, aberto na frente, com pregas que crescem para baixo. profile [(raio,z)] de cima para baixo."""
    C,R=fine(96,40),len(profile)*fine(6,3); verts=[];faces=[];edges=([],[]); bottom=[]
    z0,z1=profile[0][1],profile[-1][1]
    def at(t):
        i=min(int(t*(len(profile)-1)),len(profile)-2); u=t*(len(profile)-1)-i; u=u*u*(3-2*u)*.5+u*.5
        a,b=profile[i],profile[i+1]; return a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u
    for r in range(R+1):
        t=r/R; rad,z=at(t); op=openang(t) if callable(openang) else openang
        for c in range(C+1):
            u=c/C; a=math.radians(center+op+(360-2*op)*u)
            q=rad+folds*(t**1.8)*math.sin(a*foldn)*(.6+.4*math.sin(a*2.3+1))
            p=Vector((math.sin(a)*q,cy-math.cos(a)*q*squash,z+(.02*math.sin(a*foldn+1)*t*t if folds else 0)))
            verts.append(p)
            if c==0: edges[0].append(p)
            if c==C: edges[1].append(p)
            if r==R: bottom.append(p)
    for r in range(R):
        for c in range(C):
            a=r*(C+1)+c; faces.append((a,a+C+1,a+C+2,a+1))
    import base
    me=bpy.data.meshes.new("pano"); me.from_pydata(verts,[],faces)
    for q in me.polygons:q.use_smooth=True
    o=base._add(me,m); s=o.modifiers.new("e","SOLIDIFY"); s.thickness=thick; s.offset=0
    if trim:
        for e in edges: tube(e[::2]+[e[-1]],.015,trim,bezier=False)
        tube(bottom[::2]+[bottom[-1]],.015,trim,bezier=False)
    return o,edges,bottom
def boots(P,m,sole,cuff=None,top=.86):
    for s in(-1,1):
        x=s*.17
        lathe([(.02,.1),(.082,.1),(.085,.2),(.1,.42),(.118,.62),(.115,top),(.02,top)],m,(x,.03,0),squash=1.02)
        tube([(x,.06,.09),(x+s*.012,-.09,.085),(x+s*.02,-.2,.065)],[.085,.082,.058],m)
        box((x+s*.008,-.07,.022),(.165,.34,.036),sole,bevel=.015); box((x,.075,.04),(.13,.1,.075),sole,bevel=.012)
        if cuff: lathe([(.115,top-.13),(.15,top-.02),(.155,top+.03),(.12,top+.035),(.1,top-.02)],cuff,(x,.03,0),subsurf=1)
def legs(m):
    for s in(-1,1): tube([(s*.115,.01,1.36),(s*.15,-.005,1.05),(s*.17,.02,.72)],[.155,.128,.1],m)
def arms(P,body,m,r=.092,stop=.78):
    out={}
    for side,(elbow,hand) in P.hands("pe").items():
        e,h=body(Vector(elbow)),body(Vector(hand)); sh=Vector((side*.33,.02,2.1))
        end=e.lerp(h,stop); tube([sh,sh.lerp(e,.5)+Vector((side*.015,0,.01)),e,end],[r*1.12,r,r*.94,r*.9],m); out[side]=(sh,e,end,(h-e).normalized())
    return out
def cuff(end,d,m,trim,r=.13,l=.15):
    turn=[math.degrees(v) for v in d.to_track_quat("Z","Y").to_euler()]
    lathe([(.085,-l),(r*.9,-l*.9),(r*1.12,.0),(r*1.06,.015),(.08,-.01)],m,end,turn,subsurf=1)
    lathe([(r*1.09,-.022),(r*1.15,-.01),(r*1.13,.018),(r*1.05,.012)],trim,end,turn,subsurf=0)
