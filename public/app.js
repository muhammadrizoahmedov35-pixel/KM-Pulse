/* KM Pulse — actual data-driven holographic interface. No production demo votes. */
import {percent,percentLabel,leaderText} from './poll-math.js';
const $=id=>document.getElementById(id);
const stage=$('stage'), holo=$('hologram'), body=$('panel-body'), feedback=$('feedback'), robot=$('robot');
const defaultPoll='km-pulse', maxQuestions=100;
const idPattern=/^[a-z0-9-]{1,36}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const motionMedia=matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion=motionMedia.matches;
let voter=getVoter();
let mode='intro', poll=null, index=0, busy=false, refreshBusy=false, generation=0, opened=false, waking=false, draft=emptyDraft();
let lastCreated=null;
let initialPoll=new URLSearchParams(location.search).get('poll');
if(initialPoll&&!idPattern.test(initialPoll))initialPoll=null;

function randomId(){
  if(crypto.randomUUID)return crypto.randomUUID();
  const b=crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
function getVoter(){
  try{
    let id=localStorage.getItem('km-pulse-voter-v1');
    if(!id||!UUID.test(id)){
      if(!crypto.getRandomValues)return null;
      id=randomId();
      localStorage.setItem('km-pulse-voter-v1',id);
    }
    return localStorage.getItem('km-pulse-voter-v1')===id?id:null;
  }catch{return null}
}
function el(tag,cls,text){
  const e=document.createElement(tag); if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;
}
function button(text,fn,cls='secondary'){
  const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
}
function heading(text,tag='h2'){return el(tag,'',text)}
function para(text,cls=''){return el('p',cls,text)}
function actions(...nodes){const div=el('div','actions');div.append(...nodes);return div}
function tell(text,kind=''){
  feedback.textContent=text||'';feedback.className='feedback'+(kind?' '+kind:'');feedback.hidden=!text;
}
function setMode(next,label){
  generation++;mode=next;body.replaceChildren();tell('');$('holo-label').textContent=label;holo.scrollTop=0;
}
function goTop(){
  if(innerWidth<=650) window.scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'});
}
function setBusy(on){
  busy=on;$('home-nav').disabled=on;
}
function statusError(err){
  if(err?.name==='AbortError')return 'Ulanish vaqti tugadi. Qayta urinib ko‘ring.';
  if(err instanceof TypeError)return 'Internet bilan aloqa uzildi. Qayta urinib ko‘ring.';
  return err?.message||'Xatolik yuz berdi. Qayta urinib ko‘ring.';
}
class ApiError extends Error{
  constructor(message,code,status){super(message);this.code=code;this.status=status}
}
async function api(query='',payload=null){
  const headers={Accept:'application/json'};
  if(voter)headers['X-Voter-Id']=voter;
  if(payload)headers['Content-Type']='application/json';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),22000);
  try{
    const response=await fetch('api/poll'+query,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,signal:controller.signal,cache:'no-store'});
    let data;
    try{data=await response.json()}catch{throw new ApiError(response.ok?'Server noto‘g‘ri ma’lumot yubordi.':'Server hozir javob bermayapti.','invalid_response',response.status)}
    if(!response.ok)throw new ApiError(data.error||'Server xatosi.',data.code,response.status);
    return data;
  }finally{clearTimeout(timer)}
}
function loading(text){
  const wrap=el('div','loading');
  const spin=el('span','spinner');spin.setAttribute('aria-hidden','true');
  wrap.append(spin,el('span','',text));return wrap;
}

