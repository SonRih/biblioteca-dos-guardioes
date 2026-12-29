from piloto import *
A_=A
def capita(P):
    body=Q.body
    blue,deep=P.tint(.62),mat("#15233b",.55); gold=mat("#d9a441",.25,1); white=mat("#f3ede0",.7); leather=mat("#3c2418",.42,coat=.25); teal=mat("#2fb7a8",.35)
    A.legs(mat("#22283a",.75)); A.boots(P,leather,mat("#1c120d",.6),mat("#6a4128",.5))
    # camisa, corpete com ilhoses e cinto
    lathe([(.02,1.28),(.25,1.28),(.262,1.4),(.215,1.62),(.225,1.76),(.28,1.95),(.3,2.06),(.24,2.2),(.12,2.27),(.02,2.28)],white,squash=.72)
    lathe([(.2,1.42),(.262,1.42),(.232,1.6),(.236,1.74),(.285,1.88),(.2,1.9)],deep,squash=.76)
    for i in range(4):
        z=1.5+i*.095
        for s in(-1,1): ball((s*.055,-.195-.004*i-(.012 if i==3 else 0),z),.012,gold)
        if i<3: 
            for s in(-1,1): tube([(s*.055,-.205,z),(-s*.055,-.212,z+.095)],.006,gold)
    lathe([(.2,1.35),(.274,1.35),(.272,1.43),(.2,1.43)],leather,squash=.76); box((0,-.212,1.39),(.11,.03,.09),gold,bevel=.015); ball((0,-.232,1.39),(.026,.014,.026),teal)
    # segundo cinto caído, com bolsinha
    pts=[(math.sin(a)*.295,-math.cos(a)*.225,1.33-.11*math.sin(a+.4)) for a in [i/24*2*math.pi for i in range(25)]]
    tube(pts,.022,leather,bezier=False); box((.2,-.2,1.2),(.13,.08,.13),mat("#6a4128",.5),(0,12,20),.03); ball((.205,-.245,1.21),.015,gold)
    # jabô em camadas
    for i in range(3):
        a=[(math.cos(j/18*math.pi)*(.09-.012*i),-.21-.012*i-.012*math.sin(j*1.9),2.12-.075*i-.02*math.sin(j*1.9)) for j in range(19)]
        for y in range(2): tube([(x,yy-.004,z-.022*y) for x,yy,z in a],[.014]*19,white,bezier=False)
    ball((0,-.225,2.17),(.034,.02,.04),teal); 
    # casaca: ombros justos, cintura marcada e saia ampla com pregas
    A.cloth([(.2,2.22),(.325,2.12),(.325,1.95),(.262,1.64),(.33,1.36),(.43,1.0),(.5,.62)],lambda t:26+14*t,.045,blue,gold,cy=.03,squash=.78)
    A.cloth([(.31,1.38),(.40,1.0),(.47,.66)],lambda t:42+12*t,.04,deep,None,cy=.03,squash=.76)
    # gola alta dobrada e lapelas
    A.cloth([(.215,2.36),(.17,2.27),(.2,2.2)],48,0,blue,gold,cy=.06,squash=.85,foldn=4)
    for s in(-1,1):
        plate([(s*x,z) for x,z in((0,0),(.13,-.04),(.155,-.2),(.05,-.42))][::s],.02,deep,(s*.1,-.222,2.13),(-8,0,s*22),.008)
        tube([(s*.225,-.255,2.09),(s*.25,-.258,1.93),(s*.15,-.262,1.71)],.01,gold)
        for z in(1.86,1.76,1.66): ball((s*.215,-.2-.0,z),.02,gold)
    arm=A.arms(P,body,blue)
    for s,(sh,e,end,d) in arm.items():
        A.cuff(end,d,deep,gold)
        # punho de renda
        for j in range(10):
            a=j/10*2*math.pi; q=d.to_track_quat("Z","Y"); v=Vector((math.cos(a)*.085,math.sin(a)*.085,.045)); v.rotate(q); ball(end+v,(.03,.03,.034),white)
        # dragona: onda em três lâminas e franja
        top=sh+Vector((s*.045,0,.085))
        for k in range(3): ball(top+Vector((s*.03*k,0,-.028*k)),(.135-.016*k,.13-.012*k,.03),gold if k%2==0 else deep,(0,s*(16+9*k),0))
        for j in range(9):
            a=math.radians(-80+20*j); o=Vector((s*math.cos(a)*.13,math.sin(a)*.13,0)); tube([top+o+Vector((s*.03,0,-.06)),top+o*1.08+Vector((s*.03,0,-.16))],[.011,.007],gold)
    # cordão da dragona ao peito
    for k in(0,.05): tube([(-.33,-.13,2.12),(-.26,-.27,1.93-k),(-.13,-.27,1.98-k),(-.07,-.24,2.08)],.011,gold)
if __name__=="__main__":
    import sys
    z='z' in sys.argv; H='h' in sys.argv
    def hat_hair(P):
        c=A.crown; A.crown=lambda h,n=10,**k:c(h,n,el=8,r=.84,**k)
        A.hair_long(P); A.crown=c
    build("capita",(A.hair_long if not H else hat_hair),dict(roupa="#1d4f86",chapeu="#1d4f86",olhos="#2aa7a0",sobrancelha="#4a2a1c",cabelo="#7a4326"),True,new_eyes,src=capita,showhat=H)
    lights(3.3)
    if z: camera((0,-13.2,2.9),(0,0,2.6),210)
    else: camera((0,-13.2,2.7),(0,0,1.62),116)
    render(f"/tmp/piloto/cap2{'z' if z else ''}{'h' if H else ''}.png",720,980,48)
