import type { BuddingGeometry } from '../buddingGeometry';
import type { VolumeLobeTransform } from './geometry';

export type LobeMotion = { near:number; press:number; touchScale?:number; x:number; y:number; pullX:number; pullY:number; anchorX:number; anchorY:number };
export const emptyMotion = ():LobeMotion => ({near:0,press:0,x:0,y:0,pullX:0,pullY:0,anchorX:0,anchorY:0});

/** Exact damped spring integration; a release or re-grab retains velocity. */
export function springStep(value:number,velocity:number,target:number,seconds:number):[number,number] {
 const omega=24,damping=.76,decay=Math.exp(-damping*omega*seconds),frequency=omega*Math.sqrt(1-damping*damping);
 const x=value-target,b=(velocity+damping*omega*x)/frequency,c=Math.cos(frequency*seconds),s=Math.sin(frequency*seconds);
 const displacement=decay*(x*c+b*s);
 return [target+displacement,decay*((-x*frequency*s+b*frequency*c)-damping*omega*(x*c+b*s))];
}

export const boundedPull=(distance:number,limit:number)=>limit*Math.tanh(distance*.32/limit);

export function lobeTransform(m:LobeMotion,intensity:number,rect:BuddingGeometry['mother']):Required<VolumeLobeTransform> {
 const gain=Math.max(0,Math.min(3.125,intensity))/2.5;
 return {
  offsetX:0,
  offsetY:0,
  scaleX:1+(m.touchScale??0)+(m.near*.05-m.press*.02)*gain,
  scaleY:1+(m.touchScale??0)+(m.near*.05-m.press*.045)*gain,
  pull:{
   x:rect.x+rect.width*(m.anchorX+1)/2,y:rect.y+rect.height*(m.anchorY+1)/2,
   dx:m.x*3*gain+m.pullX*.9-m.anchorX*m.press*1.2*gain,
   dy:m.y*3*gain+m.pullY*.9-m.anchorY*m.press*1.2*gain,
   radiusX:Math.max(1,rect.width*.48),radiusY:Math.max(1,rect.height*.48), anchored:true,
  },
 };
}

// Fractional contour expansion. Each segment has linear time and cubic Bézier
// ordinates [from, from, to, to], with a faster initial take-up on touch-down.
const segment=(from:number,to:number,t:number,attack=false)=>
 from+(to-from)*(attack?1-(1-t)**3:t*t*(3-2*t));

/** One per face. The glass clock samples wall time, never a frame counter. */
export class TouchPulse {
 private down=-Infinity;
 private up=Infinity;
 private initial=0;
 private peak=0;
 private cancelled=false;
 start(now:number) {
  this.initial=this.value(now);
  this.down=now;
  this.up=Infinity;
 }
 release(now:number,cancelled=false) {
  if(this.up!==Infinity || this.down===-Infinity)return;
  // A quick tap may finish the attack while the native action starts immediately.
  this.up=cancelled?now:Math.max(now,this.down+76);
  this.peak=this.held(this.up-this.down);
  this.cancelled=cancelled;
 }
 private held(ms:number) {
  if(ms<76)return segment(this.initial,.082,Math.max(0,ms)/76,true);
  if(ms<176)return segment(.082,.045,(ms-76)/100);
  if(ms<246)return segment(.045,.05,(ms-176)/70);
  return .05;
 }
 value(now:number,reduced=false) {
  if(this.down===-Infinity)return 0;
  if(reduced)return this.up===Infinity ? .025 : 0;
  const t=now-this.up;
  if(t<0)return this.held(now-this.down);
  if(this.cancelled)return t<108?segment(this.peak,0,t/108):0;
  if(t<100)return segment(this.peak,-.011,t/100);
  if(t<180)return segment(-.011,.004,(t-100)/80);
  return t<250?segment(.004,0,(t-180)/70):0;
 }
 moving(now:number) {
  if(this.down===-Infinity)return false;
  return this.up===Infinity?now-this.down<246:now-this.up<(this.cancelled?108:250);
 }
}
