#!/usr/bin/env python3
"""Seasonal derivatives of existing native 180x380 SVG art. No external input."""
from pathlib import Path
import gzip, re, hashlib, subprocess, shutil, tempfile
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/hub-winter'
OUT.mkdir(parents=True,exist_ok=True)
MASTERS=ROOT/'art-src/hub-masters'
MASTER_HASHES={
 '01-dom':'3768330354f7125d9de327ac623b0a3f0327600d4015d14c0f9c4a65cad9156c',
 '02-kafe':'09cdd54484f5ca280d5d35ec2bf36dc5ee75002ca79037ae1ffbd9afd8d170d1',
 '03-koster':'182b2418e1648411960b87bc1c6723e0728ed05b8119a07b971bf32a0bf68946',
 '04-veranda':'25629bdb8fd0830dc8847f9205c557e250a61e2c0559c158e5f0d768692aab84'
}

def R(x,y,w,h,c):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
def P(points,c):return f'<polygon points="{points}" fill="{c}"/>'
def line(x,y,a,b,c,n=1):
    steps=max(abs(int(a-x)),abs(int(b-y)),1)
    return ''.join(R(round(x+(a-x)*i/steps),round(y+(b-y)*i/steps),n,n,c) for i in range(steps+1))
def recolor(s,colors):
    return re.sub(r'#[0-9a-f]{6}',lambda m:colors.get(m[0],m[0]),s)
def remove(s,colors):
    return re.sub(r'<(?:rect|polygon)[^>]*\bfill="(#[0-9a-f]{6})"[^>]*/>',lambda m:'' if m[1] in colors else m[0],s)
def insert(s,needle,value):
    assert s.count(needle)==1,(needle,s.count(needle))
    return s.replace(needle,value+needle,1)
def final(s,value):return insert(s,'</g><defs><linearGradient id="topfade"',value)
def cap(x,b,h):
    root=b-max(2,round(h*.13))
    width=max(2,round(h*.23))
    result=''
    for n in range(4):
        t=b-h+round(h*.19*n);bottom=root-round((3-n)*h*.15)
        half=max(1,round(width*(.43+.19*n)))
        if bottom<=t:continue
        y=bottom-max(2,round(h*.075))
        g=max(1,int((y-t+1)*half/(bottom-t)))
        result+=P(f'{x-2},{t+3} {x+1},{t+3} {x+g},{y} {x+2},{y-1} {x},{y+1} {x-2},{y} {x-g},{y+1}','#c6d4d9')
    return result

def cabin(s):
    s=remove(s,{'#c7a69d','#947c8c'})
    s=recolor(s,{'#27445a':'#2f4964','#ae8985':'#b4a1ad','#5b6774':'#68798e','#304b54':'#364e61','#718587':'#a7c1d0'})
    peak=P('14,94 28,83 34,86 48,73 60,86 68,80 84,91 101,76 101,83 85,96 78,92 69,85 62,90 51,79 47,79 37,90 29,87 20,94','#cbd7dc')
    # Add mountain cap immediately after the original mountain, not in front of trees.
    mountain=P('14,108 14,94 28,83 34,86 48,73 60,86 68,80 84,91 101,76 101,108','#68798e')
    assert mountain in s
    s=s.replace(mountain,mountain+peak,1)
    ice=R(18,107,13,1,'#d7e0e0')+R(43,109,15,1,'#c7d7de')+R(63,107,9,1,'#d7e0e0')+R(83,109,12,1,'#d7e0e0')
    frost=P('14,57 26,57 24,58 21,59 18,65 16,68 14,69','#d2dbe1')+P('91,57 101,57 101,69 99,66 96,63 95,60','#cbd6dd')
    frost+=P('14,106 22,103 28,106 34,106 37,108 47,108 49,106 54,106 61,108 75,107 84,104 90,106 101,102 101,111 14,111','#dde5e4')
    return insert(s,'</g>'+R(44,55,3,58,'#6d5149'),ice+frost)

