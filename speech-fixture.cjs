// Local worker and cache for tests and release rendering. No network.
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const read=name=>fs.readFileSync(name,"utf8");
const app=read("dist/core/"+fs.readdirSync("dist/core").find(p=>p.startsWith("auron-")));
const pack=JSON.parse(app.match(/const offlineSpeechPack=(.+);/)[1]);
const butler=JSON.parse(app.match(/const offlineButlerPack=(.+);/)[1]);
function hostFixture(output=false){
  const folder=output?"butler":"voice",manifest=output?butler:pack;
  let store=new Map(),fetches=0,broken=false;
  class LocalWorker{
    constructor(url){
      const ctx={atob,btoa,location:{href:url},postMessage:data=>this.onmessage?.({data:structuredClone(data)}),
        TextDecoder,TextEncoder,WebAssembly,Blob,Response,DecompressionStream,console,Float32Array,
        setTimeout,clearTimeout,performance,crypto:crypto.webcrypto};
      Object.assign(ctx,{URL,importScripts(){assert.fail("Unexpected import");},navigator:{},AbortController,DOMException,URLSearchParams,queueMicrotask});
      ctx.self=ctx;
      this.vm=vm.createContext(ctx,{codeGeneration:{strings:false,wasm:true}});
      vm.runInContext(read("dist/"+folder+"/"+manifest.boot[0].slice(0,24)+".js"),this.vm);
    }
    postMessage(data,transfer){
      const copy=structuredClone(data,{transfer});
      setImmediate(()=>{if(this.vm)this.vm.onmessage({data:copy});});
    }
    terminate(){this.vm=null;}
  }
  const host={Worker:LocalWorker,crypto:crypto.webcrypto,URL,WebAssembly,DecompressionStream,
    navigator:{onLine:true},caches:{open:async()=>({match:async path=>store.get(path)?.clone(),put:async(path,response)=>store.set(path,response)}),delete:async()=>store.clear()},
    fetch:async(path,init)=>{
      assert.equal(init.credentials,"omit");assert.equal(init.redirect,"error");
      assert.ok(host.navigator.onLine);
      assert.match(path,new RegExp("^/"+folder+"/[a-f0-9]{24}\\.(?:bin|js)$"));
      fetches++;return new Response(broken?"bad contents":fs.readFileSync("dist"+path));
    }};
  return {host,store,get fetches(){return fetches},breakDownload:()=>{broken=true}};
}
module.exports={app,pack,butler,hostFixture};
