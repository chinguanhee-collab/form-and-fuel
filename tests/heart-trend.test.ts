import test from 'node:test';
import assert from 'node:assert/strict';
import { minuteHeartTrend } from '../src/heart-trend';
test('minute averages reduce noise without altering source observations',()=>{
  const samples=[{time:0,bpm:100},{time:2000,bpm:160},{time:60000,bpm:140}];
  assert.deepEqual(minuteHeartTrend(samples),[[{time:1000,bpm:130},{time:60000,bpm:140}]]);
  assert.equal(samples[0].bpm,100);
});
test('missing minutes remain separate runs; single readings survive',()=>{
  assert.deepEqual(minuteHeartTrend([{time:0,bpm:100},{time:180000,bpm:160}]),[[{time:0,bpm:100}],[{time:180000,bpm:160}]]);
  assert.deepEqual(minuteHeartTrend([]),[]);
});

import { heartRangeBars } from '../src/heart-trend';
test('range bars preserve extrema and average and leave empty bins empty',()=>{
 const bars=heartRangeBars([{time:0,bpm:100},{time:1,bpm:160},{time:60000,bpm:120}],2);
 assert.equal(bars.length,2); assert.equal(bars[0].low,100);assert.equal(bars[0].high,160);assert.equal(bars[0].average,130);
 assert.equal(heartRangeBars([{time:0,bpm:100},{time:60000,bpm:160}],36).length,2);
 assert.deepEqual(heartRangeBars([]),[]);
});
