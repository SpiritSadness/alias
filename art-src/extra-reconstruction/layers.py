#!/usr/bin/env python3
"""Deterministic semantic route-plane reconstruction over recovered original illustrations.
Polygon masks separate authored landmarks. The opaque underlay is rebuilt where occluded
by those landmarks; final composite exactly reproduces the recovered plate (not lost SVG).
No generic camera pan, fade-to-black, external sprites, or copied scene from other games."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
import json,sys
from scipy import ndimage
from recover import ROOT,OUT,W,H,N,IDS,arts,svg_png,rgb,col

# Coordinates are original 180x380 logical grid, visually traced from retained atlas.
# Polygons tightly bound whole semantic object (no unintentional rectangular wipe).
# Each consecutive item is a closed polygon, rectangles are 4 points.
def R(x1,y1,x2,y2):return[(x1,y1),(x2,y1),(x2,y2),(x1,y2)]
def P(*p):return list(zip(p[::2],p[1::2]))
SHAPES={
'five':[
 [P(0,75,31,76,41,79,43,87,43,96,39,100,0,100)],
 [P(0,10,24,10,27,11,45,11,48,9,65,10,89,13,103,18,111,20,110,27,0,27),R(10,21,15,76),P(13,40,13,35,27,22,31,22,27,27),R(67,22,70,53),P(65,49,73,49,74,53,81,57,86,65,87,76,82,84,76,89,62,90,54,85,50,78,50,65,56,56,64,52)],
 [R(19,128,73,132),R(22,134,74,137),R(20,139,73,142),R(27,139,32,151),R(65,138,70,150),P(80,135,81,132,90,132,90,134,97,135,98,147,80,147)]
],
'spy':[
 [P(36,84,49,83,49,81,69,81,71,84,99,84,99,120,36,120),P(90,84,104,61,106,58,108,58,107,62,93,85)],
 [P(114,84,118,78,129,73,134,74,138,79,141,84,141,89,114,89),P(134,88,138,88,142,99,143,120,148,121,153,124,153,127,129,127,129,123,139,121,139,101)],
 [P(20,122,23,118,30,118,32,116,35,117,36,121,40,123,38,127,21,128),P(99,118,110,117,116,119,124,122,118,128,107,129,98,124)]
],
'croc':[
 [P(67,48,74,49,79,53,81,59,80,65,75,70,68,72,61,69,57,65,56,58,59,52),P(21,82,29,71,52,93,66,73,71,77,78,87,86,88,99,86,109,91,117,77,124,82,136,91,148,88,157,98,158,118,21,118)],
 [P(70,80,80,78,87,80,96,84,95,96,91,105,87,111,82,110,76,103,74,98,73,93),P(86,111,88,111,88,120,83,120,84,111),P(87,71,101,70,108,72,110,77,108,88,106,95,101,99,95,95,92,91,88,88),P(106,96,109,96,112,118,110,118)],
 [P(0,0,43,0,41,10,36,23,31,39,26,52,25,66,30,82,32,102,31,117,0,117),P(131,0,180,0,179,117,150,117,148,105,151,88,154,70,150,56,143,37,138,22,134,11),P(0,0,179,0,179,4,162,9,149,10,141,9,127,3,118,6,109,9,98,9,87,5,80,3,68,8,59,10,48,8,36,2,23,8,11,11,0,7)]
],
'who':[
 [R(127,104,163,107),R(129,107,132,111),R(151,107,154,110)],
 [P(0,0,54,0,55,18,49,25,37,30,30,30,25,38,19,49,11,62,10,137,0,137),P(138,0,179,0,179,123,170,121,171,66,157,59,155,56,165,61,170,61,173,35,168,34,152,34,143,29,138,19),P(24,41,48,46,74,50,108,50,136,44,163,37,176,33,179,34,163,39,136,46,108,52,73,52,47,48,24,43),R(32,43,34,51),P(30,49,36,49,38,52,38,62,29,63,29,52),R(79,50,81,56),P(76,55,84,55,85,58,85,69,76,70),R(129,46,131,52),P(126,51,133,50,135,53,135,64,125,66,125,54)],
 [P(31,124,57,118,64,118,68,122,76,124,78,118,83,118,83,126,97,132,111,142,49,149,33,134)]
],
 'truths':[
 [P(0,89,10,86,10,79,15,74,25,71,31,74,36,79,37,88,36,94,41,92,49,94,50,101,45,114,38,121,13,122,4,118,0,115)],
 [P(116,58,124,51,132,46,140,43,149,45,154,49,158,57,161,63,161,67,116,67),R(140,67,144,106),R(137,105,150,108)],
 [P(48,123,70,116,82,125,71,135,60,134),P(76,121,96,115,106,124,91,129,87,134),P(103,117,122,111,136,119,118,127,108,125),P(87,135,102,129,106,130,91,138)]
],
 'twenty':[
 [P(0,0,30,0,24,12,17,29,13,50,11,72,11,106,14,109,17,114,10,116,0,114)],
 [P(68,96,79,88,83,86,87,79,95,78,103,72,118,65,127,56,132,54,141,60,143,65,138,72,131,74,111,83,103,89,94,95,84,101,78,104,75,102,69,101),P(101,91,107,94,106,103,101,106,80,132,73,132,94,104,99,100),P(101,102,105,103,106,137,101,137),P(105,101,108,100,132,129,132,132,127,132,105,108)],
 [P(41,122,45,120,51,118,53,120,60,121,55,125,52,126,44,125)]
],
 'assoc':[
 [P(52,119,59,116,67,116,71,120,65,124,53,123),P(71,113,80,111,86,113,86,117,77,120,70,118),P(85,109,92,107,98,109,99,113,89,116,84,114),P(99,106,106,105,112,107,112,111,105,115,98,112),P(111,102,117,102,120,105,116,108,111,108)],
 [P(0,0,54,0,67,15,72,23,72,31,63,37,53,45,43,51,34,54,25,57,15,58,0,57),P(119,0,179,0,179,72,163,67,151,53,143,53,131,47,120,43,118,34,120,25)],
 [P(0,43,9,46,13,63,12,88,9,115,8,130,11,137,0,146),P(169,65,176,67,179,63,179,150,169,149,170,128,171,92),P(3,128,7,125,16,128,20,131,15,138,7,140),P(28,124,32,119,34,119,39,123,34,128),P(0,149,8,150,14,154,12,159,5,160,0,158),P(138,120,143,117,147,117,154,121,151,126,142,125),P(153,135,156,132,163,130,169,134,166,141,160,141)]
],
 'choice':[
 [P(0,87,12,86,17,89,26,89,32,92,41,92,51,97,47,103,31,104,17,103,0,100),P(115,98,125,94,133,95,141,90,149,90,159,88,170,90,179,88,179,104,158,106,134,104,120,105)],
 [P(73,77,80,71,111,70,112,83,83,84,75,81),P(71,89,80,89,99,85,111,92,113,94,103,100,72,101),R(87,99,93,121)],
 [P(0,24,21,25,25,30,36,33,42,38,43,50,37,57,28,61,20,63,20,95,24,115,10,114,13,99,13,61,0,57),P(145,53,149,48,152,43,163,42,168,45,170,50,179,52,179,77,165,76,163,100,169,114,153,113,157,100,155,75,144,72,142,64)]
],
}
# Recovery refinement: keep whole attached tree/canopy silhouettes together and restore
# small thin shapes like tripod/clock supports rather than leave disconnected residual pixels.
# Full-window background physically stays fixed in each of these routes.
SHAPES['who'][1]=[P(24,41,48,46,74,50,108,50,136,44,163,37,176,33,179,34,163,39,136,46,108,52,73,52,47,48,24,43),R(32,43,34,51),P(30,49,36,49,38,52,38,62,29,63,29,52),R(79,50,81,56),P(76,55,84,55,85,58,85,69,76,70),R(129,46,131,52),P(126,51,133,50,135,53,135,64,125,66,125,54)]
SHAPES['who'][2]=[P(30,122,55,119,57,116,65,116,69,122,75,124,77,117,84,117,84,125,92,129,113,142,100,145,50,150,44,144,31,133)]
SHAPES['assoc'][1]=[P(0,0,54,0,67,15,72,23,72,33,63,40,52,46,45,51,35,56,22,57,14,62,13,91,9,119,8,131,7,138,0,145),P(118,0,179,0,179,151,167,150,168,139,170,121,170,92,169,70,158,62,149,54,141,54,132,48,120,43,117,34,119,25)]
SHAPES['assoc'][2]=[P(3,128,7,125,16,128,20,131,15,138,7,140),P(28,124,32,119,34,119,39,123,34,128),P(0,149,8,150,14,154,12,159,5,160,0,158),P(138,120,143,117,147,117,154,121,151,126,142,125),P(153,135,156,132,163,130,169,134,166,141,160,141)]
SHAPES['twenty'][0]=[P(110,22,114,20,115,23,113,28,114,33,119,36,125,34,126,37,122,41,116,42,110,39,107,34,108,27)]
SHAPES['twenty'][1]=[P(65,97,74,88,81,81,91,76,118,63,126,55,132,51,145,61,145,68,137,76,111,89,101,96,92,99,83,106,76,105,68,105),P(98,98,108,97,107,105,78,132,72,134,70,132,93,105),R(99,101,105,137),P(102,99,108,99,134,128,134,132,129,133,106,109)]
SHAPES['five'][1].extend([R(8,20,18,76),R(65,20,71,55)])
SHAPES['five'][2].extend([R(19,125,74,128),R(18,129,75,131)])
SHAPES['croc'][0]=[SHAPES['croc'][0][0]]  # stable winter mountain setting, moving round moon prop
SHAPES['croc'][1]=[P(69,78,80,76,91,80,99,84,96,98,91,107,87,111,82,111,76,106,70,95),P(82,110,89,110,87,120,81,120),P(85,71,101,68,109,70,112,77,109,87,108,95,101,101,94,97,91,92,85,87),P(104,96,109,96,113,118,109,119)]
SHAPES['choice'][1].extend([R(86,68,95,72),R(85,82,94,90)])
# 3 perspective depths. Subject/offset/timing vary by distinct environment, no viewport transform.
MOTION={
'five':([.10,.39], [('train',-10,0,.98,[40,96],[.35,.84]),('station canopy with clock',-13,-3,1.02,[24,10],[.32,.90]),('bench and suitcase',-13,6,1.035,[55,149],[.43,.94])]),
'spy':([.12,.42],[('radio',-9,2,1,[67,119],[.37,.84]),('desk lamp',10,2,1.015,[141,124],[.40,.90]),('notes and key',-10,6,1.03,[75,130],[.46,.94])]),
'croc':([.10,.37],[('moon on the stage backdrop',0,-7,1.035,[69,60],[.35,.85]),('theatrical masks',6,5,1.035,[92,113],[.39,.92]),('curtains and valance',0,-3,1.065,[90,0],[.44,.94])]),
'who':([.11,.40],[('jetty',8,0,1.02,[144,105],[.34,.83]),('hanging lanterns and cord',0,-5,1.015,[90,46],[.36,.91]),('picnic blanket',-12,9,1.07,[68,143],[.41,.94])]),
 'truths':([.10,.42],[('armchair',-5,2,1.01,[20,114],[.35,.83]),('reading lamp',8,3,1.03,[143,103],[.38,.90]),('envelopes and pencil',-11,7,1.05,[90,129],[.45,.94])]),
 'twenty':([.12,.41],[('crescent over the observatory',5,-3,1.015,[117,31],[.35,.85]),('telescope',10,3,1.025,[102,102],[.38,.92]),('observation notebook',-10,8,1.06,[50,124],[.47,.94])]),
 'assoc':([.10,.39],[('stepping stones',5,4,1.04,[86,115],[.36,.82]),('snowy canopy and tree trunks',0,-1,1.013,[90,90],[.38,.90]),('fern clusters at the stream edge',3,5,1.03,[90,130],[.44,.94])]),
 'choice':([.11,.40],[('bushes',4,0,1.01,[90,101],[.35,.83]),('fork sign',0,8,1.04,[90,117],[.40,.91]),('winter maples',0,-1,1.013,[90,103],[.44,.94])]),
}
# Authored-grading approximation from original scene sky samples, not one-size-fits-all.
PALETTES={
 'five':[(0,'#614a62'),(.27,'#c38b82'),(.46,'#e7ac88'),(1,'#655b66')],
 'spy':[(0,'#213d47'),(.34,'#3c5a62'),(.58,'#517077'),(1,'#293331')],
 'croc':[(0,'#49333e'),(.35,'#71565a'),(.56,'#9b8272'),(1,'#43313a')],
 'who':[(0,'#48606c'),(.34,'#a4bcc0'),(.61,'#b6c8c0'),(1,'#6b8687')],
 'truths':[(0,'#50454f'),(.32,'#7d6870'),(.62,'#ae8877'),(1,'#3d333c')],
 'twenty':[(0,'#263b58'),(.34,'#4e637d'),(.66,'#788793'),(1,'#35424f')],
 'assoc':[(0,'#43686d'),(.34,'#94b4af'),(.55,'#c9d6c1'),(1,'#527079')],
 'choice':[(0,'#89696f'),(.32,'#c9927b'),(.54,'#e6b28a'),(1,'#827871')],
}

def poly_mask(polys):
 mask=Image.new('1',(W,H));d=ImageDraw.Draw(mask)
 for p in polys:d.polygon(p,fill=1)
 return np.array(mask,dtype=bool)

def segment_mask(a,id,layer,polys):
 # Recovering from a downsampled plate means polygons alone include parts of the sky.
 # Restrict to actual semantic pigment: this prevents colour patches from moving with a prop.
 # Use the known palette + region; edge reconstruction stays on logical pixel grid.
 raw=poly_mask(polys); broad=ndimage.binary_dilation(raw,iterations=2)
 r,g,b=a.astype(np.int16).transpose(2,0,1);y,x=np.indices((H,W))
 warm=(r>g+6)&(g>b+6);dark=(r<115)&(g<105)&(b<112)
 if id=='five' and layer==1:
  pred=np.where(y<31,((r<110)&(g<90))|((r>190)&(g>171)&(b>163)),dark|((r>160)&(g>112)&(g>b+17)))
 elif id=='five' and layer==2:
  pred=warm|((r<100)&(g<88)&(b<100))
 elif id=='spy' and layer==1:
  pred=((g>b+2)&(r<130))|((g>b+4)&(r>145))|((r<83)&(g<84)&(b<79))
 elif id=='spy' and layer==2:
  pred=((r>169)&(g>140)&(b<178))|((r<83)&(g<85)&(b<85))
 elif id=='croc' and layer==1:
  pred=((r>g+7)&(r>b+8))|((r<96)&(g<85)&(b<86))
 elif id=='croc' and layer==2:
  pred=((r>g+12)&(r>b+7))|((r>g+7)&(r<118)&(b<100))
 elif id=='who' and layer==1:
  bulbs=((np.abs(x-33)<6)|(np.abs(x-80)<6)|(np.abs(x-130)<6))&(y>48)
  pred=((r<112)&(g<117)&(b<109))|(bulbs & (r>180)&(g>143)&(g>b+11))
 elif id=='who' and layer==2:
  pred=((r>g+8)&(r>b+10))|((g>r+7)&(r<139))|((r<120)&(g<110)&(b<110))
 elif id=='truths' and layer==0:
  return ndimage.binary_dilation(raw,iterations=2)
 elif id=='truths' and layer==1:
  pred=warm|((r>g+7)&(r>b+4)&(r<130))
 elif id=='truths' and layer==2:
  pred=((r>177)&(g>134))|((g>r+2)&(g>b-3))|((b>g+6)&(r>125))|((r<140)&(g<110))
 elif id=='twenty' and layer==1:
  return ndimage.binary_dilation(raw,iterations=2)
 elif id=='choice' and layer==1:
  pred=((r>g+10)&(g>b+9))|((r<119)&(g<104)&(b<100))|((r>205)&(g>185)&(g>b+5))
 elif id=='choice' and layer==2:
  pred=(((r>g+15)&(g>b+10))|((r<125)&(g<110)&(b<105))|((r>206)&(g>194)&(b>169)))
 else:
  return ndimage.binary_dilation(raw,iterations=1)
 m=broad&pred
 # Fill one-pixel contour gaps without picking large strips of unrelated scenery. The retained
 # PNG was downsampled from a crisp pixel render; one pixel tolerance preserves edge coverage.
 m=ndimage.binary_closing(m,iterations=1) | m
 return ndimage.binary_dilation(m,iterations=1)&broad

def fill_bg(a, masks, id):
 # Masks form painter-order partitions. Recreate only covered backdrop; visible art unchanged.
 covered=np.logical_or.reduce(masks)
 # nearest unoccluded colour is robust at hard boundaries; blend row-interpolated reconstruction
 # in interior to avoid smeared silhouettes. Use only pixels outside *all* object groups.
 # No old object is left in the background layer, even beneath moving silhouettes.
 distance,inds=ndimage.distance_transform_edt(covered,return_indices=True)
 near=a[inds[0],inds[1]].astype(float)
 filled=a.astype(float).copy()
 for y in range(H):
  row=covered[y]; points=np.flatnonzero(~row)
  if len(points)<2:continue
  # Separate interpolation by colour channels, across actual retained RGB colours.
  for c in range(3):filled[y,row,c]=np.interp(np.flatnonzero(row),points,a[y,points,c])
 # Blend nearest near boundary with interpolated interior. Soft harmonic understudy behind objects.
 t=np.clip(distance/8.,0,1)[...,None]
 fill=near*(1-t)+filled*t
 # scene-specific restoration: canopy/curtains can uncover sky, windows, stage.
 # For empty sky zones use a real scene RGB sample per y (sky gradient, no stripe),
 # never overwrite uncovered original art. Column ranges chosen clear of any props.
 sky_zones={
  'five':[(0,64,112,124)],'spy':[],
  'croc':[(0,70,82,102)],'who':[(0,46,57,70)],
  'truths':[],'twenty':[(0,57,41,66)],'assoc':[(0,37,81,94)],
  'choice':[(0,63,51,67)]}
 for y1,y2,x1,x2 in sky_zones[id]:
  for y in range(y1,y2):
   ok=~covered[y,x1:x2]; samples=a[y,x1:x2][ok]
   if len(samples):
    g=np.median(samples,axis=0);m=covered[y]& (distance[y]>2)
    fill[y,m]=fill[y,m]*.18+g*.82
 if id=='five':
  for y in range(0,69):
   m=covered[y]&(np.arange(W)<110); sample=np.median(a[y,91:112],axis=0); fill[y,m]=sample
  for y in range(69,92):
   m=covered[y] & masks[1][y]& (np.arange(W)>40); fill[y,m]=np.median(a[y,92:113],axis=0)
 if id=='who':
  yy,xx=np.indices((H,W)); moon=((xx-112)**2+(yy-39)**2<11**2)&covered
  fill[moon]=a[33,112]
 # Interior of radio cabinet and shelf repeat horizontal seams; reconstruct as nearby intact strips.
 # The full artwork is visible only after all layers land. Keep gaps under small travel believable.
 if id=='truths':
  # Left chair stood in front of bookcase/window wall; repeat matching nearby wall at same y.
  for y in range(70,108):
   m=covered[y]& (np.arange(W)<51)&(distance[y]>2)
   xpos=np.clip(np.arange(W)+51,0,179)
   fill[y,m]=a[y,xpos[m]]
 # Desk and tabletop are featureless under papers: sample the same local warm surface,
 # preserve its exact diagonal edge by drawing only inside the covered paper silhouette.
 if id=='spy':
  for y in range(114,132):
   m=covered[y] & masks[2][y]
   if np.any(m):fill[y,m]=np.median(a[y,150:167],axis=0)
 if id=='truths':
  for y in range(112,140):
   m=covered[y] & masks[2][y]
   if np.any(m):fill[y,m]=np.median(a[y,140:156],axis=0)
 if id=='twenty':
  for y in range(111,129):
   m=covered[y] & (np.arange(W)>20)
   if np.any(m):
    # restore same wall/floor row; generous surface seams remain native and coherent.
    v=np.median(a[y,145:168],axis=0); fill[y,m]=v
  for y in range(130,142):
   m=covered[y] & (np.arange(W)>20);fill[y,m]=np.median(a[y,145:168],axis=0)
 # Preserve original non-covered pixels bit exact and suppress matte edge halo via boundary sampling.
 base=a.copy();base[covered]=np.rint(fill[covered]).clip(0,255).astype('uint8')
 return base

meta={}; composite_checks={}
for id,(hub,layers) in MOTION.items():
 a=arts[id];masks=[segment_mask(a,id,j,p) for j,p in enumerate(SHAPES[id])]
 # Any visible pixel shared by artistic groups belongs to uppermost plane (true occlusion).
 for j in range(len(masks)-2,-1,-1):masks[j]&=~np.logical_or.reduce(masks[j+1:])
 base=fill_bg(a,masks,id)
 svg_png(base,OUT/'routes'/f'{id}-base.svg');Image.fromarray(base).save(ROOT/'proof'/f'{id}-base.png')
 planes=[Image.fromarray(base).convert('RGBA')]
 m=[dict(name='base',dx=0,dy=0,scale=1,pivot=[90,90],range=[0,.94],subject='stable background')]
 for name,mask,settings in zip(['far','mid','near'],masks,layers):
  subject,dx,dy,scale,pivot,ran=settings
  rgba=np.zeros((H,W,4),dtype=np.uint8);rgba[mask,:3]=a[mask];rgba[mask,3]=255
  svg_png(rgba,OUT/'routes'/f'{id}-{name}.svg');im=Image.fromarray(rgba);planes.append(im)
  m.append(dict(name=name,dx=dx,dy=dy,scale=scale,pivot=pivot,range=ran,subject=subject))
  im.save(ROOT/'proof'/f'{id}-{name}.png')
 comp=planes[0].copy()
 for im in planes[1:]:comp.alpha_composite(im)
 count=np.count_nonzero(np.any(np.array(comp.convert('RGB'))!=a,axis=-1));assert count==0,(id,count)
 composite_checks[id]={'different_pixels':int(count),'pixels':W*H,'plane_areas':[int(np.count_nonzero(mask)) for mask in masks]}
 # Native reference mid-travel test (nearest sampling, individual transforms around pivot, no camera).
 # Check at full planar opacity and fractional travel; visual proof is not final app timing.
 frames=[]
 for progress in (0,.4,.7,1):
  c=planes[0].copy()
  for im,l in zip(planes[1:],m[1:]):
   factor=1-progress;scale=1+(l['scale']-1)*factor;px,py=l['pivot'];dx=l['dx']*factor;dy=l['dy']*factor
   transform=(1/scale,0,px-(px+dx)/scale,0,1/scale,py-(py+dy)/scale)
   c.alpha_composite(im.transform((W,H),Image.Transform.AFFINE,transform,Image.Resampling.NEAREST))
  frames.append(c.convert('RGB'))
 assert np.array_equal(np.array(frames[-1]),a)
 # Top 176px panoramic proof of source visibility: compare whole recovered image with all
 # object planes translated; only actual semantic layers move, never canvas.
 proof=Image.new('RGB',(W*4,N));
 for i,f in enumerate(frames):proof.paste(f.crop((0,0,W,N)),(i*W,0))
 proof.resize((W*4*2,N*2),Image.Resampling.NEAREST).save(ROOT/'proof'/f'{id}-poses.png')
 meta[id]={'hubRange':hub,'palette':PALETTES[id],'layers':m}

anchors={
'five':[[148,65,'light']], 'spy':[[126,84,'light'],[83,94,'light']], 'croc':[[58,26,'light'],[124,24,'light'],[86,131,'light']],
'who':[[33,58,'light'],[80,64,'light'],[130,58,'light']], 'truths':[[141,60,'light']],
 'twenty':[[70,42,'star'],[117,48,'star']], 'assoc':[[91,132,'water'],[61,153,'water']], 'choice':[[126,43,'light']],
 'journey':[[45,107,'light'],[130,119,'light']]}
zones={
'five':[[0,0,180,145,22]], 'spy':[[8,48,44,51,6],[59,0,40,80,8],[107,0,64,75,9]],'croc':[],
'who':[[0,0,180,130,22]],'truths':[[111,0,21,43,5],[136,0,20,42,5],[110,46,18,22,3],[151,46,6,15,2]],
 'twenty':[[24,0,44,110,7],[68,0,109,54,10],[145,55,32,55,5]], 'assoc':[[0,0,180,128,24]], 'choice':[[0,0,180,130,22]],'journey':[[0,0,180,166,26]]}
anchors.pop('journey',None); zones.pop('journey',None)  # route artwork retained in checkpoint, not runtime
for f,v in [('route-layers.json',meta),('scene-anchors.json',anchors),('scene-snow-zones.json',zones)]:
 ((OUT/'routes'/f) if f=='route-layers.json' else (OUT/f)).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
(ROOT/'proof'/'layer-composite.json').write_text(json.dumps(composite_checks,indent=2)+'\n')
for obsolete in (OUT/'route-layers.json', OUT/'journey.svg'):
 if obsolete.exists():obsolete.unlink()
print(json.dumps(composite_checks,indent=2))
