# Rotina temporária: copia reduzidas as fotos livres do Wikimedia Commons e lista candidatas. Removida antes do merge.
import io,json,os,re,time,urllib.request,urllib.parse
from PIL import Image, ImageOps
UA={'User-Agent':'EducationalImageFetcher/1.0 (https://ducai.com.br)'}
def baixa(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
        except Exception as e: print('err',e,u,flush=True); time.sleep(15*(i+1))
for l in open('.github/tmp-fotos/lista.txt').read().split('\n'):
    if not l: continue
    n,c=l.split('|')[:2]
    if os.path.exists(f'public/passeio/fotos/anc-{n}.webp'): continue
    base='https://upload.wikimedia.org/wikipedia/commons/'
    u=base+c[1:] if c[0]=='!' else base+'thumb/'+c+'/960px-'+c.split('/')[-1]
    b=baixa(u)
    if b:
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(b))).convert('RGB'); im.thumbnail((960,960))
        im.save(f'public/passeio/fotos/anc-{n}.webp','WEBP',quality=72,method=6); print('ok',n,flush=True)
    time.sleep(4)
T={}
def grab(**p):
    p.update(format='json',action='query',prop='imageinfo|coordinates',iiprop='url|extmetadata',iiurlwidth=330,iiextmetadatafilter='LicenseShortName|Artist',colimit='max')
    b=baixa('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p))
    for x in json.loads(b or '{}').get('query',{}).get('pages',{}).values():
        ii=x.get('imageinfo',[{}])[0]; m=ii.get('extmetadata',{}); c=x.get('coordinates',[{}])[0]
        T[x['title']]=[re.sub('<[^>]+>','',m.get('Artist',{}).get('value','')).strip()[:40],m.get('LicenseShortName',{}).get('value',''),c.get('lat'),c.get('lon'),ii.get('url','')]
    time.sleep(3)
if not os.path.exists('.github/tmp-fotos/commons.json'):
    for c in ['-20.805|-40.655','-20.82|-40.70','-20.77|-40.63','-20.74|-40.63','-20.85|-40.73','-20.76|-40.73','-20.71|-40.79']:
        grab(generator='geosearch',ggscoord=c,ggsradius=6000,ggsnamespace=6,ggslimit=200)
    for q in ['Anchieta Espírito Santo praia','Castelhanos Anchieta','Iriri Anchieta','Ubu Anchieta','Anchieta museu santuário','Mercado Anchieta Espírito Santo','jongo Anchieta','Inhaúma Anchieta','Parati Anchieta','Ruínas Salinas Anchieta','Guanabara Anchieta praia','Mãe-Bá lagoa','Areia Preta Anchieta','Marvila Anchieta']:
        grab(generator='search',gsrsearch=q,gsrnamespace=6,gsrlimit=50)
    json.dump(T,open('.github/tmp-fotos/commons.json','w'),ensure_ascii=False,indent=0)
    print('candidatas',len(T))
