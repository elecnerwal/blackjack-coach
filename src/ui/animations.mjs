export const SPEEDS=Object.freeze({
 Slow:Object.freeze({card:420,stagger:110,chip:520}),
 Normal:Object.freeze({card:260,stagger:60,chip:320}),
 Fast:Object.freeze({card:120,stagger:25,chip:160})
});
export function animationTiming(speed,reducedMotion=false){
 if(!SPEEDS[speed])throw Error('Unknown animation speed');
 return reducedMotion?{card:0,stagger:0,chip:0}:SPEEDS[speed];
}
export function wait(ms){return ms?new Promise(resolve=>setTimeout(resolve,ms)):Promise.resolve();}
