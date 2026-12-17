import type { MotionThreeCameraConfig, MotionThreeFramingPreset, MotionThreeTurntableConfig } from './motionTypes';

export interface MotionThreeCameraPose {
  position: [number, number, number]; target: [number, number, number]; fov: number;
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0));
const axisIndex = (axis: 'x' | 'y' | 'z') => axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
const finiteOr = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) ? value : fallback;
const safeVector = (value: [number, number, number], fallback: [number, number, number]): [number, number, number] =>
  value.map((coordinate, index) => clamp(finiteOr(coordinate, fallback[index]), -10_000, 10_000)) as [number, number, number];
function ease(t: number, mode: NonNullable<MotionThreeTurntableConfig['easing']>): number {
  const p=clamp(t,0,1);
  if(mode==='ease-in') return p*p;
  if(mode==='ease-out') return 1-(1-p)*(1-p);
  if(mode==='ease-in-out') return p<0.5 ? 2*p*p : 1-Math.pow(-2*p+2,2)/2;
  return p;
}
/** Deterministic turntable transform evaluated only from project timeline time. */
export function evaluateMotionThreeTurntable(config: MotionThreeTurntableConfig | undefined, timeMs: number, legacySpinSpeed=0.7): [number,number,number] {
  const t=Math.max(0,Number.isFinite(timeMs)?timeMs:0);
  const c=config ?? {axis:'y' as const,speed:legacySpinSpeed,easing:'linear' as const};
  const startOffset=Math.max(0,finiteOr(c.startOffsetMs,0));
  const elapsed=Math.max(0,t-startOffset);
  const pauseAt=c.pauseAtMs !== undefined && Number.isFinite(c.pauseAtMs) ? Math.max(0,c.pauseAtMs) : undefined;
  const pauseDuration=Math.max(0,finiteOr(c.pauseDurationMs,0));
  const active= c.paused ? 0 : pauseAt!==undefined && elapsed>pauseAt
    ? pauseAt+Math.max(0,elapsed-pauseAt-Math.min(pauseDuration,elapsed-pauseAt)) : elapsed;
  const speed=clamp(finiteOr(c.speed,legacySpinSpeed),-20,20);
  const duration=c.durationMs !== undefined && Number.isFinite(c.durationMs) && c.durationMs > 0
    ? Math.max(1,c.durationMs) : Number.POSITIVE_INFINITY;
  let angleSeconds=active/1000;
  if(Number.isFinite(duration)){
    const durationSeconds=duration/1000;
    if(active<=duration) angleSeconds=durationSeconds*ease(active/duration,c.easing??'linear');
    else angleSeconds=c.holdAtEnd ? durationSeconds : durationSeconds+(active-duration)/1000;
  }
  const angle=angleSeconds*speed;
  const result:[number,number,number]=[0,0,0]; result[axisIndex(c.axis)]=angle; return result;
}
function framingScale(p: MotionThreeFramingPreset|undefined, aspect:number):number {
  switch(p??'auto'){case 'portrait':return aspect<1?1.18:1.04;case 'landscape':return aspect>=1?0.96:1.22;case 'close-up':return 0.78;case 'wide':return 1.35;default:return 1;}
}
/** Camera pose is also evaluated from project time, keeping preview and exports aligned. */
export function resolveMotionThreeCameraPose(config:MotionThreeCameraConfig|undefined,timeMs:number,aspect:number,basePosition:[number,number,number],baseTarget:[number,number,number],baseFov:number):MotionThreeCameraPose {
  const timelineTime=Math.max(0,Number.isFinite(timeMs)?timeMs:0);
  const a=Number.isFinite(aspect)&&aspect>0?aspect:1;
  const safeTarget=safeVector(baseTarget,[0,0,0]);
  const safePosition=safeVector(basePosition,[0,0,10]);
  const target:[number,number,number]=[safeTarget[0],safeTarget[1]+clamp(finiteOr(config?.targetYOffset,0),-20,20),safeTarget[2]];
  const delta:[number,number,number]=[safePosition[0]-safeTarget[0],safePosition[1]-safeTarget[1],safePosition[2]-safeTarget[2]];
  const baseRadius=Math.max(0.5,Math.hypot(...delta));
  const radius=clamp(config?.radius??baseRadius,0.5,100)*framingScale(config?.framingPreset,a);
  let position:[number,number,number];
  if(config?.orbitEnabled){
    const angle=timelineTime/1000*clamp(config.orbitSpeed??0.35,-20,20);
    position=[target[0]+Math.sin(angle)*radius,target[1]+clamp(config.elevation??delta[1],-50,50),target[2]+Math.cos(angle)*radius];
  } else {
    const scale=radius/baseRadius;
    position=[target[0]+delta[0]*scale,target[1]+delta[1]*scale,target[2]+delta[2]*scale];
  }
  const fov=clamp(finiteOr(baseFov,42)+(config?.framingPreset==='close-up'?-3:config?.framingPreset==='wide'?5:config?.framingPreset==='portrait'&&a<1?5:0),20,75);
  return {position,target,fov};
}
