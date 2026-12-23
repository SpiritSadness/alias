// Test helper. This function is also serialized by Playwright into the page.
export async function observeUpdate({expected,version,budget=15_000},registry=globalThis.navigator.serviceWorker){
  const reg=await registry.getRegistration();if(!reg?.active)throw Error('Missing active registration');
  const original=reg.active,seen=new Set();let hit,failTimer,poll,ch;
  const terminal=new Promise(resolve=>{hit=resolve});
  const state=w=>w?.state??'none';
  const diagnostics=()=>JSON.stringify({expected,version,active:state(reg.active),installing:state(reg.installing),waiting:state(reg.waiting),observed:[...seen].map(state)});
  const sample=()=>{
    for(const w of [reg.installing,reg.waiting])if(w&&w!==original&&!seen.has(w)){
      seen.add(w);w.addEventListener('statechange',sample);
    }
    for(const w of seen)if(w.state==='installed'||w.state==='redundant')hit({w,actual:w.state});
  };
  const observe=async()=>{
    reg.addEventListener('updatefound',sample);sample();
    poll=setInterval(sample,40); // Poll real state if a notification was missed.
    const [{w,actual}]=await Promise.all([terminal,Promise.resolve().then(()=>reg.update()).then(sample)]);
    if(actual!==expected||reg.active!==original)throw Error('Unexpected update transition: '+diagnostics());
    if(actual==='installed'){
      if(w!==reg.waiting)throw Error('Installed worker is not the waiting candidate: '+diagnostics());
      ch=new MessageChannel();
      const ack=new Promise(resolve=>{ch.port1.onmessage=e=>resolve(e.data)});
      w.postMessage({type:'OFFLINE_STATUS'},[ch.port2]);
      const status=await ack;
      if(status?.ready!==true||status.version!==version)throw Error('Wrong or incomplete candidate: '+JSON.stringify(status));
    }
    return actual;
  };
  try {return await Promise.race([observe(),new Promise((_,reject)=>{
    failTimer=setTimeout(()=>reject(Error('Update observation timed out: '+diagnostics())),budget);
  })]);}finally{
    clearInterval(poll);clearTimeout(failTimer);reg.removeEventListener('updatefound',sample);
    for(const w of seen)w.removeEventListener('statechange',sample);ch?.port1.close();
  }
}
