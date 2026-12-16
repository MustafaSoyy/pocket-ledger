import test from 'node:test';import assert from 'node:assert/strict';import * as M from './model.js';
const t=(o={})=>({id:'1',date:'2026-12-15',type:'expense',amount:1234,category:'food',note:'Kahve',...o});const initial=M.upsert(M.empty(),t());
test('exact decimal cents',()=>assert.deepEqual([M.parseMoney('0,01'),M.parseMoney('12.34'),M.parseMoney('100')],[1,1234,10000]));
test('invalid monetary input',()=>['0','-1','2.345','1e3','1000000001'].forEach(x=>assert.throws(()=>M.parseMoney(x))));
test('calendar validation',()=>assert.deepEqual(['2024-02-29','2026-02-29','2026-13-01'].map(M.validDate),[true,false,false]));
test('monthly accounting',()=>{const s=M.upsert(M.upsert(initial,t({id:'2',type:'income',category:'salary',amount:5000})),t({id:'3',date:'2026-11-01'}));const a=M.summarize(s,'2026-12');assert.deepEqual([a.income,a.expense,a.balance,a.count],[5000,1234,3766,2]);});
test('budget overrun',()=>{const a=M.summarize(M.setBudget(initial,'2026-12',1000),'2026-12');assert.deepEqual([a.remaining,a.ratio],[-234,1.234]);});
test('remove budget',()=>assert.deepEqual(M.setBudget(M.setBudget(initial,'2026-12',10),'2026-12',0).budgets,{}));
test('edit preserves count',()=>assert.equal(M.upsert(initial,t({amount:500})).transactions.length,1));
test('delete transaction',()=>assert.deepEqual(M.remove(initial,'1').transactions,[]));
test('category validation',()=>assert.throws(()=>M.upsert(initial,t({category:'salary'}))));
test('Turkish search',()=>assert.equal(M.filter(initial,'2026-12','expense','KAHVE').length,1));
test('month isolation',()=>assert.equal(M.filter(initial,'2026-11').length,0));
test('backup roundtrip',()=>assert.deepEqual(M.normalize(JSON.parse(JSON.stringify(initial))),initial));
test('duplicate backup IDs',()=>assert.throws(()=>M.normalize({...initial,transactions:[t(),t()]})));
test('invalid backup amount',()=>assert.throws(()=>M.normalize({...initial,transactions:[t({amount:1.5})]})));
test('malformed budget',()=>assert.throws(()=>M.normalize({...initial,budgets:{'2026-13':1}})));
test('CSV formula protection',()=>assert.ok(M.csv(M.upsert(initial,t({note:'=2+2'})),'2026-12').includes("'=2+2")));
test('CSV quote escaping',()=>assert.ok(M.csv(M.upsert(initial,t({note:'a"b'})),'2026-12').includes('a""b')));
test('empty summary',()=>assert.equal(M.summarize(M.empty(),'2026-12').balance,0));

test('reject ambiguous backup fields', () => {
  for (const entry of [t({id:'  '}),t({type:['expense']})])
    assert.throws(() => M.normalize({...initial,transactions:[entry]}))
})