/* 1. Independent face, blinking, two eye beams, antenna. */
const ns='http://www.w3.org/2000/svg';
function pixel(group,x,y,r=5.8){
  const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r',r);
  dot.setAttribute('fill','#8efaff');group.append(dot);
}
function face(kind='smile'){
  for(const [id,cx] of [['left-eye',464],['right-eye',790]]){
    const g=$(id);g.replaceChildren();
    for(let x=-7;x<=7;x++)for(let y=-5;y<=5;y++){
      let yes=false;
      if(kind==='open')yes=(x*x/35+y*y/23<1);
      else if(kind==='rest')yes=Math.abs(y)<=.7&&Math.abs(x)<=6;
      else yes=Math.abs(y-(-3.2+0.095*x*x))<1.4 && Math.abs(x)<=7;
      if(yes)pixel(g,cx+x*12,554+y*12,5.4);
    }
  }
  const mouth=$('mouth');mouth.replaceChildren();
  for(let x=-7;x<=7;x++)for(let y=-5;y<=5;y++){
    const yes=kind==='rest'?Math.abs(x)<=4&&y===0:Math.abs(y-(2.4-.10*x*x))<1.6&&Math.abs(x)<=7;
    if(yes)pixel(mouth,627+x*11,714+y*11,4.9);
  }
}
face();
setInterval(()=>{
  if(!opened||reduceMotion||mode==='complete'||document.hidden)return;
  robot.classList.add('blink');setTimeout(()=>robot.classList.remove('blink'),135);
},4200);
let lastFrame=0;
function drawBeams(now=0){
  if(now-lastFrame>30&&stage.classList.contains('projecting')&&!holo.hidden&&!document.hidden){
    lastFrame=now;
    const sr=stage.getBoundingClientRect(),h=holo.getBoundingClientRect();
    const svg=$('beams');
    svg.setAttribute('viewBox','0 0 '+sr.width+' '+sr.height);
    // All projections travel upward from the two eye centres to the panel,
    // with separate fans and a shared cyan gradient oriented by the layout.
    const mobile=innerWidth<=650;
    const gradient=$('beam-color');
    if(gradient){
      gradient.setAttribute('x1','0%');gradient.setAttribute('y1','100%');
      gradient.setAttribute('x2','100%');gradient.setAttribute('y2','0%');
    }
    for(const [i,anchor,beam] of [[0,'left-anchor','beam-left'],[1,'right-anchor','beam-right']]){
      const a=$(anchor).getBoundingClientRect();
      const sx=a.left+a.width/2-sr.left,sy=a.top+a.height/2-sr.top;
      let p2,p3;
      if(mobile){
        const start=i===0?.06:.35,end=i===0?.44:.83;
        // The screen is above the robot on phones: meet its bottom edge.
        const bottom=h.top+h.height-sr.top-2;
        p2=[h.left+h.width*start-sr.left,bottom];
        p3=[h.left+h.width*end-sr.left,bottom];
      }else{
        // The screen is upper-right on wide displays. Anchor both fans
        // to its left edge, keeping the targets above the eyes where possible.
        const top=h.top-sr.top;
        const available=Math.max(6,Math.min(h.height,sy-top-8));
        const start=i===0?.10:.41,end=i===0?.48:.90;
        p2=[h.left+3-sr.left,top+available*start];
        p3=[h.left+3-sr.left,top+available*end];
      }
      $(beam).setAttribute('points',sx+','+sy+' '+p2.join(',')+' '+p3.join(','));
    }
  }
  requestAnimationFrame(drawBeams);
}
requestAnimationFrame(drawBeams);
function updateMotion(){
  document.body.classList.toggle('reduce-motion',reduceMotion);
  $('motion-toggle').textContent='Animatsiya: '+(reduceMotion?'o‘chiq':'yoqilgan');
  $('motion-toggle').setAttribute('aria-pressed',String(reduceMotion));
}
$('motion-toggle').onclick=()=>{reduceMotion=!reduceMotion;updateMotion()};
updateMotion();
function awaken(skip=false){
  if(opened||waking)return;
  waking=true;$('open-capsule').disabled=true;$('skip-intro').disabled=true;
  stage.classList.remove('sleeping');stage.classList.add('waking');
  face('smile');
  setTimeout(()=>{
    stage.classList.remove('waking');stage.classList.add('active');
    $('intro').hidden=true;holo.hidden=false;opened=true;waking=false;
    stage.classList.add('projecting');face('open');
    $('home-nav').hidden=false;
    if(initialPoll){const id=initialPoll;initialPoll=null;loadPoll(id)}else renderHome();
  },skip||reduceMotion?20:2200);
}
$('open-capsule').onclick=()=>awaken(false);
$('skip-intro').onclick=()=>awaken(true);
$('home-nav').onclick=()=>{if(!busy)renderHome()};
$('wake-again').onclick=()=>{
  $('end-screen').hidden=true;holo.hidden=false;holo.classList.remove('closing');
  stage.classList.remove('resting');stage.classList.add('active','projecting');robot.classList.remove('retract');
  face('open');renderHome();
};

