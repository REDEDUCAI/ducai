import json,hashlib,io,os,sys,time,urllib.request,urllib.error
from PIL import Image,ImageOps,ImageCms
Image.MAX_IMAGE_PIXELS=None
urls=json.load(open('.github/imagens/urls.json'));out='public/livres';os.makedirs(out,exist_ok=True)
man={};bad=[]
for u in urls:
    nome=hashlib.sha1(u.encode()).hexdigest()[:12]+'.webp';dst=f'{out}/{nome}'
    if os.path.exists(dst): man[u]=nome;continue
    w=u.replace('://thumb.wikimedia.org','://upload.wikimedia.org');data=None
    for i in range(8):
        try:
            data=urllib.request.urlopen(urllib.request.Request(w,headers={'User-Agent':'DUCAI-image-copy/1.0 (https://ducai.com.br)'}),timeout=60).read();break
        except urllib.error.HTTPError as e:
            if e.code!=429: bad.append((e.code,w));break
            ra=e.headers.get("retry-after");print("429",ra,w[-50:],flush=True);time.sleep(min(600,max(int(ra or 0),20*(i+1))+2))
        except Exception as e: time.sleep(5)
    if not data: bad.append(('sem',w)) if not bad or bad[-1][1]!=w else None;continue
    im=Image.open(io.BytesIO(data));icc=im.info.get('icc_profile');im=ImageOps.exif_transpose(im)
    im.thumbnail((1280,1280),Image.LANCZOS)
    if icc:
        try: im=ImageCms.profileToProfile(im,ImageCms.ImageCmsProfile(io.BytesIO(icc)),ImageCms.createProfile('sRGB'),outputMode='RGB')
        except Exception: pass
    if im.mode not in('RGB','RGBA'): im=im.convert('RGBA' if 'transparency' in im.info else 'RGB')
    im.save(dst,quality=82,method=4);man[u]=nome;time.sleep(4)
    json.dump(man,open(".github/imagens/man.json","w"));print("ok",len(man),flush=True)
json.dump(man,open('.github/imagens/man.json','w'));print(len(man),'de',len(urls),bad[:8],len(bad))
