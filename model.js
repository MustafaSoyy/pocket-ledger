export const categories={food:'Yeme & içme',transport:'Ulaşım',shopping:'Alışveriş',bills:'Faturalar',education:'Eğitim',entertainment:'Eğlence',health:'Sağlık',salary:'Maaş',other:'Diğer'};
export const types={income:['salary','other'],expense:Object.keys(categories).filter(k=>k!=='salary')};
export const monthKey=(d=new Date())=>`${String(d.getFullYear()).padStart(4,'0')}-${String(d.getMonth()+1).padStart(2,'0')}`;
export const dateKey=(d=new Date())=>`${monthKey(d)}-${String(d.getDate()).padStart(2,'0')}`;
export const validMonth=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&!s.startsWith('0000');
export function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&validMonth(s.slice(0,7))&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
const MAX=100000000000;
export function parseMoney(s){s=String(s).trim();if(!/^\d{1,10}([.,]\d{1,2})?$/.test(s))throw Error('Tutarı en fazla iki ondalık basamakla girin.');const [a,b='']=s.replace(',','.').split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(n<=0||n>MAX)throw Error('Tutar 0,01–1.000.000.000 TL arasında olmalı.');return n;}
export const money=n=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(n/100);
export const empty=()=>({version:1,transactions:[],budgets:{},theme:'system'});
export function transaction(t){if(!t||typeof t.id!=='string'||!t.id.trim()||t.id.length>100||typeof t.type!=='string'||!Object.hasOwn(types,t.type)||!Number.isSafeInteger(t.amount)||t.amount<=0||t.amount>MAX||!validDate(t.date)||!types[t.type].includes(t.category)||typeof t.note!=='string'||t.note.length>120)throw Error('Geçersiz işlem kaydı.');return {id:t.id,type:t.type,amount:t.amount,date:t.date,category:t.category,note:t.note.trim()};}
export function normalize(s){if(!s||s.version!==1||!Array.isArray(s.transactions)||s.transactions.length>20000||!s.budgets||typeof s.budgets!=='object'||Array.isArray(s.budgets))throw Error('Geçersiz yedek.');const transactions=s.transactions.map(transaction);if(new Set(transactions.map(t=>t.id)).size!==transactions.length)throw Error('Tekrarlanan işlem kimliği.');const budgets={};for(const [k,v] of Object.entries(s.budgets)){if(!validMonth(k)||!Number.isSafeInteger(v)||v<=0||v>MAX)throw Error('Geçersiz bütçe.');budgets[k]=v;}return {version:1,transactions,budgets,theme:['system','light','dark'].includes(s.theme)?s.theme:'system'};}
export function upsert(s,t){const clean=transaction(t);const transactions=s.transactions.filter(x=>x.id!==clean.id);if(transactions.length>=20000)throw Error('Kayıt sınırına ulaşıldı.');return {...s,transactions:[...transactions,clean]};}
export const remove=(s,id)=>({...s,transactions:s.transactions.filter(t=>t.id!==id)});
export function setBudget(s,m,n){if(!validMonth(m)||!Number.isSafeInteger(n)||n<0||n>MAX)throw Error('Geçersiz bütçe.');const budgets={...s.budgets};if(n)budgets[m]=n;else delete budgets[m];return {...s,budgets};}
export function filter(s,m,type='all',query=''){const q=query.trim().toLocaleLowerCase('tr');return s.transactions.filter(t=>t.date.slice(0,7)===m&&(type==='all'||t.type===type)&&(!q||(t.note+' '+categories[t.category]).toLocaleLowerCase('tr').includes(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));}
export function summarize(s,m){const list=filter(s,m);let income=0,expense=0;const byCategory={};for(const t of list){if(t.type==='income')income+=t.amount;else{expense+=t.amount;byCategory[t.category]=(byCategory[t.category]||0)+t.amount;}}const budget=s.budgets[m]||0;return {income,expense,balance:income-expense,budget,remaining:budget-expense,ratio:budget?expense/budget:0,count:list.length,byCategory};}
export function csv(s,m){const quote=v=>{let x=String(v);if(/^[\s]*[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"';};return '\uFEFFTarih;Tür;Kategori;Tutar (TRY);Not\r\n'+filter(s,m).map(t=>[t.date,t.type==='income'?'Gelir':'Gider',categories[t.category],(t.amount/100).toFixed(2).replace('.',','),t.note].map(quote).join(';')).join('\r\n');}

// Calendar arithmetic avoids timezone and end-of-month shifts.
export function historyByMonth(state, end) {
  if (!validMonth(end)) throw Error('Geçersiz rapor dönemi.');
  const [year, month] = end.split('-').map(Number);
  const last = (year - 1) * 12 + month - 1;
  const rows = new Map();
  for (let i = Math.max(0, last - 5); i <= last; i++) {
    const key = String(Math.floor(i / 12) + 1).padStart(4, '0') + '-' +
      String(i % 12 + 1).padStart(2, '0');
    rows.set(key, {month:key, income:0, expense:0, count:0});
  }
  for (const t of state.transactions) {
    const row = rows.get(t.date.slice(0, 7));
    if (row) {
      row[t.type] += t.amount;
      row.count++;
    }
  }
  return [...rows.values()];
}

export function backupSummary(state) {
  let income = 0, expense = 0, first = null, last = null;
  for (const entry of state.transactions) {
    if (entry.type === 'income') income += entry.amount;
    else expense += entry.amount;
    if (!first || entry.date < first) first = entry.date;
    if (!last || entry.date > last) last = entry.date;
  }
  return {count:state.transactions.length, budgets:Object.keys(state.budgets).length,
    first, last, income, expense};
}

export function monthlyCsv(state, end) {
  const rows = historyByMonth(state, end).map(({month, income, expense, count}) => {
    const amounts = [income, expense, income-expense].map(n => (n/100).toFixed(2).replace('.', ','));
    return [month, count, ...amounts].join(';');
  });
  return '\uFEFFAy;İşlem;Gelir (TRY);Gider (TRY);Net (TRY)\r\n' + rows.join('\r\n');
}

// Keep projections separate from posted transactions and backups.
export function forecast(balance, target, subscriptions) {
  if (![balance,target,...subscriptions].every(Number.isSafeInteger) ||
      target < 0 || subscriptions.some(x=>x<=0)) throw Error('Geçersiz plan.');
  const recurring = subscriptions.reduce((a,b)=>a+b,0);
  const net = balance-recurring;
  return {recurring, net, gap: Math.max(0,target-net),
    progress: target ? Math.min(100,Math.max(0,Math.floor(100*net/target))) : 0};
}
