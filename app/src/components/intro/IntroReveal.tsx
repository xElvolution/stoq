import { StoqGlyph, StoqWordmark } from "@/components/brand/Stoq";

/**
 * Opening reveal: the Stoq mark holds on the deep brand surface, then a circle
 * blooms from the left edge and grows across the screen to uncover the page.
 * The motion runs from the inline boot script below, so it starts on first paint
 * instead of waiting for hydration. Plays once per browser session, can be
 * replayed with ?intro=1, and is skipped when the visitor prefers reduced motion.
 */
export const INTRO_BOOT = `(function(){var d=document.documentElement;try{var f=/[?&]intro=1(?:&|$)/.test(location.search);var s=sessionStorage.getItem("stoq_intro_seen")==="1";var r=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!((f||!s)&&!r))return;d.classList.add("stoq-intro");}catch(e){return;}
var HOLD=560,REVEAL=820,FADE=260,done=false,armed=false,t0=0;
function finish(){if(done)return;done=true;d.classList.remove("stoq-intro");}
function expo(){var a=[],N=48;for(var i=0;i<=N;i++){var t=i/N;a.push((t>=1?1:1-Math.pow(2,-10*t)).toFixed(4));}return "linear("+a.join(",")+")";}
function settled(){var els=document.querySelectorAll('[style*="opacity:0;transform:translateY"]');for(var i=0;i<els.length;i++){var r=els[i].getBoundingClientRect();if(r.width>0&&r.bottom>0&&r.top<window.innerHeight)return false;}return true;}
function bloom(c,l){if(armed||done)return;armed=true;var w=window.innerWidth,h=window.innerHeight,cx=-0.015*w,cy=0.2*h;var maxR=Math.sqrt(Math.pow(Math.max(cx,w-cx),2)+Math.pow(Math.max(cy,h-cy),2))*1.04;
if(l&&l.animate){l.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translate3d(26px,-34px,0) scale(0.82)"}],{duration:FADE,easing:"cubic-bezier(0.33,1,0.68,1)",fill:"forwards"});}
if(!c.animate){finish();return;}
var frames=[],N=40;for(var i=0;i<=N;i++){var rr=maxR*i/N,fe=Math.max(1.5,rr*0.012);var m=i===0?"none":"radial-gradient(circle at "+cx+"px "+cy+"px, transparent "+Math.max(0,rr-fe)+"px, #000 "+(rr+fe)+"px)";frames.push({webkitMaskImage:m,maskImage:m});}
var an=c.animate(frames,{duration:REVEAL,easing:expo(),fill:"forwards"});an.onfinish=finish;an.oncancel=finish;}
function run(){var c=document.querySelector(".stoq-intro-curtain"),l=document.querySelector(".stoq-intro-logo");if(!c){if(document.readyState==="loading"){requestAnimationFrame(run);}else{finish();}return;}
try{sessionStorage.setItem("stoq_intro_seen","1");}catch(e){}
t0=performance.now();
function check(){if(done||armed)return;var t=performance.now()-t0;if(t>=HOLD&&(settled()||t>=3200)){bloom(c,l);return;}setTimeout(check,40);}
setTimeout(check,HOLD);setTimeout(function(){if(!armed)bloom(c,l);},3300);setTimeout(finish,3200+REVEAL+1500);}
run();})();`;

export default function IntroReveal() {
  return (
    <div className="stoq-intro-overlay" aria-hidden="true" suppressHydrationWarning>
      <div className="stoq-intro-curtain" />
      <div className="stoq-intro-logo">
        <StoqGlyph size={64} />
        <StoqWordmark height={40} />
      </div>
    </div>
  );
}
