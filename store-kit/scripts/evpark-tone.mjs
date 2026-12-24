// Evpark cue. Two overlapping, softly struck tones, synthesized directly as mono PCM.
import {mkdirSync,writeFileSync} from 'node:fs';
const rate=24000, frames=Math.round(.216*rate);
const wav=Buffer.alloc(44+2*frames);
wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28);
wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write('data',36);
wav.writeUInt32LE(2*frames,40);
function note(t,hz){
  if(t<0)return 0;
  const phase=2*Math.PI*(hz*t+.24*(1-Math.exp(-65*t)));
  const env=Math.sin(Math.PI/2*Math.min(t/.009,1))**2*Math.exp(-24*t);
  return env*(Math.sin(phase)+.21*Math.sin(phase*2.013)+.08*Math.sin(phase*3.05));
}
for(let i=0;i<frames;i++){
  const t=i/rate, fade=Math.min(1,(frames-1-i)/(.028*rate));
  const sample=(note(t,554.37)+.84*note(t-.071,830.61))*fade;
  wav.writeInt16LE(Math.round(sample*11800),44+2*i);
}
const dir=new URL('../android/app/src/main/res/raw/',import.meta.url);
mkdirSync(dir,{recursive:true});
writeFileSync(new URL('evpark.wav',dir),wav);
