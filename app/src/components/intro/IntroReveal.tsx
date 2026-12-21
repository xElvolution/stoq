import { StoqGlyph, StoqWordmark } from "@/components/brand/Stoq";

/**
 * Opening reveal: the Stoq mark holds on the deep brand surface, then a circle
 * blooms from the left edge and grows across the screen to uncover the page.
 * The motion runs from the inline boot script below, so it starts on first paint
 * instead of waiting for hydration. Plays once per browser session, can be
 * replayed with ?intro=1, and is skipped when the visitor prefers reduced motion.
 */
export const INTRO_BOOT = `(function(){var d=document.documentElement;try{var f=/[?&]intro=1(?:&|$)/.test(location.search);var s=sessionStorage.getItem("stoq_intro_seen")==="1";var r=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(!((f||!s)&&!r))return;d.classList.add("stoq-intro");}catch(e){return;}
var HOLD=560,REVEAL=820,FADE=260;
var eo=function(t){return t>=1?1:1-Math.pow(2,-10*t)};var oc=function(t){return 1-Math.pow(1-t,3)};
var done=false;
function finish(){if(done)return;done=true;d.classList.remove("stoq-intro");}
function run(){var c=document.querySelector(".stoq-intro-curtain"),l=document.querySelector(".stoq-intro-logo");if(!c){if(document.readyState==="loading"){requestAnimationFrame(run);}else{finish();}return;}
try{sessionStorage.setItem("stoq_intro_seen","1");}catch(e){}
var start=0,held=0,armed=false;function settled(){var els=document.querySelectorAll('[style*="opacity:0;transform:translateY"]');for(var i=0;i<els.length;i++){var r=els[i].getBoundingClientRect();if(r.width>0&&r.bottom>0&&r.top<window.innerHeight)return false;}return true;}function tick(now){if(done)return;if(!start)start=now;var t=now-start,w=window.innerWidth,h=window.innerHeight;
if(l){var lp=Math.min(1,Math.max(0,(t-HOLD+60)/FADE)),e=oc(lp);l.style.opacity=String(1-e);l.style.transform="translate3d("+(e*26)+"px,"+(-e*34)+"px,0) scale("+(1-e*0.18)+")";}
if(t>=HOLD&&!armed){if(t<3200&&!settled()){held=t-HOLD;if(l){l.style.opacity="1";l.style.transform="none";}requestAnimationFrame(tick);return;}armed=true;}if(armed){var p=Math.min(1,(t-HOLD-held)/REVEAL),cx=-0.015*w,cy=0.2*h;var maxR=Math.sqrt(Math.pow(Math.max(cx,w-cx),2)+Math.pow(Math.max(cy,h-cy),2))*1.04;var rr=eo(p)*maxR;
var m="none";if(rr>0){var fe=Math.max(1.5,rr*0.012);m="radial-gradient(circle at "+cx+"px "+cy+"px, transparent "+Math.max(0,rr-fe)+"px, #000 "+(rr+fe)+"px)";}
c.style.webkitMaskImage=m;c.style.maskImage=m;if(p>=1){finish();return;}}
requestAnimationFrame(tick);}
requestAnimationFrame(tick);setTimeout(finish,3200+REVEAL+1500);}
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
