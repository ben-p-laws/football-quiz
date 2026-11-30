# run with /usr/local/bin/python3 (has PIL)
import sys
from PIL import Image, ImageDraw
out, cols, scale, *files = sys.argv[1:]
cols=int(cols); scale=float(scale)
ims=[Image.open(f).convert('RGB') for f in files]
ims=[i.resize((int(i.width*scale),int(i.height*scale))) for i in ims]
w=max(i.width for i in ims); h=max(i.height for i in ims)+16
rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h),'white')
d=ImageDraw.Draw(sheet)
for k,(im,f) in enumerate(zip(ims,files)):
    x=(k%cols)*w; y=(k//cols)*h
    d.text((x+4,y+2),f.split('/')[-1].replace('-mobile.png','').replace('-desktop.png',''),fill='black')
    sheet.paste(im,(x,y+16))
sheet.save(out)
