import sys
from PIL import Image, ImageDraw
def icon(size, out):
    S=size*4
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    r=int(S*0.22)
    d.rounded_rectangle([0,0,S-1,S-1],radius=r,fill=(14,18,24,255))
    c=S//2; g=int(S*0.09); L=int(S*0.2); w=max(4,int(S*0.055)); col=(57,255,20,255)
    d.ellipse([c-int(S*0.3),c-int(S*0.3),c+int(S*0.3),c+int(S*0.3)],outline=(57,255,20,110),width=max(3,int(S*0.025)))
    for (x1,y1,x2,y2) in [(c,c-g-L,c,c-g),(c,c+g,c,c+g+L),(c-g-L,c,c-g,c),(c+g,c,c+g+L,c)]:
        d.line([x1,y1,x2,y2],fill=col,width=w)
    rr=int(S*0.04); d.ellipse([c-rr,c-rr,c+rr,c+rr],fill=col)
    im.resize((size,size),Image.LANCZOS).save(out)
for s,o in [(80,'icon-80.png'),(130,'icon-130.png'),(192,'logo-192.png')]:
    icon(s, sys.argv[1]+'/'+o)
