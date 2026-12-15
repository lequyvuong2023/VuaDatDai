/** Audio is constructed only after a user action, never during SSR. */
export class SkyAudio {
 private context:AudioContext|null=null;
 play(kind:'slash'|'cast'|'coin'|'level'|'forge'){
  try{this.context??=new AudioContext();const c=this.context;void c.resume();const notes=kind==='forge'?[180,180,120]:kind==='level'?[523,659,784,1046]:kind==='coin'?[880,1320]:kind==='cast'?[260,520]:[140,70];notes.forEach((freq,i)=>{const o=c.createOscillator(),g=c.createGain();o.type=kind==='slash'?'sawtooth':'sine';const t=c.currentTime+i*(kind==='forge'?0.4:0.075);o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*0.8,t+0.12);g.gain.setValueAtTime(0.035,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.18);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+0.2);});}catch{/* Audio is optional. */}
 }
 dispose(){void this.context?.close();this.context=null;}
}
