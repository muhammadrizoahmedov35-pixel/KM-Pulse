import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal DOM harness for navigation and submission logic, not a visual browser.
class Element{
 constructor(tag='div'){
  this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};
  this.className='';this.hidden=false;this.disabled=false;this.value='';this.checked=false;this._text='';this.listeners={};
  this.classList={
   contains:name=>this.className.split(/\s+/).includes(name),
   add:(...names)=>{this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...names])].join(' ')},
   remove:(...names)=>{this.className=this.className.split(/\s+/).filter(x=>!names.includes(x)).join(' ')},
   toggle:(name,force)=>{const on=force??!this.classList.contains(name);if(on)this.classList.add(name);else this.classList.remove(name);return on}
  };
 }
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
 append(...list){for(const x of list){if(x===null||x===undefined)continue;x.parent=this;this.children.push(x)}}
 replaceChildren(...list){this._text='';this.children=[];this.append(...list)}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 addEventListener(k,fn){this.listeners[k]=fn}
 click(){if(this.disabled)return;return (this.onclick||this.listeners.click)?.({preventDefault(){}})}
 querySelectorAll(selector){return walk(this).slice(1).filter(n=>matches(n,selector))}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
 getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
 scrollIntoView(){}
 focus(){}
 select(){}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
}
function walk(node){return [node,...node.children.flatMap(walk)]}
function matches(node,selector){
 if(selector[0]==='.')return node.classList.contains(selector.slice(1));
 const data=selector.match(/^\[data-([a-z-]+)(?:="([^"]+)")?\]$/);
 if(data){const key=data[1].replace(/-([a-z])/g,(_,x)=>x.toUpperCase());return key in node.dataset&&(data[2]===undefined||node.dataset[key]===data[2]);}
 return node.tagName===selector.toUpperCase();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('frontend: awaken, two persisted votes, results, shutdown, create, link; no fake results on errors', async()=>{
 const ids=['stage','hologram','panel-body','feedback','robot','left-eye','right-eye','mouth','beams','beam-left','beam-right','left-anchor','right-anchor','home-nav','motion-toggle','intro','open-capsule','skip-intro','end-screen','wake-again','holo-label','antenna','robot-column','robot-caption'];
 const nodes=Object.fromEntries(ids.map(id=>[id,new Element()]));
 nodes.stage.className='stage sleeping';nodes.hologram.hidden=true;nodes['end-screen'].hidden=true;
 const documentBody=new Element('body');const panel=nodes['panel-body'];nodes.hologram.append(panel,nodes.feedback);
 globalThis.document={body:documentBody,hidden:false,getElementById:id=>nodes[id],createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
 globalThis.window={scrollTo(){}};
 globalThis.innerWidth=1200;
 globalThis.matchMedia=()=>({matches:true});
 globalThis.requestAnimationFrame=()=>0;
 const originalInterval=globalThis.setInterval;
 globalThis.setInterval=()=>0;
 globalThis.location=new URL('https://km-pulse.test/');
 globalThis.history={replaceState(_,__,url){globalThis.location=new URL(url)}};
 const storage=new Map();
 globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 globalThis.FormData=class{constructor(form){this.form=form}get(){return walk(this.form).find(n=>n.type==='radio'&&n.checked)?.value||null}};
 const poll={id:'km-pulse',title:'Sinov',questions:[1,2].map(n=>({id:'q'+n,label:'Savol '+n,position:n,answeredOptionId:null,total:0,options:[1,2,3].map(i=>({id:'o'+n+'-'+i,label:'Variant '+i,votes:0}))}))};
 let failed=false,posted=[];
 globalThis.fetch=async(url,options)=>{
  if(failed)return new Response(JSON.stringify({error:'TiDB server sozlanmagan.',code:'database_not_configured'}),{status:503});
  if(options.method==='POST'){
   const data=JSON.parse(options.body);posted.push(data);
   if(data.action==='create')return new Response(JSON.stringify({ok:true,id:'new-poll'}),{status:201});
   const q=poll.questions.find(q=>q.id===data.questionId);
   q.answeredOptionId=data.optionId;q.total++;q.options.find(o=>o.id===data.optionId).votes++;
   return new Response(JSON.stringify({ok:true}),{status:201});
  }
  return new Response(JSON.stringify(url.includes('catalog=1')?{polls:[{id:'km-pulse',title:'Sinov',questionCount:2}]}:{poll}),{status:200});
 };
 function findButton(text){
   const b=walk(panel).find(n=>n.tagName==='BUTTON'&&n.textContent.includes(text));
   assert(b,'Missing button: '+text);return b;
 }
 try{
   await import('../public/app.js');
   nodes['skip-intro'].click();await wait(35);
   assert.equal(nodes.hologram.hidden,false);
   assert.match(panel.textContent,/Xush kelibsiz/);
   assert(nodes.stage.classList.contains('projecting'));
   await findButton('So‘rovnomada ishtirok').click();
   await findButton('Sinov').click();
   assert.match(panel.textContent,/Savol 1/);
   for(let i=1;i<=2;i++){
     const form=walk(panel).find(n=>n.tagName==='FORM');
     const radio=walk(form).find(n=>n.type==='radio');radio.checked=true;radio.onchange();
     await form.onsubmit({preventDefault(){}});
     assert.match(panel.textContent,/bazada saqlangan/);
     assert.match(panel.textContent,/100%/);
     findButton(i===1?'Keyingi savol':'Yakuniy natijalar').click();
   }
   assert.match(panel.textContent,/qatnashganingiz uchun rahmat/);
   assert.equal(posted.length,2);
   assert.equal(posted[0].voterId,posted[1].voterId);
   findButton('Yakunlash').click();await wait(35);
   assert.equal(nodes.hologram.hidden,true);
   assert.equal(nodes['end-screen'].hidden,false);
   assert(nodes.robot.classList.contains('retract'));
   nodes['wake-again'].click();
   assert.equal(nodes.hologram.hidden,false);
   assert(!nodes.robot.classList.contains('retract'));
   findButton('So‘rovnoma yaratish').click();
   const editor=walk(panel).find(n=>n.tagName==='FORM');
   const inputs=walk(editor).filter(n=>n.tagName==='INPUT'&&n.type==='text');
   for(const [i,input] of inputs.entries()){input.value=i===0?'Yangi test':'Variant '+i;input.oninput()}
   const q=walk(editor).find(n=>n.tagName==='TEXTAREA');q.value='Test savol?';q.oninput();
   editor.onsubmit({preventDefault(){}});
   assert.match(panel.textContent,/Yangi test/);
   await findButton('So‘rovnomani nashr').click();
   assert.match(panel.textContent,/So‘rovnoma yaratildi/);
   assert.equal(walk(panel).find(n=>n.type==='url').value,'https://km-pulse.test/?poll=new-poll');
   assert.equal(posted[2].action,'create');assert.equal(posted[2].questions[0].options.length,3);
   failed=true;
   findButton('Bosh menyu').click();
   await findButton('So‘rovnomada ishtirok').click();
   assert.match(panel.textContent,/yuklanmadi/);
   assert.match(nodes.feedback.textContent,/sozlanmagan/);
 }finally{globalThis.setInterval=originalInterval}
});
