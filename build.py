"""Package an authenticated local Auron release as a public, device-only PWA.
No user home folders, credentials, data stores or private API routes are copied."""
from pathlib import Path
import argparse,base64,hashlib,json,re,subprocess
R=Path(__file__).resolve().parent
def sha(data):return hashlib.sha256(data).hexdigest()
def compact(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def voice_assets(folder="voice"):
    # Optional, content-addressed voice pack. Never block the app shell or
    # replace the working text app when the phone is low on storage.
    pack=json.loads((R/(folder+'-pack.json')).read_text())
    steward=json.loads((R/'steward-pack.json').read_text()) if folder=='butler' else None
    expression=json.loads((R/'expression-pack.json').read_text()) if steward else None
    human=json.loads((R/'human-pack.json').read_text()) if steward else None
    paths=set()
    for f in pack+(steward['files']+expression['files']+[human] if steward else []):
        for digest,length in f["parts"]:
            path=R/'dist'/folder/(digest[:24]+'.bin')
            assert length<10*1024*1024 and path.stat().st_size==length and sha(path.read_bytes())==digest
            paths.add('/'+folder+'/'+path.name)
    if folder=='voice':
        worker=b'\n'.join((R/path).read_bytes() for path in ('speech-runtime.js','speech-worker.js'))
    else:
        sizes=('const stewardBytes='+str(steward['modelBytes'])+';').encode()
        vocab=('const stageSymbols='+compact(expression['vocab'])+';').encode()
        worker=b'\n'.join([(R/'butler-runtime.js').read_bytes(),sizes,vocab,
            b'const britishSymbols='+(R/'butler-symbols.json').read_bytes()+b';',
            (R/'expression-worker.js').read_bytes(),(R/'human-worker.js').read_bytes(),
            (R/'butler-worker.js').read_bytes()])
    digest=sha(worker)
    name=digest[:24]+'.js'
    dest=R/'dist'/folder/name
    dest.write_bytes(worker)
    subprocess.run(['node','--check',str(dest)],check=True)
    for old in dest.parent.glob('*.js'):
        if old!=dest:old.unlink()
    paths.add('/'+folder+'/'+name)
    result=dict(boot=[digest,len(worker)],files=pack)
    if steward:
        result=dict(boot=result['boot'],files=steward['files'],classic=result,
                    expressive=dict(boot=result['boot'],files=expression['files']),
                    human=dict(boot=result['boot'],files=expression['files']+[human]))
    return result,paths
def shortcut_script(script):
    """Package only stateless calculations and language rules for Shortcuts."""
    def region(start,end):
        i=script.index(start)
        return script[i:script.index(end,i)]
    core=region('  const currencies={EUR:', '  const strength=10;')
    maths=region('const Quantities=(()=>{','\n})();')+'\n})();'
    maths=maths.replace('typeof module!=="undefined"?require("./core.js"):Core','Core')
    concepts=region('  const glossary=[','  // Retrieval across approved replies.')
    launch=region('  function launch(idea,buyer,budget,code,minutes=60){','  function venture(s,q,code){')
    intent=(R/'orb-tasks.js').read_text().split('  function run(task,',1)[0]+'  return {intent};\n}'
    spoken=(R/'spoken-request.js').read_text()
    spoken=spoken[spoken.index('const SpokenRequest='):spoken.index('  function saleChange(')]+'  return {clean,task,risky,stop};\n})();'
    spoken+='\n'+(R/'foundation329.js').read_text()+'\n'
    parts=['const Core=(()=>{\n'+core+'  return {currencies,amount,cents,quick};\n})();',maths,
           concepts,'const C=Core;\n'+launch,intent,spoken]
    template=(R/'hands-free.js').read_text()
    assert template.count('/* LOCAL_RULES */')==1
    result=template.replace('/* LOCAL_RULES */','\n'.join(parts))
    # No app storage, network functions, modules or dynamic code in the helper.
    assert not re.search(r'\b(fetch|Request|WebView|require|importModule|FileManager|localStorage|eval|Function|Keychain|Safari|XMLHttpRequest)\b|https?://',result)
    return result
def orb_upgrade(script,pack,helper,butler):
    """Keep these adapters explicit so a changed upstream UI fails the build."""
    def replace(before,after):
        nonlocal script
        if script.count(before)!=1:
            raise ValueError('Check orb integration at '+before[:68])
        script=script.replace(before,after,1)
    # Do not let a probabilistic story guess become a financial answer.
    replace('    const close=!proof&&next&&first.score-next.score<1.6;',
            '    if(!proof&&Foundation329.financial(s))return null;\n    const close=!proof&&next&&first.score-next.score<1.6;')
    # A numerical resemblance alone is not evidence of a packing task.
    replace('if(r.uncertain||!Object.hasOwn(questions,k))return null;',
            'if(r.uncertain||!Object.hasOwn(questions,k)||k==="bundle"&&!Foundation329.supported(q))return null;')
    # Strip the historical directories at the verified source boundary.
    # Keep every tool handler and its existing data and approval checks.
    for start,end,name in [('function guide(){','const actions={war:', 'guide'),
                           ('function domain(){','function powerCommand(q){','domain')]:
        begin=script.index(start)
        replace(script[begin:script.index(end,begin)],'function '+name+'(){Orbit.find();}\n')
    begin=script.index('  button(view,"Auron 3.16 · Cognitive Reconstruction"',script.index('function home24(){'))
    replace(script[begin:script.index('  const tiles=grid(view,"powers set24");',begin)],'')
    replace('reviewJob?.abort();rest(false);workspace.hidden=false;home.classList.add("focused");',
            'reviewJob?.abort();rest(false);Orbit.mount();')
    replace('e.target===input||e.key===" "', 'e.target===input||e.target.closest?.("input,textarea,select,button:not(#orb),[contenteditable]")||e.key===" "')
    replace('add(x,"h2","Auron 3.16");','add(x,"h2","Auron "+document.querySelector(\'meta[name="auron-version"]\').content);')
    replace('Offline speech uses your own sound patterns and a rule-based voice.','Manage offline listening and playback under Voice.')
    script=script.replace('"Command guide"','"Find a skill"').replace('"All abilities"','"Find a skill"')
    script=script.replace('"Back to 3.16"','"Back to reasoning"').replace('"Open 3.16"','"Open reasoning"')
    replace('function train(command,samples,bank=[],modern=true){','function train(command,samples,bank=[],modern=true,labels=Echo.labels){')
    replace('localStorage.removeItem(voiceKey);','Orbit.clearVoice();localStorage.removeItem(voiceKey);')
    replace('function rest(on){','function rest(on){\n  Orbit.reset(on);')
    replace('function expand(){\n  rest(false);dueCheck();Orb.play(true);window.scrollTo(0,0);drawBranches("");',
            'function expand(listen=true){\n  rest(false);dueCheck();Orb.play(true);window.scrollTo(0,0);Orbit.open(listen);')
    replace('if(document.body.classList.contains("idle"))expand();','if(document.body.classList.contains("idle"))expand(false);')
    replace('input.oninput=()=>drawBranches(detectSubject(input.value));','')
    replace('$("#mic").append(icon("mic"));$("#mic").onclick=()=>voice(true);','')
    replace('$("#command").onsubmit=e=>{e.preventDefault();submitOrb($("#query").value);};','')
    replace(script[script.index('function submitOrb(q){'):script.index('function connectBranches(){')],'')
    replace(script[script.index('function speak(text,btn){'):script.index('function readButton(parent,text,label=')],'''
function speak(text,btn,question=""){
  if(speech){stopAudio();return;}
  const aura=$("#aura");
  const node=replyVoice.speak(text,voicePace(),voiceStyle(),value=>{
    if(!aura)return;
    if(value===null)aura.style.removeProperty("--pulse");
    else aura.style.setProperty("--pulse",String(value));
  },message=>{
    const status=$("#reply-progress");
    if(status){status.hidden=!message;status.textContent=message;}
  },question);
  speech=node;const label=btn.textContent;btn.textContent="Stop speech";
  document.body.classList.add("speaking");
  node.onended=()=>{
    if(speech===node)speech=null;
    if(!speech)document.body.classList.remove("speaking");
    btn.textContent=label;
  };
}
''')
    replace('Inflection, pitch and pauses change locally. Long text is clipped. This is a simple synthetic voice.',
            'Pace varies by style. Voice settings lets you choose a British voice or an installed device voice.')
    replace('Synthetic English with question inflection and punctuation pauses. Speed is saved only here.',
            'English playback runs on this device. Speed is saved only here.')
    app='const offlineSpeechPack='+compact(pack)+';\n'
    app+='const offlineButlerPack='+compact(butler)+';\n'
    app+='const shortcutBytes='+compact(base64.b64encode(helper.encode()).decode())+';\n'
    app+='const actionBytes='+compact(base64.b64encode(action_script()).decode())+';\n'
    app+=(R/'ultimate324.js').read_text()+'\n'
    app+=(R/'strategy325.js').read_text()+'\n'
    app+=(R/'independent326.js').read_text()+'\n'
    app+=(R/'cognition327.js').read_text()+'\n'
    app+=(R/'discovery331.js').read_text()+'\n'
    app+=(R/'estimate326.js').read_text()+'\n'+(R/'unified328.js').read_text()+'\n'
    app+=(R/'iphone-actions.js').read_text()+'\n'
    app+=(R/'app-skills.js').read_text()+'\n'
    app+='\n'.join((R/path).read_text() for path in ('demonstrations323.js','example-engine323.js','example-dialogue323.js','example-ui323.js'))+'\n'
    app+='\n'.join((R/path).read_text() for path in ('transfer322.js','transfer-device.js','transfer-ui.js'))+'\n'
    app+=(R/'skill-lab.js').read_text()+'\n'+(R/'dialogue.js').read_text()+'\n'
    app+='\n'.join((R/path).read_text() for path in ('cognition317.js','evolution-device.js','venture317.js','venture-device.js'))+'\n'
    app+='\n'.join((R/path).read_text() for path in ('induction318.js','exceptions318.js','practice318.js','reason318.js','autodidact318.js','learn-ui318.js'))+'\n'
    app+='\n'.join((R/path).read_text() for path in ('orb-tasks.js','orb-voice.js','spoken-request.js','foundation329.js','speech-engine.js','speech-input.js','speech-output.js','wake.js','orb-assistant.js','orb-sources.js','orb-web.js','orb-study.js','research320.js','study-graph.js','study-cycle.js','study-device.js','operation-lab.js','method-lab.js','method-answers.js','method-device.js','public-study.js','orb-ui.js'))
    app+='\nconst replyVoice=makeReplyVoice(window,offlineButlerPack,audioDevice,toast);\n'
    replace('initData();initDomain();Orb.init();setupSync();',app+'\ninitData();initDomain();Orbit.init();Orb.init();setupSync();')
    return script
def action_script():
    script=(R/'iphone-actions.js').read_text()+'\n'+(R/'app-skills.js').read_text()+'\n'
    adapter=(R/'scriptable-actions.js').read_text()
    assert adapter.count('/* APP_SKILLS */')==1
    script+=adapter.replace('/* APP_SKILLS */',(R/'scriptable-skills.js').read_text())
    assert not re.search(r'\b(fetch|Request|WebView|require|importModule|FileManager|localStorage|eval|Function|Safari|XMLHttpRequest)\b|https?://',script)
    return script.encode()

def package(project,version,expected):
    assert re.fullmatch(r'\d+\.\d+(?:\.\d+)?',version)
    src=project/"Jarvis-Genesis.html"
    raw=src.read_bytes()
    if sha(raw)!=expected:raise ValueError("Check the signed-off standalone release digest first")
    source=raw.decode()
    head,rest=source.split('<script>',1)
    script,end=rest.rsplit('</script>',1)
    sri=lambda data:'sha256-'+base64.b64encode(hashlib.sha256(data).digest()).decode()
    assert sri(script.encode()) in head and 'Auron '+version in script
    # The existing workflow pins the original standalone engine separately.
    engine_version=version
    version='3.31'
    head=head.replace('<title>Auron · Cognitive Reconstruction</title>','<title>Auron · Ultimate</title>')
    head=head.replace('Command guide','Find a skill').replace('All abilities','Find a skill')
    files={}
    def asset(name,body,defer=True):
        data=body.encode()
        path="/core/"+name+"-"+sha(data)[:20]+".js"
        files[path]=data
        return '<script '+('defer ' if defer else '')+'src="'+path+'" integrity="'+sri(data)+'"></script>'
    tags=[asset("launch",(R/"launch.js").read_text(),False)]
    # The five learned weight tables are top-level constants. Preserve all bytes
    # and reuse unchanged packs during future upgrades.
    for name in ['decoder','decoder20','encoder21','context22','context23']:
        pack=(project/'training'/(name+'.js')).read_text().strip()
        assert pack.startswith("const ") and script.count(pack)==1
        script=script.replace(pack,'',1)
        tags.append(asset(name,pack))
    local=(project/'src'/'sync-ui.js').read_text().replace("\n    \n","\n\n")
    assert script.count(local)==1
    # The hosted distribution has no sync backend. It uses its own install
    # controls and retains the original device-local storage and backups.
    device=local[:local.index('function mark(')]+'''
function schedule(){}
function changedOnDisk(){return raw!==localStorage.getItem(key);}
''' + (R/'phone.js').read_text()
    script=script.replace(local,device,1)
    script=script.replace('"Install & sync",devices','"Installation & updates",devices')
    script=script.replace('Only approved research and paired sync send information off this device.','Auron searches public topics automatically. Manage searches and saved results in Web memory.')
    script=script.replace(' Paired devices will sync the deletion.','')
    script=script.replace('["Install and sync","Set up the app on another device."]','["Install","Check offline access and updates."]')
    assert '/sync/' not in script
    pack,voice_paths=voice_assets()
    butler,butler_paths=voice_assets('butler')
    voice_paths.update(butler_paths)
    if (R/'human-lines.json').exists():
        samples=json.loads((R/'human-lines.json').read_text())
        data=(R/'human-lines.bin').read_bytes()
        assert sha(data)==samples['sha'] and len(data)<4_100_000  # 27 short offline replies, 24 kHz mono PCM
        samples['path']='/human-'+samples['sha'][:24]+'.bin'
        files[samples['path']]=data
        butler['human']['samples']=samples
    files['/VOICE-NOTICES.txt']=(R/'VOICE-NOTICES.txt').read_bytes()
    files['/BUTLER-NOTICES.txt']=(R/'BUTLER-NOTICES.txt').read_bytes()
    helper=shortcut_script(script)
    files['/Auron.js']=helper.encode()
    files['/Auron-Actions.js']=action_script()
    lab=((R/'operation-lab.js').read_text()+'\n'+(R/'method-lab.js').read_text()+'\nself.onmessage=({data})=>self.postMessage(MethodLab.round(data.previous,data.seed));\n').encode()
    lab_path='/core/methods-'+sha(lab)[:20]+'.js'
    files[lab_path]=lab
    app=orb_upgrade(script,pack,helper,butler)
    tags.append(asset("auron",app))
    manifest=json.loads((project/'pwa/app.webmanifest').read_text())
    manifest.update(name="Auron",short_name="Auron",id="/",display="standalone",start_url="/",scope="/")
    files["/app.webmanifest"]=compact(manifest).encode()
    for size in (180,192,512):
        f=f"genesis-{size}.png"
        files["/"+f]=(project/'pwa'/f).read_bytes()
    head=head.replace("script-src '"+sri(source.split('<script>',1)[1].rsplit('</script>',1)[0].encode())+"'", "script-src 'self'")
    assert "script-src 'self'" in head
    head=head.replace("script-src 'self';","script-src 'self' 'wasm-unsafe-eval';")
    head=head.replace("connect-src 'self' ","connect-src 'self' https://www.wikidata.org/w/api.php https://nl.wikipedia.org/w/api.php https://openlibrary.org/search.json https://api.stackexchange.com/2.3/search/advanced https://api.crossref.org/works/ https://api.mwmbl.org/search/ https://archive.org/advancedsearch.php https://hn.algolia.com/api/v1/search https://www.ebi.ac.uk/europepmc/webservices/rest/search ")
    head=head.replace("<!--host-->",f'''<meta name="auron-method-worker" content="{lab_path}">
  <meta name="genesis-server" content="phone">
  <meta name="genesis-release" content="@@RELEASE@@">
  <meta name="auron-version" content="{version}">
  <meta name="robots" content="noindex,nofollow,noarchive">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="description" content="Auron {version} · A personal assistant that runs on your device.">
  <link rel="manifest" href="/app.webmanifest">
  <link rel="icon" type="image/png" href="/genesis-192.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/genesis-180.png">''')
    head=head.replace('</style>',(R/'launch.css').read_text()+(R/'orb.css').read_text()+'</style>',1)
    head=head.replace('title="Install & sync"','title="Installation & updates"')
    page=head+(R/'launch.html').read_text()+'\n'.join(tags)+end
    hashes={path:sha(data) for path,data in files.items()}
    template=(R/'worker.js').read_text()
    release=sha((template+page+compact(hashes)).encode())[:24]
    files['/index.html']=page.replace('@@RELEASE@@',release).encode()
    files['/release.json']=compact(dict(release=release,version=version)).encode()
    files['/sw.js']=('const RELEASE='+compact(release)+', FILES='+compact({'/':None,**hashes})+';\n'+template).encode()
    files['/robots.txt']=b'User-agent: *\nDisallow: /\n'
    assert all(len(data)<10*1024*1024 for data in files.values())
    out=R/'dist'
    for name,data in files.items():
        dest=out/name[1:];dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(data)
        if name=='/Auron-Actions.js':subprocess.run(['node','--input-type=module','--check'],input=data,check=True)
        elif name.endswith('.js'):subprocess.run(['node','--check',str(dest)],check=True)
    for old in (out/'core').glob('*.js'):
        if '/core/'+old.name not in files:old.unlink()
    for old in out.glob('human-*.bin'):
        if '/'+old.name not in files:old.unlink()
    assert {"/"+p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file()}==set(files)|voice_paths
    (R/'release-source.json').write_text(json.dumps(dict(version=version,engine=engine_version,standalone_sha256=expected,release=release),indent=2)+'\n')
    print(version,release,len(files),'assets',sum(map(len,files.values())),'bytes')
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument('--project',type=Path,default=R/'engine')
    p.add_argument('--version',required=True);p.add_argument('--sha256',required=True)
    args=p.parse_args()
    package(args.project,args.version,args.sha256)
