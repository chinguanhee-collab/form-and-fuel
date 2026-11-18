import assert from 'node:assert/strict';
import test from 'node:test';
import {emptyState, reducer, decodeState, targetsFor} from '../src/model';
test('optional burn targets persist by date and old records remain compatible',()=>{
 const old={calories:2500,protein:120,carbs:340,fat:70,sleepMinutes:480};
 const state=reducer(emptyState(),{type:'targets',date:'2026-11-14',targets:old});
 const updated=reducer(state,{type:'targets',date:'2026-11-15',targets:{...old,workoutBurnTarget:500,totalBurnTarget:3000}});
 assert.deepEqual(decodeState(JSON.stringify(updated)),updated);
 assert.equal(targetsFor(updated,'2026-11-14')?.workoutBurnTarget,undefined);
 assert.equal(targetsFor(updated,'2026-11-15')?.workoutBurnTarget,500);
 assert.equal(reducer(updated,{type:'targets',date:'2026-11-15',targets:{...old,workoutBurnTarget:-1}}),updated);
});
