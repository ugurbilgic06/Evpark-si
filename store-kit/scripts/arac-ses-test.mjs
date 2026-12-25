// Runs the GuidanceVoice.java that ships, against stand-ins for the Android sound classes. Needs a JDK (the app build does too).
// Not covered: a real speech engine, a real phone call, the car's own mixer.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../android/app/src/main/java/si/evpark/app/car/GuidanceVoice.java',import.meta.url));
const stubs={
'android/content/Context':`public class Context { public static final String AUDIO_SERVICE="audio"; public static android.media.AudioManager am;
  public Context getApplicationContext(){return this;} public Object getSystemService(String s){return am;} public String getPackageName(){return "t";} }`,
'android/media/AudioAttributes':`public class AudioAttributes { public static final int USAGE_ASSISTANCE_NAVIGATION_GUIDANCE=12, CONTENT_TYPE_SPEECH=1;
  public static class Builder { public Builder setUsage(int u){return this;} public Builder setContentType(int c){return this;} public AudioAttributes build(){return new AudioAttributes();} } }`,
'android/media/AudioFocusRequest':`public class AudioFocusRequest { public AudioManager.OnAudioFocusChangeListener l;
  public static class Builder { AudioFocusRequest r=new AudioFocusRequest(); public Builder(int g){} public Builder setAudioAttributes(AudioAttributes a){return this;}
    public Builder setOnAudioFocusChangeListener(AudioManager.OnAudioFocusChangeListener l){r.l=l;return this;}
    public Builder setOnAudioFocusChangeListener(AudioManager.OnAudioFocusChangeListener l, android.os.Handler h){r.l=l;return this;} public AudioFocusRequest build(){return r;} } }`,
'android/media/AudioManager':`public class AudioManager { public static final int AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK=3, AUDIOFOCUS_REQUEST_FAILED=0, AUDIOFOCUS_REQUEST_GRANTED=1,
    AUDIOFOCUS_LOSS=-1, AUDIOFOCUS_LOSS_TRANSIENT=-2, AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK=-3;
  public interface OnAudioFocusChangeListener { void onAudioFocusChange(int c); }
  public int answer=1; public boolean held; public AudioFocusRequest last;
  public int requestAudioFocus(AudioFocusRequest r){ last=r; if(answer==1) held=true; return answer; } public int abandonAudioFocusRequest(AudioFocusRequest r){ held=false; return 1; } }`,
'android/os/Looper':`public class Looper { public static Looper getMainLooper(){return new Looper();} }`,
'android/os/Handler':`public class Handler { public static java.util.ArrayDeque<Runnable> q=new java.util.ArrayDeque<>(); public Handler(Looper l){}
  public boolean post(Runnable r){q.add(r);return true;} public boolean postDelayed(Runnable r,long ms){q.add(r);return true;} public static void run(){while(!q.isEmpty())q.poll().run();} }`,
'android/speech/tts/Voice':`public class Voice { public String getName(){return "v";} public java.util.Locale getLocale(){return java.util.Locale.ENGLISH;} public boolean isNetworkConnectionRequired(){return false;} public java.util.Set<String> getFeatures(){return null;} }`,
'android/speech/tts/UtteranceProgressListener':`public abstract class UtteranceProgressListener { public abstract void onStart(String i); public abstract void onDone(String i); public abstract void onError(String i); public void onStop(String i, boolean b){} }`,
'android/speech/tts/TextToSpeech':`public class TextToSpeech { public static final int SUCCESS=0, ERROR=-1, QUEUE_FLUSH=0, QUEUE_ADD=1;
  public interface OnInitListener { void onInit(int s); } public static class Engine { public static final String KEY_FEATURE_NOT_INSTALLED="n"; }
  public static TextToSpeech it; public java.util.ArrayList<String> queue=new java.util.ArrayList<>(); UtteranceProgressListener l;
  public TextToSpeech(android.content.Context c, OnInitListener o){ it=this; o.onInit(SUCCESS); }
  public int setAudioAttributes(android.media.AudioAttributes a){return 0;} public int addEarcon(String e,String p,int r){return 0;} public int setOnUtteranceProgressListener(UtteranceProgressListener x){l=x;return 0;}
  public int setLanguage(java.util.Locale x){return 0;} public Voice getVoice(){return null;} public Voice getDefaultVoice(){return null;} public java.util.Set<Voice> getVoices(){return null;} public int setVoice(Voice v){return 0;}
  public int playEarcon(String e,int mode,android.os.Bundle b,String id){ if(mode==QUEUE_FLUSH) queue.clear(); return 0; }
  public int speak(CharSequence t,int mode,android.os.Bundle b,String id){ if(mode==QUEUE_FLUSH) queue.clear(); queue.add(t.toString()); return 0; }
  public boolean isSpeaking(){return !queue.isEmpty();} public int stop(){ boolean b=!queue.isEmpty(); queue.clear(); if(b&&l!=null) l.onStop("x",true); return 0; } public void shutdown(){}
  public void finish(){ queue.clear(); l.onDone("x"); } }`,
'android/os/Bundle':`public class Bundle {}`,
'si/evpark/app/R':`public class R { public static class raw { public static int evpark=1; } }`,
};
const test=`package si.evpark.app.car;
import android.content.Context; import android.media.AudioManager; import android.os.Handler; import android.speech.tts.TextToSpeech; import java.util.Locale;
public class VoiceTest {
  static int bad; static Boolean said;
  static void ok(String name, boolean b){ System.out.println((b?"geçti ":"kaldı ")+name); if(!b) bad++; }
  static AudioManager am; static GuidanceVoice v;
  static void fresh(){ Handler.q.clear(); am=Context.am=new AudioManager(); v=new GuidanceVoice(new Context()); Handler.run(); said=null; }
  static void say(String t, boolean after){ v.speak(t,Locale.ENGLISH,after,b->said=b); }
  public static void main(String[] a){
    fresh(); say("left",false); ok("odak verilince anons okunur",TextToSpeech.it.queue.toString().equals("[left]")&&said&&am.held);
    TextToSpeech.it.finish(); Handler.run(); ok("anons bitince odak geri verilir",!am.held);
    fresh(); am.answer=0; say("left",false); ok("odak reddedilince anons okunmaz",TextToSpeech.it.queue.isEmpty());
    ok("odak reddi yedek sesi de çağırmaz",Boolean.TRUE.equals(said));
    fresh(); say("left",false); say("camera",true); ok("ikinci anons sıraya girer",TextToSpeech.it.queue.size()==2);
    am.last.l.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT); Handler.run(); ok("arama gelince sıradaki anonslar silinir",TextToSpeech.it.queue.isEmpty()&&!am.held);
    say("right",false); ok("aramadan sonra yeni anons okunur",TextToSpeech.it.queue.toString().equals("[right]")&&am.held);
    fresh(); say("left",false); am.last.l.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK); ok("kısılabilir kayıpta anons sürer",TextToSpeech.it.queue.size()==1);
    fresh(); say("left",false); TextToSpeech.it.finish(); say("right",false); Handler.run(); ok("bitişten hemen sonra gelen anons odağını kaybetmez",am.held);
    System.exit(bad==0?0:1);
  }
}`;
const dir=mkdtempSync(join(tmpdir(),'arac-ses-'));
try{
  const files=[];
  const put=(name,body)=>{ const f=join(dir,name+'.java'); mkdirSync(dirname(f),{recursive:true}); writeFileSync(f,body); files.push(f); };
  for(const [name,body] of Object.entries(stubs)) put(name,'package '+dirname(name).replaceAll('/','.')+';\n'+body);
  put('si/evpark/app/car/VoiceTest',test);
  const own=join(dir,'si/evpark/app/car/GuidanceVoice.java'); copyFileSync(process.argv[2]||source,own); files.push(own);
  execFileSync('javac',['-nowarn','-encoding','UTF-8','-d',join(dir,'out'),...files],{stdio:['ignore','ignore','inherit']});
  execFileSync('java',['-Dstdout.encoding=UTF-8','-cp',join(dir,'out'),'si.evpark.app.car.VoiceTest'],{stdio:'inherit'});
}catch(e){ if(e.code==='ENOENT') console.error('JDK bulunamadı: javac ve java gerekli.'); process.exitCode=1; }
finally{ rmSync(dir,{recursive:true,force:true}); }
