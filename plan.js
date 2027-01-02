import {forecast,money,parseMoney} from './model.js';
const get=id=>document.getElementById(id);
const key='finora-plan-v1';
const form=get('planner');
function read(){
  try {return JSON.parse(localStorage.getItem(key)||'{}')}
  catch {return null}
}
function draw(){
  get("goal").setCustomValidity("");
  try {
    const lines=get('subscriptions').value.split('\n').filter(s=>s.trim());
    const costs=lines.map(line=>parseMoney(line.split('|').at(-1)));
    const target=parseMoney(get('goal').value);
    const balance=Number(get('balance').dataset.cents);
    const plan=forecast(balance,target,costs);
    get('meter').value=plan.progress;
    get('projection').textContent='Bekleyen gider '+money(plan.recurring)+' · Tahmini kalan '+money(plan.net)+' · Hedefe eksik '+money(plan.gap);
    return true;
  } catch(e){get("goal").setCustomValidity(e.message);get('meter').value=0; get('projection').textContent=e.message}
}
function load(){
  const plan=read()?.[get('month').value];
  get('goal').value=plan?.goal||'';
  get('subscriptions').value=plan?.lines||'';
  get('saved').textContent='';
  draw();
}
form.oninput=()=>{get('saved').textContent='';draw()};
form.onsubmit=e=>{
  e.preventDefault();
  if(!draw())return;
  try{
    const plans=read();
    plans[get('month').value]={goal:get('goal').value,lines:get('subscriptions').value};
    localStorage.setItem(key,JSON.stringify(plans));
    get('saved').textContent='Bu ay için cihazda kaydedildi.';
  } catch {get('saved').textContent='Plan kaydedilemedi.'}
};
let month=get('month').value;
new MutationObserver(()=>{
  if(month!==get('month').value){month=get('month').value;load()}else draw()
}).observe(get('balance'),{childList:true});
load();
