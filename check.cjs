const {test}=require('node:test');
require('./transfer322.test.cjs');
require('./examples323.test.cjs');
require('./ultimate324.test.cjs');
require('./strategy325.test.cjs');
require('./independent326.test.cjs');
require('./cognition327.test.cjs');
require('./unified328.test.cjs');
require('./foundation329.test.cjs');
require('./hearing330.test.cjs');
require('./discovery331.test.cjs');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash,webcrypto}=require('node:crypto');
const vm=require('node:vm');
const asset=p=>readFileSync('dist'+(p==='/'?'/index.html':p));
const release=JSON.parse(asset('/release.json')).release;
const next='1234567890abcdefabcdefab';
const origin='https://test.invalid';
test('the phone loads the standalone app and its five local model packs',()=>{
  const page=asset('/').toString();
  const scripts=[...page.matchAll(/<script (defer )?src="([^"]+)" integrity="sha256-([^"]+)"><\/script>/g)];
  assert.equal(scripts.length,7);
  for(const [index,[,defer,src,hash]] of scripts.entries()){
    assert.equal(!!defer,index!==0);
    assert.ok(src.startsWith('/core/'));
    assert.equal(createHash('sha256').update(asset(src)).digest('base64'),hash);
  }
  assert.ok(page.includes('name="genesis-release" content="'+release+'"'));
  const manifest=JSON.parse(asset('/app.webmanifest'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.id,'/');
  assert.equal(manifest.start_url,'/');
  for (const icon of manifest.icons)assert.equal(asset(icon.src).readUInt32BE(16),parseInt(icon.sizes));
  assert.equal(asset('/genesis-180.png').readUInt32BE(16),180);
  const app=asset(scripts.at(-1)[2]).toString();
  assert.ok(app.includes(readFileSync('phone.js','utf8')));
  assert.ok(!app.includes('/sync/'));
});
test('offline boot, interrupted update, successful update and asset reuse',async()=>{
  const buckets=new Map(),reads=[];
  let online=true,corrupt=false;
  const caches={
    async keys(){return [...buckets.keys()]},
    async delete(k){return buckets.delete(k)},
    async match(req){for(const c of buckets.values()){const hit=await c.match(req.url);if(hit)return hit}},
    async open(k){if(!buckets.has(k)){
      const data=new Map();
      buckets.set(k,{async put(url,response){data.set(url,response)},async match(url){return data.get(url)?.clone()}});
    }return buckets.get(k)}
  };
  function worker(id){
    const hooks={};
    const self={location:{origin},addEventListener:(k,fn)=>hooks[k]=fn,async skipWaiting(){},
      clients:{async claim(){},async matchAll(){return []}}};
    const fetch=async req=>{
      assert.ok(online,'offline fetch attempted');
      assert.equal(req.credentials,'omit');
      const path=new URL(req.url).pathname;
      reads.push(path);
      let body=asset(path);
      if(path==='/')body=body.toString().replace(release,id);
      if(corrupt&&path==='/genesis-512.png')body='incomplete';
      return new Response(body);
    };
    vm.runInNewContext(asset('/sw.js').toString().replace(release,id),{self,caches,fetch,URL,Request,crypto:webcrypto});
    function run(action,extra={}){let result;const save=v=>result=v;hooks[action]({waitUntil:save,respondWith:save,...extra});return result}
    return {install:()=>run('install'),activate:()=>run('activate'),get:p=>run('fetch',{request:new Request(new URL(p,origin))})};
  }
  const old=worker(release);
  await old.install();await old.activate();
  online=false;
  assert.equal(await (await old.get('/')).text(),asset('/').toString());
  for(const p of reads)assert.equal((await (await old.get(p)).arrayBuffer()).byteLength,asset(p).length);
  assert.equal(old.get('/release.json'),undefined);
  assert.equal(old.get('https://other.invalid/'),undefined);
  online=true;reads.length=0;corrupt=true;
  const upgrade=worker(next);
  await assert.rejects(upgrade.install(),/Incomplete release/);
  assert.deepEqual(await caches.keys(),['auron-phone-'+release]);
  assert.ok((await (await old.get('/')).text()).includes(release));
  corrupt=false;await upgrade.install();await upgrade.activate();
  assert.deepEqual(await caches.keys(),['auron-phone-'+next]);
  assert.equal(reads.filter(r=>r.startsWith('/core/')).length,0);
  online=false;
  assert.ok((await (await upgrade.get('/')).text()).includes(next));
});
test('on returning online, a published update waits for the resting orb and a clean draft',async()=>{
  const events={},draft={value:'draft'},workspace={hidden:false};
  const addEventListener=(k,cb)=>events[k]=cb;
  let idle=false,reloads=0,live=release,regUpdates=0,active=release;
  const controller={postMessage:()=>events.message({source:controller,data:{type:'auron-active',release:active}})};
  const sw={controller,addEventListener,async getRegistration(){return {async update(){regUpdates++}}}};
  const document={hidden:false,addEventListener,body:{classList:{contains:()=>idle}},
    getElementById:()=>({remove(){}}),querySelector:q=>({content:q.includes('genesis-release')?release:'3.16'}),
    documentElement:{classList:{add(){}}}};
  class MutationObserver{constructor(f){events.mutation=f}observe(){}}
  const env={document,window:{addEventListener},workspace,$:()=>draft,recorder:null,speech:null,
    navigator:{onLine:true,standalone:true,serviceWorker:sw},MutationObserver,location:{reload:()=>reloads++},
    AbortSignal,URL,setInterval:fn=>events.tick=fn,setTimeout(){},clearTimeout(){},
    fetch:async p=>{assert.equal(p,'/release.json');return {ok:true,json:async()=>({release:live})}}};
  vm.runInNewContext(readFileSync('phone.js','utf8')+'\nsetupSync();',env);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reloads,0);assert.equal(regUpdates,0);
  live=next;await events.online();assert.equal(regUpdates,1);
  active=next;events.controllerchange();
  assert.equal(reloads,0);
  idle=true;workspace.hidden=true;events.mutation();
  assert.equal(reloads,0);
  draft.value='';document.hidden=true;events.mutation();assert.equal(reloads,0);
  document.hidden=false;events.visibilitychange();events.mutation();assert.equal(reloads,1);
});
require("./iphone.test.cjs");
require("./transfer.test.cjs");
require("./evolution317.test.cjs");
require("./learning318.test.cjs");
require("./conversation319.test.cjs");
require("./research320.test.cjs");
