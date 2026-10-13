import test from 'node:test';
import assert from 'node:assert/strict';
import {animationTiming} from '../src/ui/animations.mjs';
test('animation speeds are ordered and reduced motion removes delays',()=>{
 for(const property of ['card','stagger','chip'])assert.ok(animationTiming('Slow')[property]>animationTiming('Normal')[property]&&animationTiming('Normal')[property]>animationTiming('Fast')[property]);
 for(const speed of ['Slow','Normal','Fast'])assert.deepEqual(animationTiming(speed,true),{card:0,stagger:0,chip:0});
 assert.throws(()=>animationTiming('Invalid'));
});
