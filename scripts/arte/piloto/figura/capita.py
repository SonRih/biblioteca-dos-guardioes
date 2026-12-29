from figura import *; import rosto
from PIL import Image
def curl(B0,side,amt,thumb=.4,spread=0):
    """Fecha os dedos em volta do eixo de cada um, na posição de repouso."""
    V=B0; J={k:V[v].mean(0) for k,v in SK['joints'].items()}; bn=SK['bones']; h=lambda b:J[bn[b]['head']]; t=lambda b:J[bn[b]['tail']]; T={}
    across=h(f'metacarpal4.{side}')-h(f'metacarpal1.{side}')
    for f in range(1,6):
        for s in(1,2,3):
            b=f'finger{f}-{s}.{side}'; d=t(b)-h(b); ax=np.cross(np.cross(d,across),d) if f==1 else across
            a=amt[s-1] if f>1 else amt[s-1]*thumb; 
            if f>1:a*=.86+.07*f
            T[b]=[(across if f>1 else np.cross(d,np.cross(across,d)*0+np.array([0,0,1])),(-1 if side=='L' else 1)*a*(1 if f>1 else -1))]
    return T
def build(hair='#6e2f1c',iris='#1f9a94',skin='#f2cbb2',coat='#1c3f73'):
    reset(); r0,_=load([])
    T={'upperarm01.L':[((0,0,1),-27),((1,0,0),4)],'upperarm01.R':[((0,0,1),14),((1,0,0),22)],'lowerarm01.L':[((1,0,0),-14),((0,0,1),-8)],'lowerarm01.R':[((0,0,1),86),((0,1,0),-28)],
       'upperleg01.L':[((0,0,1),-6),((1,0,0),-3)],'upperleg01.R':[((0,0,1),7),((1,0,0),2)],'root':[((0,0,1),-2.2)],'spine03':[((0,0,1),3.5)],'spine01':[((0,1,0),4)],'clavicle.L':[((0,0,1),-3)],'clavicle.R':[((0,0,1),3)]}
    T.update(curl(r0,'L',(14,22,16))); T.update(curl(r0,'R',(14,22,16)))
    B=Body('f',T); P,J=B.P,B.J; print({k:J[k].round(3).tolist() for k in('neck01','neck03','head','spine03','upperarm01.L','lowerarm01.L','metacarpal1.L','upperleg01.L','lowerleg01.L','foot.L')})
    Sk=mat(skin,.5,sss=.25)
    navy=mat(coat,.72,sheen=.25,bump=((260,260,260),.12,'o')); deep=mat('#12233f',.75,sheen=.2); gold=mat('#c9964a',.36,.85); white=mat('#f4f0ea',.75,sss=.1); black=mat('#23222b',.7,sheen=.2); leather=mat('#4a2a1c',.42,coat=.15,bump=((90,90,90),.18,'o')); teal=mat('#2fb0a4',.2,coat=.6)
    # pele: pescoço, colo e mãos
    zc=J['neck03'][2]; chin=zc-.052
    B.piece((P[:,2]>J['neck01'][2]-.10)&(B.arm<.2)&(P[:,2]<chin-.004),Sk,0)
    a_,b_=J['neck01'],J['neck03']; tube([(0,a_[1]+.004,a_[2]-.03),(0,(a_[1]+b_[1])/2+.012,(a_[2]+chin)/2),(0,b_[1]+.022,chin+.02),(0,b_[1]+.03,chin+.09)],[.052,.0475,.047,.05],Sk)
    B.piece(B.hand>.35,Sk,0)
    # cabeça
    c=np.array([0,J['head'][1]+.028,zc-.052]); hv,hf=head(); hv=hv*H
    rosto.face('/tmp/fig/rosto.png',skin,iris,brow='#5a2c1e',sorriso=1); 
    M=Matrix.Translation(Vector(c))@Matrix.Rotation(math.radians(-7),4,'Y')@Matrix.Rotation(math.radians(9),4,'Z')@Matrix.Rotation(math.radians(3),4,'X'); X=lambda p:np.array(M@Vector((p[0]*H,p[1]*H,p[2]*H)))
    o=obj([M@Vector(p) for p in hv],hf,mat('#ffffff',.5,sss=.2,img='/tmp/fig/rosto.png')); uv=o.data.uv_layers.new(name='u')
    for l in o.data.loops: p=hv[l.vertex_index]/H; uv.data[l.index].uv=(p[0]+.5,p[2]+.05)
    for s in(-1,1): 
        e=ball(X((s*.375,.03,.36)),(.012,.02,.032),Sk,(0,s*10,0))
    # camisa, corpete, calça
    tor=B.torso>.6; body=lambda z0,z1:(P[:,2]>z0)&(P[:,2]<z1)&(B.arm<.75)
    B.piece((P[:,2]>.98)&(P[:,2]<J['neck01'][2]+.004)&(B.arm<.6),white,.006,flat=14,fold=lambda p:ridge(p,16,7,.0016))
    legs=B.torso>.5
    garment(B,legs,np.linspace(1.165,.955,22),.0045,deep,solid=.0025,trim=gold,trimw=.0025)
    B.piece((P[:,2]<1.0)&(B.foot<.3)&(B.arm<.1)&(P[:,2]>.30),black,.005,flat=6,fold=lambda p:ridge(p,14,26,.0018)*(1 if p.z<.62 or p.z>.8 else .4))
    fy=lambda z,x=0,o=.012: -np.interp(math.atan2(x,.1)%(2*np.pi),np.linspace(0,2*np.pi,181),np.r_[B.hull(legs,z),B.hull(legs,z)[0]])*math.cos(math.atan2(x,.1))-o
    for i in range(5):
        z=1.145-i*.036
        for s in(-1,1):
            ball((s*.02,fy(z,s*.02),z),.0032,gold)
            if i<4: tube([(s*.02,fy(z,s*.02)-.002,z),(0,fy(z-.018)-.004,z-.018),(-s*.02,fy(z-.036,s*.02)-.002,z-.036)],.0016,gold)
    # cintos
    hipR=lambda z,o:smooth(B.hull(legs,z)[None],4)[0]+o
    def strap(zf,o,m,w=.013,cl=None):
        a=np.linspace(0,2*np.pi,90); V=[];F=[]
        for i,t in enumerate(a):
            z=zf(t); r=np.interp(t,np.linspace(0,2*np.pi,181),np.r_[hipR(z,o),hipR(z,o)[0]])
            for q in(-w,w): V.append((math.sin(t)*r,-math.cos(t)*r,z+q))
        for i in range(89): F.append((2*i,2*i+2,2*i+3,2*i+1))
        obj(V,F,m,sub=1,solid=.004)
    strap(lambda t:.965,.013,leather); strap(lambda t:.925-.030*math.sin(t+.3),.018,leather,.009)
    b=(0,fy(.965)-.006,.965); tube([(b[0]+x*.02,b[1]-.002,b[2]+z*.017) for x,z in((-1,-1),(1,-1),(1,1),(-1,1))],.0028,gold,cyc=True); tube([(0,b[1]-.004,.965),(.022,b[1]-.004,.965)],.002,gold)
    # casaca: ombros e mangas na mesma casca, frente aberta; saia com pregas
    jac=B.piece((P[:,2]>.93)&(P[:,2]<J['neck01'][2]+.012)&(B.hand<.55),navy,lambda p:.0165+.004*max(0,abs(p[0])-.18)/.1+.006*max(0,min(1,(1.2-p[2])/.08))*(abs(p[0])<.17),flat=22,fold=lambda p:ridge(p,20,11,.0075,3)*min(1,max(.06,(abs(p.x)-.14)/.06))+ridge(p,40,30,.0012,8))
    bm=bmesh.new(); bm.from_mesh(jac.data)
    for s in(-1,1):   # recorte limpo da frente e da cintura
        a,b_=Vector((s*.045,0,1.32)),Vector((s*.070,0,.95)); d=(b_-a); no=Vector((-d.z,0,d.x)).normalized()
        if no.x*s<0:no=-no
        g=[x for x in list(bm.verts)+list(bm.edges)+list(bm.faces)]; bmesh.ops.bisect_plane(bm,geom=g,plane_co=a,plane_no=no)
    kill=[]
    for f in bm.faces:
        m=f.calc_center_median(); lim=.045+(1.32-m.z)/.37*.025
        if m.y<J['spine03'][1]-.02 and abs(m.x)<lim: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES'); bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(0,0,.985),plane_no=(0,0,-1),clear_outer=False)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z<.985 and abs(f.calc_center_median().x)<.200],context='FACES')
    bm.to_mesh(jac.data)
    # galão dourado nas bordas da frente
    for s in(-1,1):
        es=[e for e in bm.edges if e.is_boundary and all(v.co.y<J['spine03'][1]-.02 and s*v.co.x>0 and abs(v.co.x)<.085 and .985<v.co.z<1.335 for v in e.verts)]
        pts=sorted({tuple(v.co) for e in es for v in e.verts},key=lambda p:-p[2]); print('borda',len(pts))
        if len(pts)>4: k=np.array(pts)[::max(1,len(pts)//20)]; tube(k+np.array([0,-.003,0]),.0032,gold)
    bm.free(); jac.modifiers.new('e','SOLIDIFY').thickness=.004
    zs=np.linspace(1.0,.50,40); garment(B,legs,zs,.0155,navy,opening=lambda z:.42+(1.0-z)*1.0,flare=lambda z:-2 if z>.925 else .13+.62*max(0,.93-z),fold=.046,nf=9,trim=gold,seed=1.3,bottom=lambda a:-.07*math.sin(a/2)**2)
    garment(B,legs,np.linspace(.99,.53,36),.012,deep,opening=lambda z:.46+(1.0-z)*1.0,flare=lambda z:-2 if z>.925 else .10+.58*max(0,.93-z),fold=.044,nf=9,seed=1.3,bottom=lambda a:-.06*math.sin(a/2)**2)
    # gola alta e lapelas
    nk=J['neck01']; cc=(0,(J['neck01'][1]+J['neck03'][1])/2+.004); neck=(B.arm<.05)
    garment(B,neck,np.linspace(zc-.006,nk[2]+.004,10),lambda z:.016+.35*max(0,z-(zc-.045)),navy,opening=.62,c=cc,trim=gold,solid=.004,trimw=.0028)
    for s in(-1,1):
        Q=[(.030,.0,1.355),(.105,.0,1.315),(.112,.0,1.262),(.083,0,1.245),(.066,0,1.12),(.048,0,1.14)]
        Q=[(s*x,0,z) for x,_,z in Q]; me=[]
        nx,nz=9,14; Vv=[];Ff=[]
        L=[np.array(q) for q in((.040,1.352),(.052,1.115))]; R=[(.100,1.325),(.118,1.272),(.088,1.250),(.074,1.180),(.056,1.112)]
        for i in range(nz):
            t=i/(nz-1); l=L[0]*(1-t)+L[1]*t; k=t*(len(R)-1); a=min(int(k),len(R)-2); r=np.array(R[a])*(1-(k-a))+np.array(R[a+1])*(k-a)
            for j in range(nx):
                u=j/(nx-1); q=l*(1-u)+r*u; hh=B.hull(B.arm<.45,min(q[1],1.33)); th=math.atan2(s*q[0],.12)%(2*np.pi); rr=np.interp(th,np.linspace(0,2*np.pi,181),np.r_[hh,hh[0]])
                Vv.append((s*q[0],-math.sqrt(max(1e-5,rr*rr-q[0]**2))-.020-.007*math.sin(u*math.pi),q[1]))
        for i in range(nz-1):
            for j in range(nx-1): a=i*nx+j; Ff.append((a,a+1,a+nx+1,a+nx))
        obj(Vv,Ff,deep,sub=2,solid=.003,offset=0); tube([Vv[i*nx+nx-1] for i in range(nz)],.0024,gold)
        for z in(1.085,1.045): ball((s*.092,-np.interp(math.atan2(s*.092,.1)%(2*np.pi),np.linspace(0,2*np.pi,181),np.r_[B.hull(legs,z),B.hull(legs,z)[0]])*.72-.022,z),.0075,gold)
    # jabô: três babados
    for k in range(3):
        z=1.325-.030*k; V=[];F=[]
        for i in range(33):
            u=i/32*2-1; w=.030+.004*k
            for j in range(6): v=j/5; V.append((u*w*(.75+.5*v),fy(1.28)-.016-.006*math.cos(u*13)*v-.006*v+.012*u*u,z-.042*v+.003*math.cos(u*13)*v))
        for i in range(32):
            for j in range(5): a=i*6+j; F.append((a,a+1,a+7,a+6))
        obj(V,F,white,sub=1,solid=.0018)
    ball((0,fy(1.28)-.03,1.333),(.010,.007,.012),teal); tube([(.0125*math.cos(a),fy(1.28)-.03,1.333+.0145*math.sin(a)) for a in np.linspace(0,2*np.pi,13)[:-1]],.0018,gold,cyc=True)
    # punhos e dragonas
    for sd,s in(('L',1),('R',-1)):
        e,h=J[f'lowerarm01.{sd}'],J[f'metacarpal2.{sd}']; w=J[f'wrist.{sd}'] if f'wrist.{sd}' in J else h; d=Vector(w-e).normalized(); q=d.to_track_quat('Z','Y'); 
        def ring(at,prof,m,tr=None):
            V=[];n=40
            for z,r in prof:
                for i in range(n): a=2*math.pi*i/n; v=Vector((math.cos(a)*r,math.sin(a)*r*.86,z)); v.rotate(q); V.append(np.array(at)+np.array(v))
            F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]; obj(V,F,m,sub=1,solid=.003)
            if tr: tube(V[-n:],.0028,tr,cyc=True); tube(V[:n],.0028,tr,cyc=True)
        ring(w-np.array(d)*.012,[(-.085,.047),(-.05,.050),(-.02,.053),(0,.055)],deep,gold)
        ring(w-np.array(d)*.012,[(-.01,.034),(.008,.041),(.017,.046)],white)
        sh=J[f'upperarm01.{sd}']+np.array([s*.018,0,.052])
        for k in range(2): ball(sh+np.array([s*.006*k,0,-.004-.010*k]),(.050-.004*k,.046-.003*k,.009),(gold,deep)[k],(0,s*24,0))
        for k in range(13):
            a=math.radians(-96+16*k); o=np.array([s*math.cos(a)*.046,math.sin(a)*.042,-.012-math.cos(a)*.02]); tube([sh+o,sh+o*1.06+np.array([s*.003,0,-.018]),sh+o*1.08+np.array([s*.004,0,-.036])],[.0032,.0036,.0026],gold)
    # botas
    for sd,s in(('L',1),('R',-1)):
        k,f=J[f'lowerleg01.{sd}'],J[f'foot.{sd}']; sel=(B.leg>.6)&(np.sign(P[:,0])==s); 
        cen=lambda z:tuple(P[B.idx][sel[B.idx]&(np.abs(P[B.idx][:,2]-z)<.02)][:,:2].mean(0))
        zs=np.linspace(.46,.075,34); V=[];n=60
        Cn=vsmooth(np.array([cen(max(z,.11)) for z in zs]),14); R=np.array([smooth(B.hull(sel,max(z,.11),band=.03,n=n,c=Cn[i])[None],3)[0]+.007+.012*max(0,(z-.40)/.06) for i,z in enumerate(zs)]); R=vsmooth(R,8)
        for i,z in enumerate(zs):
            for j in range(n):
                a=2*np.pi*j/n; g=.0042*math.sin(z*165+2.2*math.sin(a+s))*math.exp(-((z-.135)/.04)**2); V.append((Cn[i][0]+math.sin(a)*(R[i][j]+g),Cn[i][1]-math.cos(a)*(R[i][j]+g),z))
        F=[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(len(zs)-1) for j in range(n)]; obj(V,F,leather,sub=1,solid=.003); tube(V[:n],.003,gold,cyc=True)
        c0=cen(.11); ang=math.radians(s*14); fx=Vector((math.sin(ang),-math.cos(ang),0)); rx=Vector((math.cos(ang),math.sin(ang),0)); V=[];n=40
        pr=[(-.048,.010,.030,.02),(-.044,.028,.075,.018),(-.02,.036,.105,.016),(.02,.037,.112,.014),(.055,.036,.092,.010),(.09,.040,.062,.006),(.125,.041,.047,.004),(.155,.033,.038,.004),(.176,.018,.026,.006),(.184,.004,.015,.010)]
        for y,w,hh,lo in pr:
            for j in range(n):
                a=2*np.pi*j/n; x=math.copysign(abs(math.cos(a))**.8,math.cos(a))*w; zz=lo+(hh-lo)*(.5+.5*math.copysign(abs(math.sin(a))**.8,math.sin(a))); p=Vector((c0[0],c0[1]+.006,0))+fx*y+rx*x; V.append((p.x,p.y,zz+.006))
        F=[(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n) for i in range(len(pr)-1) for j in range(n)]+[tuple(range(n)),tuple(range(len(pr)*n-1,(len(pr)-1)*n-1,-1))]; obj(V,F,leather,sub=2)
        V=[]
        for y,w,hh,lo in pr:
            for q in(-1,1): p=Vector((c0[0],c0[1]+.006,0))+fx*(y*1.02)+rx*(q*(w+.002)); V.append((p.x,p.y,lo+.004))
        obj(V,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(pr)-1)],mat('#1d1310',.6),sub=2,solid=.010,offset=0)
        p=Vector((c0[0],c0[1]+.006,0))-fx*.022; base.box((p.x,p.y,.008),(.055,.05,.024),mat('#1d1310',.6),(0,0,math.degrees(ang)),.006)
        z=.135; c1=cen(z); r=B.hull(sel,z,n=n,c=c1)+.0135; tube([(c1[0]+math.sin(a)*r[int(a/(2*np.pi)*n)%n],c1[1]-math.cos(a)*r[int(a/(2*np.pi)*n)%n],z+.012*math.cos(a)) for a in np.linspace(0,2*np.pi,30)[:-1]],.005,black,cyc=True)
    cabelo(X,hair); studio(); base.lathe([(.001,-.03),(.24,-.03),(.25,-.022),(.25,-.004),(.243,.0),(.001,.0)],mat('#1c2130',.3,coat=.6),segments=128)