def cafe(s):
    s=remove(s,{'#85798c'})
    s=recolor(s,{'#18243b':'#24354e','#bc869c':'#b8a2b8','#514f65':'#c8cad8','#232c3c':'#8991a5','#686075':'#989bac','#656276':'#9da6b6','#837180':'#afb0c1','#a28685':'#b3b0be','#787083':'#bcc1d0','#d0a083':'#c8b7b3','#bb9283':'#b7aeb7','#9c8382':'#adaab8','#958385':'#bab5bf','#aa8d83':'#c9b9b5','#716673':'#adb1c2'})
    caps=P('99,77 99,76 106,75 111,75 114,74 120,75 145,75 150,76 159,75 164,74 172,74 176,76 175,79 166,79 157,77 143,78 131,78 121,77 110,78 100,78','#e6e1e3')
    caps+=P('99,98 103,96 112,97 120,96 130,97 140,96 153,96 163,97 174,97 172,100 161,100 152,99 142,100 132,99 120,99 111,100 101,99 98,100','#eee8e2')
    caps+=P('10,131 12,129 16,129 19,130 22,129 27,130 26,132 10,132','#d9dce1')+R(11,136,14,1,'#dadfe2')
    caps+=R(88,93,13,1,'#dddbe0')+R(89,92,8,1,'#e1e2e4')
    caps+=P('0,144 7,144 13,145 22,144 32,145 41,144 47,146 57,146 62,145 72,144 83,145 95,144 100,144 110,145 120,144 129,145 138,144 151,145 160,144 174,144 180,145 180,149 167,148 151,149 138,148 120,149 101,148 84,149 72,147 59,149 48,147 34,149 24,148 15,150 0,149','#dde1e7')
    # A muted cleared footpath; the surrounding snow bank remains clear.
    caps+= P('155,148 174,148 144,172 114,180 102,208 74,208 95,181 129,174','#adb1bd')
    for x,y,w in [(148,150,4),(150,157,4),(136,165,5),(132,171,4),(115,179,5),(114,185,4)]:
        caps+=R(x,y,w,1,'#9295a6')
    return final(s,caps)

def camp(s):
    s=remove(s,{'#e6a365'})
    s=recolor(s,{'#537c76':'#7b8fa6','#c3ac91':'#cfbda9','#737f88':'#71829a','#526c75':'#577388','#3b5d65':'#465f71','#91a7a0':'#b7c8d2','#496c70':'#8fa6bd','#9bada3':'#c7d4da','#b7b49b':'#c8ced2','#75928d':'#adbecb','#2e504d':'#bcc9cf','#395449':'#d0d6df','#506855':'#c2c9d2','#62755d':'#dce0e2','#354d44':'#bac6cf'})
    mountain=P('0,115 0,109 0,94 16,84 30,90 51,72 78,98 100,79 111,86 126,74 149,91 160,86 180,96 180,115','#71829a')
    assert mountain in s
    s=s.replace(mountain,mountain+P('0,94 16,84 30,90 51,72 78,98 100,79 111,86 126,74 149,91 160,86 180,96 180,100 159,91 150,97 126,79 113,91 101,85 78,104 50,78 31,97 16,90 0,101','#d2dbe1'),1)
    coats=cap(149,139,34)+cap(17,148,66)+cap(164,142,54)
    s=insert(s,P('15,151 81,151 90,157 21,157','#2b453f'),coats)
    snow=P('37,128 39,123 44,122 52,123 60,122 64,123 68,127 62,126 59,127 55,125 49,126 44,125 40,128','#eee7df')
    snow+=P('133,147 135,145 140,145 145,146 150,145 155,145 155,148 133,148','#e3e1df')
    snow+=P('84,160 88,156 93,154 98,153 99,154 94,157 92,160 99,163 94,164 87,162','#c3c3c7')
    snow+=P('120,153 125,155 127,159 122,163 116,165 111,165 114,163 121,160 122,157','#e1d8cc')
    return final(s,snow)

