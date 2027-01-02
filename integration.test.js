import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as M from './model.js';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
class Element {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attributes={};this.hidden=false;this.value='';this.textContent='';this.classList={toggle:(k,v)=>{this[k]=v;}};}
  append(...children){this.children.push(...children);if(this.tagName==='select'&&!this.value&&children[0])this.value=children[0].value;}
  replaceChildren(...children){this.children=children;if(this.tagName==='select')this.value='';}
  addEventListener(type,fn){this['on'+type]=fn;}
  setAttribute(k,v){this.attributes[k]=v;}
  removeAttribute(k){delete this.attributes[k];}
  showModal(){this.open=true;}
  close(){this.open=false;}
  click(){this.onclick?.();}
  remove(){}
}
const ids=Object.fromEntries([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(([,tag,id])=>[id,new Element(tag)]));
const pages=['dashboard','transactions','settings'].map(page=>Object.assign(new Element('button'),{dataset:{page}}));
const closes=['entry','budget'].map(close=>Object.assign(new Element('button'),{dataset:{close}}));
ids.filter.value='all';
const data=new Map();let storageFails=false;
Object.assign(globalThis,{document:{getElementById:id=>ids[id],createElement:t=>new Element(t),querySelectorAll:q=>q==='[data-page]'?pages:closes,documentElement:new Element('html'),body:new Element('body')},window:{scrollTo(){},addEventListener(){}},localStorage:{getItem:k=>data.get(k)??null,setItem(k,v){if(storageFails)throw Error('quota');data.set(k,v);}},confirm:()=>true});
await import('./app.js');
const click=id=>ids[id].onclick();const submit=id=>ids[id].onsubmit({preventDefault(){}});const stored=()=>JSON.parse(data.get('pocket-ledger-v1'));
function add(amount,type='expense',note='Market'){click('add');ids.type.value=type;ids.type.onchange();ids.amount.value=amount;ids.note.value=note;submit('entry-form');}
test('UI: initial dashboard renders',()=>assert.equal(ids.balance.textContent,M.money(0)));
test('UI: add expense and income updates summary and storage',()=>{add('125,50');add('2500','income','Maaş');assert.equal(stored().transactions.length,2);assert.equal(ids.balance.textContent,M.money(237450));assert.equal(ids.entry.open,false);});
test('UI: invalid entry does not persist',()=>{add('1.999');assert.equal(stored().transactions.length,2);assert.ok(ids['entry-error'].textContent);ids.entry.close();});
test('UI: budget and overspending indicator',()=>{click('budget-edit');ids.limit.value='100';submit('budget-form');assert.match(ids['budget-note'].textContent,/Limit aşımı/);assert.equal(ids.progress.value,100);});
test('UI: filter and edit transaction',()=>{click('all');ids.filter.value='expense';ids.filter.onchange();assert.equal(ids.list.children.length,1);ids.list.children[0].click();ids.amount.value='50';submit('entry-form');assert.equal(ids.expense.textContent,M.money(5000));});
test('UI: search empty state and month navigation',()=>{ids.search.value='no-match';ids.search.oninput();assert.equal(ids.list.children[0].textContent,'Henüz işlem yok.');ids.search.value='';click('prev');assert.equal(ids.balance.textContent,M.money(0));click('next');assert.equal(ids.balance.textContent,M.money(245000));});
test('UI: theme selection persists',()=>{ids.theme.value='dark';ids.theme.onchange();assert.equal(stored().theme,'dark');assert.equal(document.documentElement.dataset.theme,'dark');});
test('UI: write failure preserves existing data',()=>{storageFails=true;add('10');assert.equal(stored().transactions.length,2);assert.match(ids.notice.textContent,/Kayıt yapılamadı/);storageFails=false;ids.entry.close();});
test('UI: delete expense and reset records',()=>{ids.filter.value='expense';ids.filter.onchange();ids.list.children[0].click();click('delete');assert.equal(stored().transactions.length,1);click('clear');assert.equal(stored().transactions.length,0);assert.deepEqual(stored().budgets,{});});
test('PWA: manifest icons and all shell assets exist',async()=>{const m=JSON.parse(await readFile(new URL('./manifest.webmanifest',import.meta.url),'utf8'));assert.equal(m.display,'standalone');for(const icon of m.icons){const b=await readFile(new URL(icon.src,import.meta.url));assert.equal(b.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(b.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}});
test('PWA: cache lifecycle, offline navigation and scope in service worker simulation',async()=>{const handlers={},deleted=[],assets=[];const fallback={ok:true,body:'offline shell'};let offline=true,claimed=false;const self={location:{origin:'https://example.test'},registration:{scope:'https://example.test/pocket/'},addEventListener:(n,f)=>handlers[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{claimed=true;}}};const caches={open:async()=>({addAll:async a=>assets.push(...a)}),keys:async()=>['pocket-ledger-old','other'],delete:async k=>deleted.push(k),match:async q=>q==='./index.html'?fallback:undefined};vm.runInNewContext(await readFile(new URL('./sw.js',import.meta.url),'utf8'),{self,caches,URL,fetch:async()=>{if(offline)throw Error('offline');return {ok:true};}});let promise;handlers.install({waitUntil:p=>promise=p});await promise;assert.equal(assets.length,10);for(const a of assets)if(a!=='./')await readFile(new URL(a,import.meta.url));handlers.activate({waitUntil:p=>promise=p});await promise;assert.deepEqual(deleted,['pocket-ledger-old']);assert.ok(claimed);handlers.fetch({request:{url:'https://example.test/pocket/',method:'GET',mode:'navigate'},respondWith:p=>promise=p});assert.equal(await promise,fallback);let intercepted=false;handlers.fetch({request:{url:'https://example.test/elsewhere',method:'GET'},respondWith:()=>{intercepted=true;}});assert.equal(intercepted,false);});
test('UI: valid backup restores records',async()=>{const t={id:'restore',type:'expense',amount:4200,category:'food',date:M.dateKey(),note:'Yedek'};ids.file.files=[{size:1024,text:async()=>JSON.stringify(M.upsert(M.empty(),t))}];await ids.file.onchange();assert.equal(stored().transactions[0].id,'restore');assert.equal(ids.expense.textContent,M.money(4200));});
test('UI: invalid and oversized backup preserve records',async()=>{const prior=stored();for(const f of [{size:4,text:async()=>'{bad'},{size:11*1024*1024,text:async()=>''}]){ids.file.files=[f];await ids.file.onchange();assert.match(ids.notice.textContent,/Yedek yüklenemedi/);assert.deepEqual(stored(),prior);}});
test('UI: JSON and CSV export trigger safe downloads',async()=>{const original=URL.createObjectURL,oldRevoke=URL.revokeObjectURL,oldTimer=globalThis.setTimeout;const blobs=[];try{URL.createObjectURL=b=>{blobs.push(b);return 'blob:mock';};URL.revokeObjectURL=()=>{};globalThis.setTimeout=fn=>{fn();return 0;};click('export-json');click('export-csv');assert.equal(blobs.length,2);assert.deepEqual(JSON.parse(await blobs[0].text()),stored());assert.match(await blobs[1].text(),/Yedek/);}finally{URL.createObjectURL=original;URL.revokeObjectURL=oldRevoke;globalThis.setTimeout=oldTimer;}});
