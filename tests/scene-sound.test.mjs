import test from 'node:test';
import assert from 'node:assert/strict';
test('Every scene hit uses existing gameplay cues and respects mute and mixer',async()=>{
  const osc=[],gains=[];
  const param=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;},cancelScheduledValues(){}});
  const node=()=>({connect(n){this.next=n;return n;},disconnect(){}});
  class AudioContext {
    state='running';currentTime=1;destination=node();
    createGain(){const g={...node(),gain:param()};gains.push(g);return g;}
    createOscillator(){return{...node(),frequency:param(),start(){osc.push({channel:this.next.next,frequency:this.frequency.value});},stop(){}};}
    async resume(){this.state='running';}
  }
  globalThis.document={hidden:false,documentElement:{dataset:{}},querySelector(){return null;},querySelectorAll(){return[];}};
  globalThis.window={AudioContext};
  const prefs=await import('../preferences.js');
  const ids=['cat','snowman','cabin','owl','tree','gifts','clock','window','hearth','sky','water','radio','campfire',...Array.from({length:10},(_,i)=>'player-'+i)];
  try {
    prefs.setAudioVolumes({masterVolume:80,buttonVolume:0,effectsVolume:60});
    for(const id of ids){
      const n=osc.length;
      assert.equal(prefs.playSceneSound(id),true,id);
      assert.ok(osc.length>n,id+' creates notes');
      for(const o of osc.slice(n)) assert.equal(o.channel.gain.value,.36,id+' effects bus');
    }
    const before=osc.length;
    prefs.playSound('tap');
    assert.ok(osc.slice(before).every(o=>o.channel.gain.value===0),'ordinary UI taps stay on button bus');
    for(const setup of [{masterVolume:0,effectsVolume:60},{masterVolume:80,effectsVolume:0}]){
      prefs.setAudioVolumes(setup);
      const n=osc.length;
      for(const id of ids) assert.equal(prefs.playSceneSound(id),false);
      assert.equal(osc.length,n);
    }
    prefs.setAudioVolumes({masterVolume:80,effectsVolume:60});
    prefs.togglePreference('toggle-sound');
    const m=osc.length;
    for(const id of ids) assert.equal(prefs.playSceneSound(id),false);
    assert.equal(osc.length,m);
    prefs.togglePreference('toggle-sound');
    const n=osc.length;assert.equal(prefs.playSceneSound('cat'),true);assert.ok(osc.length>n);
  } finally {delete globalThis.window;delete globalThis.document;}
});
