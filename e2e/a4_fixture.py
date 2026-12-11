# Synthetic test photo: an A4 sheet and measuring marks on one flat plane, seen at an angle.
# World units are mm; pixel positions come from one known homography, so the true cm are known.
import json, numpy as np
from PIL import Image, ImageDraw
def H_from(src, dst):
    A=[]
    for (x,y),(u,v) in zip(src,dst):
        A+= [[x,y,1,0,0,0,-u*x,-u*y,-u],[0,0,0,x,y,1,-v*x,-v*y,-v]]
    _,_,V=np.linalg.svd(np.array(A,float)); return V[-1].reshape(3,3)/V[-1][-1]
def P(H,x,y):
    p=H@[x,y,1]; return (p[0]/p[2], p[1]/p[2])
a4=[(0,0),(210,0),(210,297),(0,297)]
px=[(150,300),(430,320),(445,700),(120,690)]   # tilted, slightly keystoned
H=H_from(a4,px)
marks={ "chest":((260,120),(790,120)), "shoulder":((305,40),(745,40)), "length":((525,20),(525,540)), "sleeve":((745,40),(745+180,40+550)) }
im=Image.new("RGB",(1600,1200),(176,160,140)); d=ImageDraw.Draw(im)
for i in range(0,1600,37): d.line([(i,0),(i+300,1200)],fill=(168,152,133),width=2)  # floor grain
d.polygon([P(H,*c) for c in a4],fill=(250,250,247))
out={}
for k,(a,b) in marks.items():
    pa,pb=P(H,*a),P(H,*b); out[k]={"a":pa,"b":pb,"cm":round(float(np.hypot(b[0]-a[0],b[1]-a[1]))/10,2)}
    for q in (pa,pb): d.ellipse([q[0]-6,q[1]-6,q[0]+6,q[1]+6],fill=(200,30,40))
out["corners"]=[P(H,*c) for c in a4]
import os; D=os.path.dirname(os.path.abspath(__file__)); im.save(os.path.join(D,"a4_fixture.jpg"),quality=92); json.dump(out,open(os.path.join(D,"a4_fixture.json"),"w"),indent=1); print(json.dumps({k:v["cm"] for k,v in out.items() if k!="corners"}))
print([tuple(round(c) for c in q) for q in out["corners"]])
