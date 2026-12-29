"""Rosto pintado como em figura de coleção: tudo desenhado aqui, em máscaras grandes."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S=3072; RNG=np.random.default_rng(4)
# coordenadas do rosto: x de -0.5 a 0.5, t de -0.05 a 0.95 (0 = queixo)
def px(p): return ((p[0]+.5)*S,(0.95-p[1])*S)
def bez(P,n=60):
    P=np.array(P,float); out=[]
    t=np.linspace(0,1,n)[:,None]
    if len(P)==4: return ((1-t)**3)*P[0]+3*((1-t)**2)*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]
    if len(P)==3: return ((1-t)**2)*P[0]+2*(1-t)*t*P[1]+t*t*P[2]
def layer(): return Image.new('L',(S,S),0)
def poly(pts,blur=0):
    m=layer(); ImageDraw.Draw(m).polygon([px(p) for p in pts],fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m
def stroke(pts,widths,blur=1.2):
    pts=np.array(pts); d=np.gradient(pts,axis=0); n=np.c_[-d[:,1],d[:,0]]; n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    w=np.interp(np.linspace(0,1,len(pts)),np.linspace(0,1,len(widths)),widths)[:,None]
    return poly(np.r_[pts+n*w,(pts-n*w)[::-1]],blur)
def hexc(c): c=c.lstrip('#'); return np.array([int(c[i:i+2],16) for i in(0,2,4)],float)
def paint(img,mask,color,a=1.0):
    m=np.asarray(mask,float)[...,None]/255*a; return img*(1-m)+hexc(color)*m
def ell(cx,cy,rx,ry,blur=0,tilt=0):
    a=np.linspace(0,2*np.pi,120); x=np.cos(a)*rx;y=np.sin(a)*ry; c,s=np.cos(tilt),np.sin(tilt)
    return poly(np.c_[cx+x*c-y*s,cy+x*s+y*c],blur)
def mul(a,b): return Image.fromarray((np.asarray(a,float)*np.asarray(b,float)/255).astype('uint8'))
def face(path,skin='#f3cdb4',iris='#2aa7a0',lash='#241a1c',brow='#5b3424',lip='#d98478',EX=.158,EY=.375,kind='fem',sorriso=0):
    img=np.ones((S,S,3))*hexc(skin); warm='#e88f7c'
    for s in(-1,1): img=paint(img,ell(s*.205,.27,.085,.045,S*.022),warm,.34)
    img=paint(img,ell(0,.235,.03,.022,S*.010),warm,.22)
    img=paint(img,ell(0,.03,.09,.03,S*.02),warm,.18)
    for s in(-1,1):
        X=lambda P:[(s*(EX+a),EY+b) for a,b in P]
        hi=.062 if kind=='fem' else .046
        up=np.r_[bez(X([(-.072,-.012),(-.055,hi*.75),(-.018,hi*1.12),(.018,hi*1.02)])),bez(X([(.018,hi*1.02),(.052,hi*.9),(.075,hi*.45),(.086,-.004)]))[1:]]
        lo=np.r_[bez(X([(.086,-.004),(.066,-.043),(.035,-.058),(.004,-.058)])),bez(X([(.004,-.058),(-.03,-.058),(-.056,-.044),(-.072,-.012)]))[1:]]
        open_=poly(np.r_[up,lo[1:]],2)
        img=paint(img,poly(np.r_[up,lo[1:]],S*.006),'#c98872',.35)
        img=paint(img,open_,'#fbf8f6')
        cx,cy=s*(EX+.004)-.004,EY+.002; rx,ry=.052,.067
        iy=mul(ell(cx,cy,rx,ry,2),open_)
        base=hexc(iris); dark=base*.28; mid=base*.8; light=np.minimum(255,base*1.1+75)
        yy,xx=np.mgrid[0:S,0:S]; X_=xx/S-.5; T_=.95-yy/S
        v=np.clip((T_-(cy-ry))/(2*ry),0,1)[...,None]
        r=np.sqrt(((X_-cx)/rx)**2+((T_-cy)/ry)**2)
        ang=np.arctan2(T_-cy,X_-cx)
        col=np.where(v<.45,light+(mid-light)*(v/.45),mid+(dark-mid)*((v-.45)/.55))
        streak=(np.sin(ang*26)*.5+np.sin(ang*41+1)*.5)*np.clip((r-.35)/.4,0,1)*np.clip(1-v[...,0]*1.2,0,1)
        col=np.clip(col*(1+.16*streak[...,None]),0,255)
        rim=np.clip((r-.84)/.14,0,1)[...,None]; col=col*(1-rim)+dark*.7*rim
        m=np.asarray(iy,float)[...,None]/255; img=img*(1-m)+col*m
        img=paint(img,mul(ell(cx,cy+.004,.018,.027,3),open_),'#0d0a10',.96)
        img=paint(img,mul(ell(cx,cy-.036,.026,.014,S*.004),iy),'#ffffff',.42)
        # sombra da pálpebra sobre o olho
        sh=np.array(up)-[0,.014]; img=paint(img,mul(poly(np.r_[up+[0,.02],sh[::-1]],S*.0035),open_),'#4a3a52',.55)
        # luz do mesmo lado nos dois olhos
        img=paint(img,mul(ell(cx-.017,cy+.027,.0125,.017,2,.2),open_),'#ffffff'); img=paint(img,mul(ell(cx+.019,cy-.026,.0065,.009,2),open_),'#ffffff',.92)
        # cílios
        img=paint(img,stroke(up+[0,.003],[.0016,.005,.0085,.0095,.0085,.006]),lash)
        tail=bez(X([(.070,.030),(.090,.012),(.112,.020)])); img=paint(img,stroke(tail,[.0075,.005,.0006]),lash)
        if kind=='fem':
            for a,b,c,d in((.055,.050,.082,.068),(.036,.062,.056,.082)):
                img=paint(img,stroke(bez(X([(a,b),((a+c)/2+.004,(b+d)/2-.003),(c,d)])),[.004,.0025,.0004]),lash)
        img=paint(img,stroke(lo[8:52],[.0006,.0028,.0022,.0008]),'#6a3a34',.85)
        crease=np.array(up)[18:100]+[0,.017]; img=paint(img,stroke(crease,[.0004,.0016,.0018,.0006]),'#a5604f',.8)
        by=.098 if kind=='fem' else .082
        b=bez(X([(-.075,by-.012),(-.03,by+.010),(.04,by+.022),(.098,by-.004)])); w=[.0035,.0055,.0045,.0007] if kind=='fem' else [.006,.0095,.007,.001]
        img=paint(img,stroke(b,w,2),brow,.92)
    # boca
    q=.006*sorriso; m=bez([(-.040,.139+q),(-.014,.130),(.014,.130),(.040,.139+q)]); img=paint(img,ell(0,.126,.024,.0075,S*.003),lip,.75)
    img=paint(img,stroke(m,[.0004,.0021,.0025,.0021,.0004]),'#8a3f3a',.95)
    img=paint(img,ell(0,.112,.018,.004,S*.003),'#b9705c',.3)
    img=paint(img,ell(.004,.222,.010,.0035,S*.0018),'#b9604c',.45)
    Image.fromarray(np.clip(img,0,255).astype('uint8')).resize((2048,2048),Image.LANCZOS).save(path)
if __name__=='__main__':
    face('/tmp/fig/rosto.png'); Image.open('/tmp/fig/rosto.png').resize((900,900)).save('/tmp/fig/r.png')
