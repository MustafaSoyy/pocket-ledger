import * as M from './model.js';
const $=id=>document.getElementById(id), KEY='pocket-ledger-v1';let state=M.empty(), month=M.monthKey(), editing=null, installPrompt=null, storageUnreadable=false;
function notice(s){$('notice').textContent=s;$('notice').hidden=false;}
let baseline;
try{const raw=baseline=localStorage.getItem(KEY);if(raw)state=M.normalize(JSON.parse(raw));}catch{storageUnreadable=true;notice('Kayıtlar okunamadı. Mevcut verileri korumak için kaydetmeden önce yedek alın veya tarayıcı verilerini kontrol edin.');}
function save(next,replaceUnreadable=false){if(storageUnreadable&&!replaceUnreadable){notice('Kayıtlar okunamadığı için üzerine yazılmadı. Ayarlardan geçerli bir yedek geri yükleyin veya kayıtları sıfırlayın.');return false;}try{
  if (localStorage.getItem(KEY) !== baseline) {
    notice('Kayıtlar başka bir sekmede değişti. Üzerine yazılmadı. Sayfayı yenileyin.');
    return false;
  }
  const payload = JSON.stringify(next);
  localStorage.setItem(KEY,payload);
  baseline = payload;
  state=next;storageUnreadable=false;render();return true;}catch{notice('Kayıt yapılamadı. Tarayıcı depolama iznini veya boş alanı kontrol edin.');return false;}}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function page(id){for(const name of ['dashboard','transactions','settings'])$(name).hidden=name!==id;for(const b of document.querySelectorAll('[data-page]')){if(b.dataset.page===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}$('add').hidden=id==='settings';window.scrollTo(0,0);}
function list(el,records){el.replaceChildren();if(!records.length){el.append(node('p','Henüz işlem yok.','empty'));return;}for(const t of records){const b=node('button',undefined,'tx');b.type='button';b.append(node('span',t.type==='income'?'↗':'↘','symbol'));const desc=node('span',undefined,'txtext');desc.append(node('b',t.note||M.categories[t.category]),node('small',M.categories[t.category]+' · '+t.date));b.append(desc,node('span',(t.type==='income'?'+':'−')+M.money(t.amount),'txmoney'+(t.type==='income'?' positive':'')));b.addEventListener('click',()=>openEntry(t));el.append(b);}}
function mountTrend(){
  if(!$('sample'))return;
  $('sample').onclick=()=>{sampleMode=!sampleMode;drawTrend();};
}
let sampleMode=globalThis.location?.hash==='#demo';
function drawTrend(){
  if(!$('trend'))return;
  // The sample is isolated from storage, transaction forms and exports.
  const rows=sampleMode
    ? [[220,155],[215,207],[248,181],[224,240],[260,178],[280,190]].map(([inc,out],i)=>({
        month:'2026-0'+(i+1),income:inc*10000,expense:out*10000,count:2
      }))
    : M.historyByMonth(state,month);
  $('sample').textContent=sampleMode?'Kayıtlarıma dön':'Örnek grafik';
  $('sample').setAttribute('aria-pressed',String(sampleMode));
  const scale=Math.max(1,...rows.flatMap(r=>[r.income,r.expense]));
  const list=$('trend-rows');
  list.replaceChildren();
  function select(r,b){
    for(const btn of list.children)btn.setAttribute('aria-pressed',String(btn===b));
    const detail=$('trend-detail');
    detail.replaceChildren(node('b',(sampleMode?'Örnek veri · ':'')+r.month));
    if(!r.count){detail.append(node('span','Bu ay için kayıt yok.'));return;}
    detail.append(node('span','Gelir '+M.money(r.income)+' · Gider '+M.money(r.expense)));
    const prior=rows[rows.indexOf(r)-1];
    if(prior?.count){
      const delta=r.expense-prior.expense;
      detail.append(node('span',delta===0?'Gider geçen ayla aynı.':
        'Önceki aya göre '+M.money(Math.abs(delta))+(delta>0?' daha fazla gider.':' daha az gider.')));
    }
  }
  for(const r of rows){
    const b=node('button',undefined,'trend-row');
    b.type='button';
    const track=node('span',undefined,'trend-track');
    for(const n of [r.income,r.expense]){
      const bar=node('i');
      bar.style.width=(100*n/scale)+'%';
      track.append(bar);
    }
    b.append(node('span',r.month),track,node('strong',r.count?M.money(r.income-r.expense):'—'));
    b.onclick=()=>select(r,b);
    list.append(b);
  }
  select(rows.at(-1),list.lastElementChild);
}
mountTrend();
function render(){drawTrend();const s=M.summarize(state,month);$('month').value=month;$('balance').dataset.cents=s.balance;$('balance').textContent=M.money(s.balance);$('income').textContent=M.money(s.income);$('expense').textContent=M.money(s.expense);$('budget-detail').textContent=s.budget?M.money(s.expense)+' / '+M.money(s.budget):'Henüz bütçe belirlenmedi.';$('progress').value=Math.min(100,s.ratio*100);$('progress').classList.toggle('over',s.ratio>1);$('budget-note').textContent=s.budget?(s.remaining<0?'Limit aşımı: '+M.money(-s.remaining):'Kalan limit: '+M.money(s.remaining)):'Bir aylık harcama limiti belirleyin.';const c=$('categories');c.replaceChildren();const entries=Object.entries(s.byCategory).sort((a,b)=>b[1]-a[1]);if(!entries.length)c.append(node('p','Bu ay gider kaydı yok.','empty'));for(const [key,amount] of entries){const row=node('div',undefined,'category-row'),line=node('div',undefined,'category-line');line.append(node('span',M.categories[key]),node('b',M.money(amount)));const bar=node('div',undefined,'bar'),fill=node('span');fill.style.width=(amount/s.expense*100)+'%';bar.append(fill);row.append(line,bar);c.append(row);}list($('recent'),M.filter(state,month).slice(0,5));list($('list'),M.filter(state,month,$('filter').value,$('search').value));$('theme').value=state.theme;if(state.theme==='system')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=state.theme;}
function fillCategories(selected){const select=$('category');select.replaceChildren();for(const k of M.types[$('type').value]){const opt=node('option',M.categories[k]);opt.value=k;select.append(opt);}if(selected&&M.types[$('type').value].includes(selected))select.value=selected;}
function openEntry(t=null){editing=t?.id||null;$('entry-title').textContent=t?'İşlemi düzenle':'Yeni işlem';$('type').value=t?.type||'expense';fillCategories(t?.category);$('amount').value=t?(t.amount/100).toFixed(2).replace('.',','):'';$('date').value=t?.date||(month===M.monthKey()?M.dateKey():month+'-01');$('note').value=t?.note||'';$('entry-error').textContent='';$('delete').hidden=!t;$('entry').showModal();}
function moveMonth(delta){const [y,m]=month.split('-').map(Number);const d=new Date(2000,0,1,12);d.setFullYear(y,m-1+delta,1);const next=M.monthKey(d);if(M.validMonth(next)){month=next;render();}}
$('prev').onclick=()=>moveMonth(-1);$('next').onclick=()=>moveMonth(1);$('month').onchange=()=>{if(M.validMonth($('month').value)){month=$('month').value;render();}else $('month').value=month;};document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());$('all').onclick=()=>page('transactions');$('search').oninput=render;$('filter').onchange=render;$('add').onclick=()=>openEntry();$('type').onchange=()=>fillCategories();
$('entry-form').onsubmit=e=>{e.preventDefault();try{const t={id:editing||crypto.randomUUID(),type:$('type').value,amount:M.parseMoney($('amount').value),category:$('category').value,date:$('date').value,note:$('note').value};const next=M.upsert(state,t);if(save(next)){month=t.date.slice(0,7);render();$('entry').close();notice('İşlem kaydedildi.');}else $('entry-error').textContent='Kayıt yapılamadı.';}catch(err){$('entry-error').textContent=err.message;}};
$('delete').onclick=()=>{if(editing&&confirm('Bu işlem silinsin mi?')&&save(M.remove(state,editing))){$('entry').close();notice('İşlem silindi.');}};
$('budget-edit').onclick=()=>{$('limit').value=state.budgets[month]?(state.budgets[month]/100).toFixed(2).replace('.',','):'0';$('budget-error').textContent='';$('budget').showModal();};$('budget-form').onsubmit=e=>{e.preventDefault();try{const v=$('limit').value.trim();const n=/^0+(?:[.,]0{1,2})?$/.test(v)?0:M.parseMoney(v);if(save(M.setBudget(state,month,n))){$('budget').close();notice('Bütçe güncellendi.');}else $('budget-error').textContent='Kayıt yapılamadı.';}catch(err){$('budget-error').textContent=err.message;}};
$('theme').onchange=()=>{if(!save({...state,theme:$('theme').value}))render();};
function download(name,data,mime){const url=URL.createObjectURL(new Blob([data],{type:mime})),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);}
$('export-json').onclick=()=>{if(storageUnreadable){try{const raw=localStorage.getItem(KEY);if(raw!==null)download('pocket-ledger-recovery.txt',raw,'text/plain');else notice('Kurtarılabilir kayıt yok.');}catch{notice('Kayıtlar okunamadı.');}return;}download('pocket-ledger-'+M.dateKey()+'.json',JSON.stringify(state,null,2),'application/json');};$('export-csv').onclick=()=>download('pocket-ledger-'+month+'.csv',M.csv(state,month),'text/csv;charset=utf-8');
$('monthly-csv').onclick = () => download('aylik-ozet-'+month+'.csv',
  M.monthlyCsv(state,month),'text/csv;charset=utf-8');