/* 2. Welcome / catalog / participation. */
function renderHome(){
  if(busy)return;
  if(mode==='complete'){
    $('end-screen').hidden=true;holo.hidden=false;holo.classList.remove('closing');
    stage.classList.remove('resting');stage.classList.add('active','projecting');robot.classList.remove('retract');
  }
  poll=null;index=0;
  // Shared links target a survey; returning to the home view removes that parameter.
  const url=new URL(location.href);url.searchParams.delete('poll');history.replaceState(null,'',url);
  setMode('home','KM Pulse');face('open');
  body.append(heading('Xush kelibsiz, mehmon!','h1'),
    para('So‘rovnomamizda ishtirok eting, javoblar orqali o‘z fikringizni qoldiring.','welcome-text'),
    actions(button('So‘rovnomada ishtirok etish →',()=>openCatalog(),'primary'),button('So‘rovnoma yaratish',()=>{draft=emptyDraft();renderEditor()})));
  if(!voter)tell('Brauzer xotirasi mavjud emas. Ovoz berish va yaratish uchun localStorage ishlashi kerak.','error');
  goTop();
}
async function openCatalog(){
  if(busy)return;
  setMode('catalog','Mavjud so‘rovnomalar');face('open');
  const token=generation;
  body.append(heading('So‘rovnomani tanlang'),loading('So‘rovnomalar yuklanmoqda…'));
  body.append(actions(button('Bosh menyu',renderHome)));
  try{
    const data=await api('?catalog=1');
    if(token!==generation)return;
    body.replaceChildren(heading('So‘rovnomani tanlang'));
    const list=el('div','flow');
    for(const p of data.polls||[]){
      const b=button('',()=>loadPoll(p.id),'list-item');
      const holder=el('div');holder.append(el('strong','',p.title),el('small','',p.questionCount+' ta savol'));
      b.append(holder,el('span','list-arrow','→'));list.append(b);
    }
    if(!(data.polls||[]).length)list.append(para('Hozircha ochiq so‘rovnomalar yo‘q.'));
    body.append(list);
    const form=el('form','form-label');
    const label=el('label','','Havola orqali qo‘shilish');label.htmlFor='poll-link';
    const input=el('input');input.type='text';input.id='poll-link';input.placeholder='So‘rovnoma havolasi';input.required=true;input.maxLength=500;
    const join=el('button','secondary','Ochish');join.type='submit';
    form.append(label,input,join);
    form.onsubmit=e=>{
      e.preventDefault();
      let id=input.value.trim();
      try{id=new URL(id).searchParams.get('poll')||''}catch{}
      if(!idPattern.test(id))return tell('So‘rovnoma havolasi yoki ID noto‘g‘ri.','error');
      loadPoll(id);
    };
    body.append(form,actions(button('Bosh menyu',renderHome)));
  }catch(e){
    if(token!==generation)return;
    body.replaceChildren(heading('So‘rovnomalar yuklanmadi'),actions(button('Qayta urinish',openCatalog,'primary'),button('Bosh menyu',renderHome)));
    tell(statusError(e),'error');
  }
}
async function loadPoll(id){
  if(busy)return;
  setMode('loading','So‘rovnoma');face('open');
  const token=generation;body.append(heading('So‘rovnoma'),loading('Savollar yuklanmoqda…'),actions(button('Bosh menyu',renderHome)));
  try{
    const data=await api('?poll='+encodeURIComponent(id));
    if(token!==generation)return;
    poll=data.poll;if(!poll||!Array.isArray(poll.questions)||!poll.questions.length)throw new Error('Bu so‘rovnomada savollar yo‘q.');
    const url=new URL(location.href);url.searchParams.set('poll',poll.id);history.replaceState(null,'',url);
    index=poll.questions.findIndex(q=>!q.answeredOptionId);
    if(index<0)renderResults();else renderQuestion();
  }catch(e){
    if(token!==generation)return;
    body.replaceChildren(heading('So‘rovnoma ochilmadi'),actions(button('Qayta urinish',()=>loadPoll(id),'primary'),button('Bosh menyu',renderHome)));
    tell(statusError(e),'error');
  }
}
function progress(){
  const wrap=el('div');
  const info=el('div','progress-label');
  const count=poll.questions.filter(q=>q.answeredOptionId).length;
  info.append(el('span','','Savol '+(index+1)+' / '+poll.questions.length),el('span','',count+' ta javob berilgan'));
  const track=el('div','progress-track');const fill=el('span');fill.style.width=(count/poll.questions.length*100)+'%';
  track.setAttribute('role','progressbar');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(poll.questions.length));track.setAttribute('aria-valuenow',String(count));track.setAttribute('aria-label','So‘rovnoma jarayoni');
  track.append(fill);wrap.append(info,track);return wrap;
}
function resultBlock(q){
  const group=el('div','result-list');group.dataset.questionId=q.id;
  const count=el('div','result-meta');count.dataset.total='true';count.textContent='Jami: '+q.total+' ta ovoz';group.append(count);
  for(const o of q.options){
    const row=el('div','result-row');row.dataset.optionId=o.id;row.dataset.chosen=String(o.id===q.answeredOptionId);
    const label=el('div','result-label');const name=el('span','',o.label),number=el('b','',percentLabel(o.votes,q.total)+' · '+o.votes);
    number.dataset.percent='true';label.append(name,number);
    const track=el('div','bar');track.setAttribute('role','progressbar');track.setAttribute('aria-label',o.label);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',percent(o.votes,q.total).toFixed(1));
    const fill=el('div','bar-fill');fill.style.width=percent(o.votes,q.total)+'%';track.append(fill);row.append(label,track);group.append(row);
  }
  return group;
}
function refreshVisible(){
  if(!poll)return;
  for(const group of body.querySelectorAll('[data-question-id]')){
    const q=poll.questions.find(q=>q.id===group.dataset.questionId);if(!q)continue;
    const total=group.querySelector('[data-total]');if(total)total.textContent='Jami: '+q.total+' ta ovoz';
    for(const row of group.querySelectorAll('[data-option-id]')){
      const o=q.options.find(o=>o.id===row.dataset.optionId);if(!o)continue;
      row.dataset.chosen=String(o.id===q.answeredOptionId);
      row.querySelector('[data-percent]').textContent=percentLabel(o.votes,q.total)+' · '+o.votes;
      row.querySelector('.bar-fill').style.width=percent(o.votes,q.total)+'%';
      row.querySelector('.bar').setAttribute('aria-valuenow',percent(o.votes,q.total).toFixed(1));
    }
  }
  for(const meta of body.querySelectorAll('[data-leader]')){
    const q=poll.questions.find(q=>q.id===meta.dataset.leader);if(q)meta.textContent=leaderText(q);
  }
}
function renderQuestion(){
  if(!poll)return renderHome();
  const q=poll.questions[index];
  if(!q)return renderResults();
  setMode(q.answeredOptionId?'answer':'question',poll.title);face('open');
  body.append(progress(),heading(q.label));
  if(q.answeredOptionId){
    face('smile');
    body.append(para('✓ Ovozingiz bazada saqlangan.','answer-confirm'),resultBlock(q));
    const next=poll.questions.findIndex((question,i)=>i>index&&!question.answeredOptionId);
    const other=poll.questions.findIndex(question=>!question.answeredOptionId);
    const target=next>=0?next:other;
    body.append(actions(button(target>=0?'Keyingi savol →':'Yakuniy natijalar →',()=>{if(target>=0){index=target;renderQuestion();goTop()}else renderResults()},'primary')));
    return;
  }
  const form=el('form');
  const field=el('fieldset','question-options');field.setAttribute('aria-label','Javob variantlari');
  const submit=el('button','primary full','Ovoz berish va tasdiqlash →');submit.type='submit';submit.disabled=true;
  for(const option of q.options){
    const label=el('label','option');
    const radio=el('input');radio.type='radio';radio.name='option';radio.value=option.id;radio.required=true;radio.disabled=!voter;
    radio.onchange=()=>{submit.disabled=!voter||busy;face('open');tell('')};
    label.append(radio,el('span','',option.label));field.append(label);
  }
  form.append(field,actions(submit));body.append(form);
  if(!voter)tell('Ovoz berish uchun brauzer xotirasini yoqing.','error');
  form.onsubmit=async e=>{
    e.preventDefault();if(busy||!voter)return;
    const optionId=new FormData(form).get('option');if(!optionId)return;
    setBusy(true);field.disabled=true;submit.disabled=true;submit.textContent='Saqlanmoqda…';tell('Ovozingiz TiDB’ga yuborilmoqda.');
    const currentId=poll.id, questionId=q.id;
    let saved=false;
    try{
      await api('',{action:'vote',voterId:voter,questionId,optionId});
      saved=true;
    }catch(err){
      if(err.code!=='already_voted'){
        tell(statusError(err)+' Agar ovoz saqlangan bo‘lsa, qayta urinish natijani tiklaydi.','error');
        setBusy(false);field.disabled=false;submit.disabled=false;submit.textContent='Qayta urinish';return;
      }
    }
    // Acknowledged votes are never fabricated: re-read counts from the server.
    try{
      const data=await api('?poll='+encodeURIComponent(currentId));
      poll=data.poll;
      index=poll.questions.findIndex(question=>question.id===questionId);
      setBusy(false);
      if(index>=0)renderQuestion();else renderResults();
      if(!saved)tell('Bu savolga avval ovoz berilgan. Saqlangan natija ko‘rsatildi.','success');
    }catch(err){
      setBusy(false);field.disabled=true;submit.disabled=true;
      tell((saved?'Ovozingiz saqlangan. ':'Ovoz holatini tekshirish kerak. ')+statusError(err),'error');
      body.append(actions(button('Natijani qayta yuklash',()=>loadPoll(currentId),'primary')));
    }
  };
}
function renderResults(){
  if(!poll)return renderHome();
  setMode('results','Yakuniy natijalar');face('smile');
  const answered=poll.questions.filter(q=>q.answeredOptionId).length;
  body.append(heading('So‘rovnomada qatnashganingiz uchun rahmat!','h1'),
    para(poll.title+' · '+answered+'/'+poll.questions.length+' savolga javob berildi.','welcome-text'));
  const group=el('div','result-groups');
  for(const q of poll.questions){
    const item=el('section','result-group');
    const lead=el('p','result-meta',leaderText(q));lead.dataset.leader=q.id;
    item.append(heading(q.position+'. '+q.label,'h3'),lead,resultBlock(q));group.append(item);
  }
  body.append(group,actions(button('Yakunlash',closeHologram,'primary'),button('Havolani ulashish',()=>sharePoll(poll.id))));
  tell('Natijalar har 5 soniyada yangilanadi.');
  goTop();
}
function closeHologram(){
  if(busy)return;
  setBusy(true);mode='complete';generation++;
  holo.classList.add('closing');stage.classList.remove('projecting');face('smile');robot.classList.add('retract');
  setTimeout(()=>{
    holo.hidden=true;holo.classList.remove('closing');stage.classList.remove('active');stage.classList.add('resting');
    $('end-screen').hidden=false;face('rest');setBusy(false);goTop();
  },reduceMotion?20:640);
}
setInterval(async()=>{
  if(refreshBusy||busy||document.hidden||!poll||!['answer','results'].includes(mode))return;
  const current=poll.id,token=generation;
  refreshBusy=true;
  try{
    const data=await api('?poll='+encodeURIComponent(current));
    if(token!==generation||poll?.id!==current)return;
    poll=data.poll;refreshVisible();
    if(mode==='results')tell('Natijalar har 5 soniyada yangilanadi.');
  }catch(e){if(token===generation)tell('Jonli yangilanish vaqtincha uzildi. Oxirgi olingan natijalar ko‘rsatilgan.','error')}
  finally{refreshBusy=false}
},5000);

