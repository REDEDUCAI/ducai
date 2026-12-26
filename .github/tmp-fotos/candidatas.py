import json,os,re,time,urllib.request
T=json.load(open('.github/tmp-fotos/commons.json'))
W=['Além Beach','Anchieta (373606940','Anchieta (373606948','Anchieta (373624130','Anchieta (373624134','Anchieta - ES - panoramio','Anchieta Beach (373629821','Apaixone','Barcos (109222634','Boca da Baleia beach','Carioca','Castelhanos beach (373615632','Castelhanos - Carnaval de 2008 - pan','Coqueiro Beach','Fim de tarde (5218914551','Fim de tarde em Parati','Fim de tarde na Praia dos Coqueiros','Sudeste - 8','Planeta - 19','VM - 38','Meninos (','Pescaria (','Look at me','Lake (373611059','Aghá, o Monte','Amanhecer (64423659','River (373615574','Chuva deu','Pôr-do-Sol em Anchieta','Ciclofaixa na Avenida']
os.makedirs('.github/tmp-fotos/cand',exist_ok=True)
i=0
for k,v in sorted(T.items()):
    if not any(w in k for w in W) or not v[4]: continue
    i+=1
    for t in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(v[4].replace('/330px-','/330px-'),headers={'User-Agent':'EducationalImageFetcher/1.0 (https://ducai.com.br)'}),timeout=60).read()
            open(f'.github/tmp-fotos/cand/{i:02d}.jpg','wb').write(b); print(i,k,flush=True); break
        except Exception as e: print('err',e); time.sleep(15*(t+1))
    time.sleep(2)