$('import-json').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  try {
    if (file.size > 10*1024*1024) throw Error('Yedek dosyası 10 MB sınırını aşıyor.');
    const next = M.normalize(JSON.parse(await file.text()));
    const summary = M.backupSummary(next);
    const lines = [
      'Yedek önizlemesi',
      summary.count+' işlem, '+summary.budgets+' aylık bütçe',
      summary.first ? summary.first+' – '+summary.last : 'Bu yedekte işlem yok.',
      'Gelir '+M.money(summary.income)+' / Gider '+M.money(summary.expense),
      storageUnreadable ? 'Mevcut veriler okunamıyor. Önce kurtarma kopyası indirin.'
        : 'Mevcut '+state.transactions.length+' işlem ve '+Object.keys(state.budgets).length+' bütçe değiştirilecek.',
      'Bu yedeği geri yüklemek istiyor musunuz?'
    ];
    if (confirm(lines.join('\n')) && save(next,true)) notice('Yedek geri yüklendi.');
  } catch (err) {
    notice('Yedek yüklenemedi. '+err.message);
  } finally {
    $('file').value = '';
  }
};
$('clear').onclick=()=>{if(confirm('Tüm gelir, gider ve bütçe kayıtları kalıcı olarak silinsin mi?')&&save({...M.empty(),theme:state.theme},true))notice('Tüm kayıtlar silindi.');};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installPrompt){try{await installPrompt.prompt();}finally{installPrompt=null;$('install').hidden=true;}}};window.addEventListener('appinstalled',()=>{$('install').hidden=true;});if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notice('Çevrimdışı önbellek kurulamadı. HTTPS veya localhost kullanın.'));render();

if(sampleMode)$('trend')?.scrollIntoView({block:'center'});
