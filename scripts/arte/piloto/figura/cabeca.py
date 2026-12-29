"""Cabeça de anime por perfis: cada altura tem largura, frente e costas; nariz e boca são relevos."""
import numpy as np
T =[0,.015,.04,.08,.13,.19,.26,.34,.43,.53,.63,.73,.82,.89,.95,.985,1.0]
W =[.02,.062,.112,.168,.222,.272,.312,.343,.366,.380,.383,.368,.328,.270,.190,.105,.0]
F =[-.375,-.402,-.417,-.424,-.426,-.427,-.428,-.427,-.421,-.424,-.420,-.398,-.350,-.285,-.195,-.10,.02]
B =[-.33,-.27,-.19,-.08,.06,.20,.30,.365,.41,.435,.440,.425,.385,.325,.235,.14,.02]
def pro(t,P): 
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(T,P)(t)
def relief(x,t,kind='fem'):
    g=lambda a,b,s,r: np.exp(-(((x-a)/s)**2+((t-b)/r)**2))
    k=np.interp(t,[.20,.232,.262,.33,.45,.50],[0,1,.50,.17,.04,0])
    d=.044*k*np.exp(-(x/(.030+.012*np.clip((.26-t)/.05,0,1)))**2)
    d+=.010*g(0,.150,.05,.012)+.011*g(0,.117,.032,.011)-.011*g(0,.134,.045,.0065)-.006*g(0,.093,.05,.012)
    for s in(-1,1): d+=-.022*g(s*.158,.395,.085,.055)+.012*g(s*.225,.27,.08,.06)+.007*g(s*.16,.50,.10,.035)
    return d
def head(nt=260,na=256):
    t=np.r_[np.linspace(0,.6,int(nt*.7)),np.linspace(.6,1,int(nt*.3)+1)[1:]]
    w,f,b=pro(t,W),pro(t,F),pro(t,B); V=[]
    for i in range(len(t)):
        a=np.linspace(0,2*np.pi,na,endpoint=False)           # 0 = frente
        s,c=np.sin(a),np.cos(a); mid=(f[i]*.42+b[i]*.58)
        n=2.25; r=(np.abs(s)**n+np.abs(c)**n)**(-1/n)
        x=w[i]*s*r; d=np.where(c>0,mid-f[i],b[i]-mid); y=mid-c*r*d
        fr=np.clip(c,0,1)**.5; y=y-relief(x,t[i])*fr
        V.append(np.c_[x,y,np.full(na,t[i])])
    V=np.concatenate(V); Fc=[]
    for i in range(len(t)-1):
        for j in range(na):
            k=(j+1)%na; Fc.append((i*na+j,i*na+k,(i+1)*na+k,(i+1)*na+j))
    Fc.append(tuple(range(na-1,-1,-1)))
    return V,Fc
def front_y(x,z):
    """y da frente do rosto nesse ponto, sem relevos."""
    w,f,b=float(pro(z,W)),float(pro(z,F)),float(pro(z,B)); mid=f*.42+b*.58; u=min(abs(x)/w,.999); return mid-(1-u**2.25)**(1/2.25)*(mid-f)
