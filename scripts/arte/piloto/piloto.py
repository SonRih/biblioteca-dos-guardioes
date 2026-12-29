import sys, math
sys.path[:0]=[str(__import__('pathlib').Path(__file__).parent), str(__import__('pathlib').Path(__file__).parents[1])]
import base, proporcao as Q
Q.wrap()
import personagem as P
from base import *
import pecas, variedade, colecoes, skins
import bpy
def hand_of(p):
    h=P.hands("pe"); return Vector(h[-1][1]) if p.x<0 else Vector(h[1][1])
Q.HAND=hand_of
HEADS=("cabeca","olhos","sobrancelha","boca","cabelo","chapeu","barba")
class L(P.layer):
    def __enter__(self):
        self.old=Q.MODE; s=self.name.split('-')[0]
        Q.MODE="cabeca" if s in HEADS else "mao" if s in("mao","frente","esquerda","direita","luva") else "corpo"
        return super().__enter__()
    def __exit__(self,*a):
        super().__exit__(*a); Q.MODE=self.old
P.layer=L
def fists(material,pose,grow=1.0):
    old,Q.MODE=Q.MODE,"mao"; F0(material,pose,grow); Q.MODE=old
F0=P.fists; P.fists=fists
import anime as A
def build(kind,hair,colors,new,face,brow="reta",mouth="sorriso",pele="#d59a6c",src=colecoes,showhat=True):
    reset(); P.LAYERS.clear(); Q.ON=new
    with Group("b") as root:
        with P.layer("cabeca"):
            if new:
                t=P.tint(.55); ball(HEAD,HEAD_SIZE,t)
                for sd in(-1,1): ball(HEAD+Vector((sd*.72,.03,-.12)),(.07,.11,.15),t,(0,sd*14,0))
                ball(on_face(0,-.235,.0)[0],(.022,.035,.026),t)
            else: P.head()
        with P.layer("mao"):
            if new:
                Q.ON=False; A.hands(P,P.tint(.5),Q.body); Q.ON=True
            else: P.fists(P.tint(.5),"pe")
        with P.layer("olhos"): face(P)
        with P.layer("sobrancelha"): (A.brows(P,.03) if new else pecas.brows(P,brow))
        with P.layer("boca"): (A.nose_mouth(P,mouth) if new else pecas.mouth(P,mouth))
        if hair: hair(P)
        with P.layer("roupa"):
            if callable(src):
                Q.ON=False; src(P); Q.ON=new; g=None
            else: g=src.outfit(P,kind,"pe")
        with P.layer("luva"):
            if g: P.fists(g,"pe",1.12)
        if src is colecoes:
            with P.layer("esquerda"): colecoes.left(P,kind)
            with P.layer("direita"): colecoes.right(P,kind)
        elif not callable(src):
            with P.layer("frente"): src.weapon(P,kind)
        else:
            with P.layer("esquerda"): colecoes.left(P,kind)
        if showhat:
            with P.layer("chapeu"): (colecoes if callable(src) else src).headwear(P,kind,"pe")
        if new:
            with P.layer("pescoco"):
                Q.ON=False; tube([(0,.03,2.05),(0,.03,2.5)],.115,P.tint(.5)); Q.ON=True
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get(); out=[]
    for name,objs in list(P.LAYERS.items()):
        slot=name.split('-')[0]
        for o in objs:
            if name.endswith("descarte"): continue
            m=bpy.data.meshes.new_from_object(o.evaluated_get(graph),preserve_all_data_layers=True,depsgraph=graph)
            mw=o.matrix_world.copy(); flip=mw.determinant()<0
            for v in m.vertices:
                p=mw@v.co
                v.co=Q.head_point(p, slot not in('cabelo','chapeu')) if new and slot in HEADS else p
            if flip: m.flip_normals()
            m.update()
            for i,mt in enumerate(m.materials):
                if mt and mt.get("tinge"):
                    c=colors.get(slot) or (pele if slot in("cabeca","mao","pescoco") else "#ffffff")
                    k=mt.copy(); n=next(n for n in k.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
                    b=n.inputs["Base Color"].default_value; q=rgb(P.NEUTRAL); d=rgb(c)
                    n.inputs["Base Color"].default_value=[*(b[j]/q[j]*d[j] for j in range(3)),1]
                    n.inputs["Emission Color"].default_value=n.inputs["Base Color"].default_value
                    if slot in("cabeca","mao","pescoco"):
                        n.inputs["Subsurface Weight"].default_value=.2; n.inputs["Subsurface Radius"].default_value=(.12,.05,.03); n.inputs["Subsurface Scale"].default_value=.25
                    m.materials[i]=k
            out.append(m)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    r=bpy.data.objects.new("raiz",None); bpy.context.scene.collection.objects.link(r)
    for m in out:
        o=bpy.data.objects.new("m",m); bpy.context.scene.collection.objects.link(o); o.parent=r
    r.rotation_euler=(0,0,math.radians(9))
def lights(h):
    area((-3.4,-4.6,h+2.2),(0,0,h*.55),3.2,520,"#fff1dc"); area((4.2,-3.2,h*.8),(0,0,h*.5),3.5,260,"#c9d6ff")
    area((2.6,3.4,h+1.2),(0,0,h*.7),1.6,760,"#ffb04a"); area((-3.2,3.0,h*.9),(0,0,h*.55),1.6,520,"#ffd9a0")
def new_eyes(P): A.eyes(P)
def old_eyes(P): pecas.eyes(P,"anime")