def veranda(s):
    s=remove(s,{'#ac694d','#c57c4d','#d99556','#dfaa65','#b76a4a','#cf9459','#c08250','#ebba72','#c7a69d','#947c8c'})
    s=recolor(s,{'#533f50':'#54556e','#f2ca8b':'#e9c7aa','#ffdea2':'#ffe6b4','#a89180':'#a0a5b4','#827e73':'#8c98ab','#c6af87':'#c3cbd3','#a48f78':'#a9b8cb','#d0bc93':'#d8dbe0','#b2a183':'#b2bfd0'})
    twigs=''
    for x,sign in [(29,1),(148,-1)]:
        for branch in [[(0,115),(-10,100),(-19,96),(-23,90)],[(-10,100),(-12,91),(-11,84)],[(-19,96),(-21,93),(-24,93)],[(-12,92),(-16,88),(-18,86)],[(0,111),(5,94),(13,84),(18,82)],[(4,100),(10,96),(19,96),(24,91)],[(12,85),(14,79),(12,75)],[(0,106),(-2,89),(1,78),(-3,72)],[(-2,91),(-6,85),(-7,80)],[(1,79),(5,75),(8,75)],[(13,96),(17,90),(20,88)]]:
            for i,((a,ya),(b,yb)) in enumerate(zip(branch,branch[1:])):
                twigs+=line(x+a*sign,ya,x+b*sign,yb,'#796878' if i==0 else '#6a6374',2 if i==0 else 1)
                if abs(a-b)>2:twigs+=line(x+a*sign,ya-1,x+b*sign,yb-1,'#e8e2e2')
        twigs+=R(x-2,113,2,12,'#b2a6a6')+R(x-1,125,1,8,'#b9afad')
    s=insert(s,R(0,43,180,5,'#4d3940'),twigs)
    rail=P('0,125 2,123 9,123 13,124 27,124 31,123 39,123 44,124 68,124 77,123 84,124 97,124 101,123 115,123 119,124 133,124 139,123 151,124 167,123 180,123 180,126 168,126 158,125 141,126 127,126 119,125 104,126 86,126 78,125 62,126 48,126 40,125 24,126 10,125 0,126','#ede6de')
    s=insert(s,R(0,143,180,3,'#8a654d'),rail)
    edge=P('0,146 5,146 7,147 13,147 15,148 24,148 26,149 39,149 42,150 21,150 18,149 10,150 0,151','#d0cbcf')+P('151,148 156,147 166,147 169,146 180,146 180,152 171,151 164,151 161,150 154,150','#d4d0d2')
    return insert(s,R(7,48,5,103,'#6e4a42'),edge)

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        for id,reference,transform in [('cabin','01-dom',cabin),('cafe','02-kafe',cafe),('campfire','03-koster',camp),('veranda','04-veranda',veranda)]:
            master=MASTERS/f'hub-{reference}-v2.svgz'
            raw=gzip.decompress(master.read_bytes())
            assert hashlib.sha256(raw).hexdigest()==MASTER_HASHES[reference]
            source=raw.decode()
            svg=Path(tmp)/f'{id}.svg'; png=Path(tmp)/f'{id}.png'
            svg.write_text(transform(source))
            subprocess.run(['inkscape',str(svg),'--export-width=360','--export-height=760','-o',str(png)],capture_output=True,check=True)
            pic=Image.open(png).convert('RGB');pic.save(OUT/f'{id}.webp','WEBP',lossless=True,method=6,exact=True)
            assert pic.tobytes()==Image.open(OUT/f'{id}.webp').convert('RGB').tobytes()
        classic=ROOT/'assets/hub/hub-05-derevnya-v2.webp'
        shutil.copyfile(classic,OUT/'winterVillage.webp')
    for f in sorted(OUT.glob('*.webp')):
        print(f.name,Image.open(f).size,hashlib.sha256(f.read_bytes()).hexdigest())