def cabelo(X,color):
    hm=mat(color,.46,bump=((26,1.6,1),.35,'uv')); Oc=X((0,.02,.50)); rng=np.random.default_rng(3)
    from cabeca import W,F as Fr,B as Bk,pro
    def on(az,t,out=.05):
        a=math.radians(az); w,f,b=float(pro(t,W)),float(pro(t,Fr)),float(pro(t,Bk)); m=f*.42+b*.58; c=math.cos(a)
        return np.array([math.sin(a)*(w+out),m-c*((m-f if c>0 else b-m)+out),t])
    L=lambda pts,w,**k:lock([X(p) for p in pts],w*H,hm,outc=Oc,seed=float(rng.uniform(0,6)),**k)
    V=[];n=72;zs=np.linspace(.34,1.0,26)
    for t in zs:
        for j in range(n):
            az=360*j/n; lo=.66 if abs((az+180)%360-180)<60 else .30; tt=min(max(t,lo),.998); V.append(X(on(az,tt,.03 if t<.99 else .0)+np.array([0,0,.03*max(0,t-.8)/.2])))
    obj(V,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(zs)-1) for j in range(n)]+[tuple((len(zs)-1)*n+j for j in range(n))],hm,sub=1)
    root=np.array([.06,.02,1.045])
    dome=lambda az,k,z:root+np.array([math.sin(math.radians(az))*k,-math.cos(math.radians(az))*k,z])
    # duas camadas do redemoinho até a altura da orelha, com volume
    for lay,(cnt,o,w) in enumerate(((22,.085,.085),(19,.115,.062))):
        for i in range(cnt):
            az=62+236*(i+.5*lay)/cnt+rng.uniform(-4,4); L([dome(az,.01,.0),dome(az,.17,.012+.014*lay),on(az,.86,o+.02),on(az,.66,o+.03),on(az+rng.uniform(-5,5),.42,o+.015),on(az+rng.uniform(-6,6),.16+.1*lay,o)],w*rng.uniform(.85,1.15),thick=.34,rid=3)
    # franja: poucas mechas grandes e limpas, jogadas para um lado; por cima, fios soltos
    for a,b,low,w,o in((36,-80,.16,.088,.070),(28,-62,.27,.086,.085),(20,-43,.375,.080,.092),(12,-25,.415,.074,.096),(4,-8,.40,.066,.10),(-4,9,.445,.060,.10),(-12,26,.425,.066,.096),(-24,44,.35,.076,.09),(-36,62,.24,.084,.080),(-44,78,.14,.080,.075)):
        L([dome(a+b*.3,.03,.004),dome(a*.4+b*.6,.21,.012),on(a*.2+b*.8,.82,o+.03),on(a*.05+b*.95,.64,o+.022),on(b,(low+.64)/2,o+.004),on(b+(4 if b<0 else -4),low,o-.030)],w,thick=.30,tip=1.9,rid=3)
    for a,b,low in((10,-52,.40),(6,-34,.45),(0,-15,.36),(-6,1,.47),(-14,18,.47),(-26,36,.40)):
        L([dome(b*.7,.12,.02),on(b*.9,.80,.135),on(b*.97,.62,.125),on(b,low+.10,.09),on(b+3,low,.062)],.026,thick=.5,rid=1,tip=1.6)
    # fio rebelde
    L([dome(-20,.0,.0),dome(-50,.06,.07),dome(-75,.17,.10),dome(-85,.27,.05)],.018,thick=.6,rid=1)
    for s in(-1,1):
        for k,(az,ln,w) in enumerate(((72,-.55,.052),(80,-1.02,.064),(88,-.80,.058),(76,-.3,.024))):
            z=on(s*az,.0,.11); L([on(s*az*.75,.94,.08),on(s*az,.66,.11),on(s*az,.34,.10),z+np.array([s*.045,-.02,0]),z+np.array([s*(.13+.03*k),-.07,ln*.45]),z+np.array([s*(.10+.05*k),-.17,ln*.8]),z+np.array([s*(.18+.06*k),-.19,ln])],w,thick=.40,twist=s*.7,rid=3)
    for ring,(cnt,ln,w,o) in enumerate(((17,-1.95,.092,.05),(17,-1.75,.080,.10),(15,-1.45,.066,.145),(12,-1.05,.052,.17))):
        for i in range(cnt):
            az=96+168*i/(cnt-1)+rng.uniform(-5,5); a=math.radians(az); d=np.array([math.sin(a),-math.cos(a)*.7,0]); ph=rng.uniform(-1,1); l=ln*rng.uniform(.85,1.08); b=on(az,.26,o)
            sw=np.array([math.cos(a),math.sin(a)*.6,0]); g=.12+.03*ring
            L([on(az,.93,.03),on(az,.62,o+.02),b,b+d*(.08+g*.4)+sw*.06*ph+[0,0,l*.22],b+d*(.10+g)-sw*.08*ph+[.02,0,l*.46],b+d*(.26+g)+sw*.10*ph+[.05,0,l*.72],b+d*(.34+g*1.5)-sw*.07*ph+[.10,.02,l*.92],b+d*(.52+g*1.6)-sw*.02*ph+[.14,.02,l]],w,thick=.42,twist=ph*1.2,rid=3)
    for i in range(16):
        az=rng.uniform(85,275); a=math.radians(az); b=on(az,.4,.18); d=np.array([math.sin(a),-math.cos(a)*.7,0]); l=rng.uniform(-1.8,-.8); L([on(az,.8,.12),b,b+d*.18+[0,0,l*.4],b+d*.24+[.05,0,l*.7],b+d*.62+[.12,0,l]],.020,thick=.6,rid=1)
if __name__=='__main__':
    q=sys.argv[1] if len(sys.argv)>1 else 'cr'; sm=int(sys.argv[2]) if len(sys.argv)>2 else 24
    build()
    if 'c' in q: shot('/tmp/fig/c1.png',(0,-7,1.05),(0,0,.835),122,sm=sm)
    if 'r' in q: shot('/tmp/fig/c2.png',(-.35,-7,1.5),(0,0,1.40),390,sm=sm)
    if 'l' in q: shot('/tmp/fig/c3.png',(-4.6,-5.2,1.3),(0,0,.835),122,sm=sm)
    if 't' in q: shot('/tmp/fig/c4.png',(2.5,6.5,1.3),(0,0,.835),122,sm=sm)
