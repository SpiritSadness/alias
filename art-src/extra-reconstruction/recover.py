#!/usr/bin/env python3
"""Recover original Igrolampa-owned winter art from the retained lossless contact atlas.
These are reconstructed runtime assets, not the lost original path data or old commit.
All coordinates are explicit and deterministic. No network or third-party art."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
import io, base64, json
ROOT=Path(__file__).parent
SOURCE=ROOT/'reference'/'Игролампа — Зимний атлас новых миров.png'
OUT=ROOT/'assets'/'extra'
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'routes').mkdir(exist_ok=True)
( ROOT/'proof').mkdir(exist_ok=True)
IDS=['five','spy','croc','who','truths','twenty','assoc','choice','journey']
# Entire lossless image is a screenshot contact sheet, each 336x346 content,
# 1px decorative border removed. Runtime was 393x873 cover of 180x380.
xs=[25,375,725]; ys=[107,509,911]
W,H=180,380; PW,PH=336,346
S=(873/380)*(336/393) # atlas pixel/logical art pixel
X0=(W-PW/S)/2
SRC=np.array(Image.open(SOURCE).convert('RGB'))
N=int(PH/S)
# sample pixel cell centres; exact source plate outside retained top fragment is unknown.
# Extension deliberately quiet / behind UI. Colors continue terrain/floor from retained edge.
END={'five':('#877f89','#59535c'),'spy':('#363633','#20292a'),'croc':('#47303b','#2d2230'),
'who':('#abb7b0','#657a7a'),'truths':('#584247','#322f3b'),'twenty':('#414b57','#263040'),
'assoc':('#7a9194','#435b66'),'choice':('#b8aca3','#776e6a'),'journey':('#9eacaa','#557477')}

def rgb(hex): return np.array(tuple(int(hex[i:i+2],16) for i in [1,3,5]))
def col(v): return '#'+''.join(f'{int(x):02x}' for x in v)
def svg_png(im,path):
 b=io.BytesIO(); Image.fromarray(im).save(b,format='PNG',optimize=True)
 data=base64.b64encode(b.getvalue()).decode()
 ww,hh=im.shape[1],im.shape[0]
 path.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{ww*2}" height="{hh*2}" viewBox="0 0 {ww} {hh}" shape-rendering="crispEdges"><image width="{ww}" height="{hh}" href="data:image/png;base64,{data}" style="image-rendering:pixelated"/></svg>\n',encoding='utf8')
def get_art(i):
 x,y=xs[i%3],ys[i//3]
 frag=SRC[y:y+PH,x:x+PW]
 # nearest center, source was 393-screen then downsampled into atlas. No invented bytes claimed.
 xx=np.clip(np.floor((np.arange(W)+.5-X0)*S).astype(int),0,PW-1)
 yy=np.clip(np.floor((np.arange(N)+.5)*S).astype(int),0,PH-1)
 native=frag[yy[:,None],xx[None,:]]
 # Recover sharp nearest-grid edges while keeping exact original scene colours as near as retained.
 # Lower area never in retained full fragment; grow a subdued ground from last row,
 # gently resolving local texture. Keep river/trail columns coherent below visible fragment.
 result=np.zeros((H,W,3),dtype=np.uint8);result[:N]=native
 edge=native[-1].astype(float); target1,target2=map(rgb,END[IDS[i]])
 id=IDS[i]; median=np.median(edge,axis=0)
 for y in range(N,H):
  k=y-N+1; p=k/(H-N); smooth=min(1.,k/13.)
  # Underlying floor extends continuously, no vertical projection of the retained cut line.
  # Station rail's diagonal exits left within 8 px, as in the actual visible fragment.
  prior=edge[np.minimum(W-1,np.arange(W)+k*3)] if id=='five' else edge
  base=median*(1-p)+target2*p
  result[y]=np.clip(prior*(1-smooth)+base*smooth,0,255).astype('uint8')
 if id in ('assoc','choice','journey'):
  # Continue physically coherent banks/path across the obscured lower viewport.
  # Match measured last retained row, then slowly vary the silhouette and palette.
  if id=='assoc':
   water=(edge[:,0]<140)&(edge[:,1]<164); q=np.flatnonzero(water)
   left,right=int(q.min()),int(q.max()); center=np.median(edge[left+8:right-8],axis=0)
   outsideL=np.median(edge[:10],axis=0);outsideR=np.median(edge[-10:],axis=0)
   for y in range(N,H):
    k=y-N+1;p=k/(H-N);l=max(-10,int(left-k*.19+2.6*np.sin(k/14)));r=min(190,int(right+k*.16+2.2*np.sin(k/16)))
    groundL=outsideL*(1-p)+rgb('#778a8b')*p;groundR=outsideR*(1-p)+rgb('#718588')*p
    watercol=center*(1-p)+rgb('#425a66')*p;bank=(groundL*.7+np.array([226,232,218])*.3)*(1-p)+groundL*p
    row=np.zeros((W,3));row[:]=groundL;row[np.arange(W)>r]=groundR;row[(np.arange(W)>=l)&(np.arange(W)<=r)]=watercol
    for pos in (l-2,l-1,r+1,r+2):
     if 0<=pos<W:row[pos]=bank
    mix=min(1,k/6);result[y]=np.clip(edge*(1-mix)+row*mix,0,255).astype('uint8')
  else:
   # Trail width grows toward near ground. Borders stay soft, never a vertical stripe.
   left,right=(67,118) if id=='choice' else (42,87)
   center=np.median(edge[left+6:right-6],axis=0);outside=np.median(edge[:12],axis=0)
   for y in range(N,H):
    k=y-N+1;p=k/(H-N);l=max(0,int(left-k*.21+2*np.sin(k/25)));r=min(179,int(right+k*.25+2*np.sin(k/23)))
    base=outside*(1-p)+target2*p;path=center*(1-p)+(target2-np.array([6,3,2]))*p
    row=np.tile(base,(W,1));row[l:r+1]=path
    for pos in (l-1,r+1):
     if 0<=pos<W:row[pos]=base*.5+path*.5
    mix=min(1,k/6);result[y]=np.clip(edge*(1-mix)+row*mix,0,255).astype('uint8')
 return result

def icon_from_atlas(i):
 x,y=xs[i%3],ys[i//3]; y+=PH+1
 # atlas icon 30px square with transparent display on uniform matte; adjacent label begins x+35.
 crop=SRC[y:y+32,x:x+32].copy(); bg=SRC[y+30,x-1].copy();
 alpha=(np.max(np.abs(crop.astype(int)-bg.astype(int)),axis=2)>7).astype(np.uint8)*255
 # discard isolated anti-matte noise; keep full drawn silhouette. Center to 32x32.
 ys1,xs1=np.nonzero(alpha)
 if not len(xs1):raise ValueError((i,bg))
 # Atlas icon region was centered within 30px; icon art rendered on alpha matte.
 im=Image.fromarray(np.dstack((crop,alpha)))
 # Match canonical optical 16x16 design grid at 32 px; source icon itself ~25 px.
 return np.array(im.resize((16,16),Image.Resampling.NEAREST))

arts={}
for i,id in enumerate(IDS):
 a=get_art(i);arts[id]=a;svg_png(a,OUT/f'{id}.svg');Image.fromarray(a).save(ROOT/'proof'/f'{id}-recovered.png')
 if i<8:
  icon=icon_from_atlas(i);svg_png(icon,OUT/f'{id}-icon.svg');Image.fromarray(icon).save(ROOT/'proof'/f'{id}-icon.png')
# grid with logical coordinates for precise semantic mask tracing.
for id,a in arts.items():
 im=Image.fromarray(a[:N]).resize((W*3,N*3),Image.Resampling.NEAREST)
 d=ImageDraw.Draw(im)
 for x in range(0,W,10): d.line((x*3,0,x*3,N*3),fill=(160,160,160),width=1); d.text((x*3+1,2),str(x),fill='white',stroke_fill='black',stroke_width=1)
 for y in range(0,N,10): d.line((0,y*3,W*3,y*3),fill=(160,160,160),width=1); d.text((1,y*3+1),str(y),fill='white',stroke_fill='black',stroke_width=1)
 im.save(ROOT/'proof'/f'{id}-grid.png')
print('Recovered plates',len(arts),'native retained span',N,'logical; assets',OUT)