/* 3. Anonymous survey creation, preview and share. */
function blankQuestion(){return {label:'',options:['','','']}}
function emptyDraft(){return {title:'',questions:[blankQuestion()],isPublic:false}}
function textInput(value,max,placeholder,onChange,aria){
  const input=el('input');input.type='text';input.value=value;input.maxLength=max;input.placeholder=placeholder;input.setAttribute('aria-label',aria);input.oninput=()=>onChange(input.value);return input;
}
function renderEditor(scrollIndex=null){
  setMode('create','Yangi so‘rovnoma');face('open');
  body.append(heading('So‘rovnoma yarating'),para('Savollar sonini o‘zingiz tanlang. Har savolga 3–5 ta javob varianti qo‘shing.'));
  const form=el('form','editor');
  const nameLabel=el('label','form-label','So‘rovnoma nomi');nameLabel.append(textInput(draft.title,120,'Masalan: Kelajak kasblari',v=>draft.title=v,'So‘rovnoma nomi'));form.append(nameLabel);
  const cards=el('div','flow');cards.style.margin='0';
  for(const [i,q] of draft.questions.entries()){
    const card=el('section','editor-card');card.dataset.editorIndex=String(i);
    const head=el('div','editor-head');
    const buttons=el('div');
    const up=button('↑',()=>{[draft.questions[i-1],draft.questions[i]]=[draft.questions[i],draft.questions[i-1]];renderEditor(i-1)},'small-button');up.disabled=i===0;up.setAttribute('aria-label',(i+1)+'-savolni yuqoriga surish');
    const down=button('↓',()=>{[draft.questions[i+1],draft.questions[i]]=[draft.questions[i],draft.questions[i+1]];renderEditor(i+1)},'small-button');down.disabled=i===draft.questions.length-1;down.setAttribute('aria-label',(i+1)+'-savolni pastga surish');
    const remove=button('O‘chirish',()=>{draft.questions.splice(i,1);renderEditor(Math.min(i,draft.questions.length-1))},'small-button');remove.disabled=draft.questions.length===1;
    buttons.append(up,down,remove);head.append(heading('Savol '+(i+1),'h3'),buttons);card.append(head);
    const qLabel=el('label','form-label','Savol');
    const textarea=el('textarea');textarea.value=q.label;textarea.maxLength=240;textarea.rows=2;textarea.placeholder='Savolingizni yozing…';textarea.oninput=()=>q.label=textarea.value;qLabel.append(textarea);card.append(qLabel);
    const list=el('div','editor-options');
    for(const [j,o] of q.options.entries()){
      const row=el('div','editor-option');
      const input=textInput(o,100,'Javob varianti',v=>q.options[j]=v,'Savol '+(i+1)+', variant '+(j+1));
      const del=button('×',()=>{q.options.splice(j,1);renderEditor(i)},'small-button');del.disabled=q.options.length<=3;del.setAttribute('aria-label',(j+1)+'-variantni o‘chirish');
      row.append(el('span','',String.fromCharCode(65+j)+'.'),input,del);list.append(row);
    }
    card.append(list);
    const add=button('+ Variant qo‘shish',()=>{q.options.push('');renderEditor(i)},'secondary full');add.disabled=q.options.length>=5;card.append(add);cards.append(card);
  }
  form.append(cards);
  const addQuestion=button('+ Savol qo‘shish ('+draft.questions.length+'/'+maxQuestions+')',()=>{draft.questions.push(blankQuestion());renderEditor(draft.questions.length-1)},'secondary full');addQuestion.disabled=draft.questions.length>=maxQuestions;form.append(addQuestion);
  const visibility=el('label','checkbox-row');const check=el('input');check.type='checkbox';check.checked=draft.isPublic;check.onchange=()=>draft.isPublic=check.checked;visibility.append(check,el('span','','Umumiy katalogda ko‘rsatish. Belgilanmasa, faqat havola orqali ochiladi.'));
  form.append(visibility,para('Savollarda shaxsiy ma’lumotlar, parollar yoki ruxsatsiz boshqa inson haqidagi ma’lumotlarni so‘ramang.','editor-warning'));
  const preview=el('button','primary','Ko‘rib chiqish →');preview.type='submit';
  form.append(actions(preview,button('Bosh menyu',renderHome)));
  form.onsubmit=e=>{e.preventDefault();try{const valid=validateDraft();renderPreview(valid)}catch(err){tell(err.message,'error')}};
  body.append(form);
  if(scrollIndex!==null)requestAnimationFrame(()=>cards.querySelector('[data-editor-index="'+scrollIndex+'"]')?.scrollIntoView({block:'nearest',behavior:reduceMotion?'auto':'smooth'}));
}
function clean(s){return s.trim().replace(/\s+/g,' ')}
function validateDraft(){
  if(!clean(draft.title)||clean(draft.title).length>120)throw new Error('So‘rovnoma nomini kiriting (120 belgigacha).');
  if(draft.questions.length<1||draft.questions.length>maxQuestions)throw new Error('1–100 ta savol kiriting.');
  const questions=draft.questions.map((q,i)=>{
    const label=clean(q.label),options=q.options.map(clean);
    if(!label||label.length>240)throw new Error((i+1)+'-savolni to‘ldiring.');
    if(options.length<3||options.length>5||options.some(x=>!x||x.length>100))throw new Error((i+1)+'-savolning 3–5 ta variantini to‘ldiring.');
    if(new Set(options.map(x=>x.toLocaleLowerCase('uz'))).size!==options.length)throw new Error((i+1)+'-savolda bir xil variantlar mavjud.');
    return{label,options};
  });
  return{title:clean(draft.title),questions,isPublic:draft.isPublic};
}
function renderPreview(valid){
  const requestId=randomId();
  setMode('preview','Nashrdan oldin');face('open');
  body.append(heading(valid.title),para(valid.questions.length+' ta savol · '+(valid.isPublic?'Ochiq katalog':'Faqat havola orqali')));
  const list=el('div','result-groups');
  for(const [i,q] of valid.questions.entries()){
    const item=el('section','result-group');const opts=el('ol','preview-options');
    for(const o of q.options)opts.append(el('li','',o));
    item.append(heading((i+1)+'. '+q.label,'h3'),opts);list.append(item);
  }
  body.append(list);
  const publish=button('So‘rovnomani nashr qilish',async()=>{
    if(busy)return;
    if(!voter)return tell('Nashr qilish uchun brauzer xotirasi ishlashi kerak.','error');
    setBusy(true);publish.disabled=true;edit.disabled=true;publish.textContent='Saqlanmoqda…';tell('So‘rovnoma TiDB bazasiga yozilmoqda.');
    try{
      const data=await api('',{action:'create',voterId:voter,requestId,...valid});lastCreated=data.id;
      setBusy(false);renderPublished(lastCreated);
    }catch(e){setBusy(false);publish.disabled=false;edit.disabled=false;publish.textContent='So‘rovnomani nashr qilish';tell(statusError(e),'error')}
  },'primary');
  const edit=button('Tahrirlash',()=>{if(!busy)renderEditor()});
  body.append(actions(publish,edit));
}
function pollUrl(id){const url=new URL(location.pathname,location.origin);url.searchParams.set('poll',id);return url.href}
async function copy(text){
  if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);return true}catch{}}
  const input=el('textarea');input.value=text;input.style.position='fixed';input.style.left='-9999px';document.body.append(input);input.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}input.remove();return ok;
}
async function sharePoll(id){
  const url=pollUrl(id);
  if(navigator.share){
    try{await navigator.share({title:'KM Pulse — so‘rovnoma',url});return}catch(e){if(e.name==='AbortError')return}
  }
  if(await copy(url))tell('So‘rovnoma havolasi nusxalandi.','success');
  else tell('Havola: '+url);
}
function renderPublished(id){
  setMode('published','So‘rovnoma tayyor');face('smile');
  body.append(heading('So‘rovnoma yaratildi!','h1'),para('Havolani ulashing. Javoblar TiDB bazasida yig‘iladi.'));
  const label=el('label','form-label share-link','So‘rovnoma havolasi');const input=el('input');input.type='url';input.value=pollUrl(id);input.readOnly=true;input.onclick=()=>input.select();label.append(input);body.append(label);
  body.append(actions(button('Havolani nusxalash',async()=>{if(await copy(input.value))tell('Havola nusxalandi.','success');else{input.select();tell('Havolani belgilab nusxalang.')}} ,'primary'),button('Ulashish',()=>sharePoll(id))));
  body.append(actions(button('So‘rovnomani ochish',()=>loadPoll(id)),button('Bosh menyu',renderHome)));
}
