import test from 'node:test';
import assert from 'node:assert/strict';
import { heartChartPaths } from '../src/heart-chart';
const identity = (n: number) => n;
test('line splits colour exactly at visual threshold', () => {
  const paths = heartChartPaths([{time:0,bpm:100},{time:60,bpm:160}],130,identity,identity);
  assert.equal(paths.normal,'M0.00,100.00L30.00,130.00');
  assert.equal(paths.highlighted,'M30.00,130.00L60.00,160.00');
});
test('line never bridges missing periods or duplicate timestamps', () => {
  const paths = heartChartPaths([{time:0,bpm:100},{time:180000,bpm:160},{time:180000,bpm:170}],130,identity,identity);
  assert.deepEqual(paths,{normal:'',highlighted:''});
});
test('falling heart rate returns to the normal colour', () => {
  const paths = heartChartPaths([{time:0,bpm:160},{time:60,bpm:100}],130,identity,identity);
  assert.equal(paths.highlighted,'M0.00,160.00L30.00,130.00');
  assert.equal(paths.normal,'M30.00,130.00L60.00,100.00');
});
