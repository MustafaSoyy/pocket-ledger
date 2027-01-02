import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forecast} from './model.js';
test('unposted expenses subtract once from cash flow',()=>{
  assert.deepEqual(forecast(10000,8000,[2000,1000]),{recurring:3000,net:7000,gap:1000,progress:87});
  assert.equal(forecast(-100,500,[]).progress,0);
  assert.equal(forecast(1000,500,[]).progress,100);
  assert.throws(()=>forecast(500,0,[-10]));
});
