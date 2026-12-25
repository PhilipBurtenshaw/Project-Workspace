import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK=os.path.join(ROOT,'tools','work');os.makedirs(WORK,exist_ok=True)
CC0=os.environ.get('CC0_ASSETS',os.path.join(WORK,'cc0'))  # downloaded Poly Haven and ambientCG scans
import sys,json,time,os,threading,http.server,functools
from playwright.sync_api import sync_playwright
spec=json.loads(sys.argv[1]);W,H=spec.get('size',[390,844]);out=spec.get('out',WORK+'/r')
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
L=WORK+'/three.min.js';three=open(L,'rb').read() if os.path.exists(L) else None  # a local copy, for working offline
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=5000'])
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=spec.get('dpr',1));errs=[]
    pg.on('console',lambda m:errs.append(m.text[:1500]) if m.type in('error','warning') else None);pg.on('pageerror',lambda e:errs.append('PAGE '+e.message+' '+str(e.stack)[:700]))
    if three:pg.route('**/three.min.js',lambda r:r.fulfill(body=three,content_type='text/javascript'));pg.route('**/fonts.g*/**',lambda r:r.abort())
    if not spec.get('live'):pg.add_init_script('window.WF_TEST=1')
    t=time.time();pg.goto('http://127.0.0.1:%d/index.html'%srv.server_port)
    try:pg.wait_for_function("window.fair||/could not/.test(document.getElementById('go').textContent)",timeout=spec.get('wait',200)*1000)
    except Exception as e:print('WAIT',e)
    print('load',round(time.time()-t,1));ok=pg.evaluate('!!window.fair')
    for e in errs[:8]:print('ERR',e)
    if ok:
        if spec.get('rooms'):
            for k in spec['rooms']:
                d=pg.evaluate('async k=>{const r=await fair.roomDump(k);const i=r.info;window.__r=JSON.stringify(r);return i}',k);print(k,d);open(WORK+'/room_%s.json'%k,'w').write(pg.evaluate('window.__r'))
        if spec.get('dump'):
            d=pg.evaluate("JSON.stringify(fair.dump())");open(spec['dump'],'w').write(d);print('dump',len(d))
        for name,js,ui in spec.get('shots',[]):
            t=time.time();pg.evaluate("async()=>{"+js+"}")
            if not ui:pg.add_style_tag(content='#ui,#intro{visibility:hidden}')
            else:pg.add_style_tag(content='#ui{visibility:visible!important}#intro.off{display:none}')
            pg.wait_for_timeout(120);pg.screenshot(path='%s_%s.jpg'%(out,name),type='jpeg',quality=88);print(name,round(time.time()-t,1))
        if spec.get('get'):open(WORK+'/get.json','w').write(pg.evaluate(spec['get']))
        print(pg.evaluate('fair.info'),pg.title())
    for e in errs[:8]:print('ERR',e)
    b.close()
