import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createHandler,AppError,validateSurvey } from '../lib/handler.js';
import { makeStore } from '../lib/store.js';
import { percent,percentLabel,leaderText } from '../public/poll-math.js';

// In-memory test double: tests public API contract without live credentials.
function testStore(){
 const seed={id:'km-pulse',title:'IT',questions:[1,2].map(n=>({id:'q'+n,label:'Savol '+n,position:n,options:[1,2,3].map(i=>({id:'o'+n+'-'+i,label:'Variant '+i}))}))};
 const polls=new Map([[seed.id,seed]]),votes=new Map(),keys=new Map();
 return {
  async listPublic(){return [...polls.values()].map(p=>({id:p.id,title:p.title,questionCount:p.questions.length}))},
  async getPoll(id,voter){
   const p=polls.get(id);if(!p)return null;
   return {id:p.id,title:p.title,questions:p.questions.map(q=>{
     const options=q.options.map(o=>({...o,votes:[...votes.values()].filter(v=>v===o.id).length}));
     return {...q,options,total:options.reduce((s,o)=>s+o.votes,0),answeredOptionId:votes.get(q.id+'|'+voter)||null}
   })};
  },
  async vote(voter,option,question){
   const q=[...polls.values()].flatMap(p=>p.questions).find(q=>(!question||q.id===question)&&q.options.some(o=>o.id===option));
   if(!q)throw new AppError(400,'invalid_option','Noto‘g‘ri variant.');
   const key=q.id+'|'+voter;
   if(votes.has(key))throw new AppError(409,'already_voted','Takroriy ovoz.');
   votes.set(key,option);
  },
  async createSurvey(form,voter,request){
   const key=voter+'|'+request;
   if(request&&keys.has(key))return keys.get(key);
   const id=randomUUID();
   polls.set(id,{id,title:form.title,questions:form.questions.map((q,i)=>({id:randomUUID(),label:q.label,position:i+1,options:q.options.map(label=>({id:randomUUID(),label}))}))});
   if(request)keys.set(key,id);return id;
  }
 };
}
const voter=randomUUID(),other=randomUUID();
async function call(handler,method,url='/',body=null,headers={}){
 let status=200,output;const responseHeaders={};
 const req={method,url,body,headers};
 const res={setHeader(k,v){responseHeaders[k]=v},status(n){status=n;return this},json(d){output=d;return this}};
 await handler(req,res);
 return {status,body:output,headers:responseHeaders};
}

test('GET returns first-question compatibility, counts and no raw voter IDs',async()=>{
 const handler=createHandler(testStore());
 const r=await call(handler,'GET','/?poll=km-pulse',null,{'x-voter-id':voter});
 assert.equal(r.status,200);assert.equal(r.body.question,'Savol 1');assert.equal(r.body.poll.questions.length,2);
 assert.equal(r.body.options[0].votes,0);assert.equal(r.headers['Cache-Control'],'no-store, max-age=0');
 assert(!JSON.stringify(r.body).includes(voter));
});
test('two parallel votes for the same question accept only one; same browser can answer the next question',async()=>{
 const handler=createHandler(testStore());
 const votes=await Promise.all([call(handler,'POST','/',{voter_id:voter,question_id:'q1',option_id:'o1-1'}),call(handler,'POST','/',{voter_id:voter,question_id:'q1',option_id:'o1-2'})]);
 assert.deepEqual(votes.map(r=>r.status).sort(),[201,409]);
 assert.equal((await call(handler,'POST','/',{voterId:voter,questionId:'q2',optionId:'o2-1'})).status,201);
 assert.equal((await call(handler,'POST','/',{voterId:other,questionId:'q1',optionId:'o1-1'})).status,201);
 const r=await call(handler,'GET','/',null,{'x-voter-id':voter});
 assert.equal(r.body.poll.questions[0].total,2);assert.equal(r.body.poll.questions[1].total,1);
 assert(r.body.poll.questions.every(q=>q.answeredOptionId));
});
test('invalid voter, mismatched option, SQL-like input and unsupported method rejected',async()=>{
 const h=createHandler(testStore());
 assert.equal((await call(h,'POST','/',{voterId:'bad',optionId:'o1-1'})).status,400);
 assert.equal((await call(h,'POST','/',{voterId:voter,questionId:'q1',optionId:'o2-1'})).status,400);
 assert.equal((await call(h,'POST','/',{voterId:voter,optionId:"' OR 1=1 --"})).status,400);
 assert.equal((await call(h,'DELETE')).status,405);
 assert.equal((await call(h,'GET','/?poll=absent')).status,404);
 assert.equal((await call(h,'POST','/','{invalid')).status,400);
 assert.equal((await call(h,'GET','/?poll=km-pulse',null,{'x-voter-id':'not-an-id'})).status,400);
});
test('survey create allows 1 through 100 questions, validates options, retry returns same id',async()=>{
 const h=createHandler(testStore());
 const form={title:'Test',questions:[{label:'Q?',options:['A','B','C']}],isPublic:true};
 const requestId=randomUUID();
 const a=await call(h,'POST','/',{action:'create',voterId:voter,requestId,...form});
 const b=await call(h,'POST','/',{action:'create',voterId:voter,requestId,...form});
 assert.equal(a.status,201);assert.equal(a.body.id,b.body.id);
 assert.equal((await call(h,'GET','/?poll='+a.body.id)).body.poll.title,'Test');
 assert.equal((await call(h,'GET','/?catalog=1')).body.polls.length,2);
 assert.equal(validateSurvey({...form,questions:Array(100).fill(form.questions[0])}).questions.length,100);
 assert.throws(()=>validateSurvey({...form,questions:Array(101).fill(form.questions[0])}),AppError);
 assert.throws(()=>validateSurvey({...form,questions:[{label:'Q',options:['A','A','C']}]}),AppError);
 assert.throws(()=>validateSurvey({...form,questions:[{label:'Q',options:['A','B']}]}),AppError);
 assert.throws(()=>validateSurvey({...form,title:'x'.repeat(121)}),AppError);
});
test('database unavailable returns readable error, no secrets',async()=>{
 const h=createHandler({getPoll:async()=>{throw Object.assign(new Error('password=secret'),{code:'ECONNREFUSED'})}});
 const r=await call(h,'GET');assert.equal(r.status,503);assert(!JSON.stringify(r.body).includes('secret'));
});
test('percentages, zero votes and ties',()=>{
 assert.equal(percent(0,0),0);assert.equal(percentLabel(1,3),'33.3%');assert.equal(percentLabel(5,5),'100%');
 assert.equal(leaderText({total:0,options:[]}),'Hali ovoz yo‘q');
 assert.match(leaderText({total:2,options:[{label:'A',votes:1},{label:'B',votes:1}]}),/Teng natija/);
 assert.match(leaderText({total:3,options:[{label:'A',votes:2},{label:'B',votes:1}]}),/A/);
});
test('mysql store uses placeholders; duplicate and bad option mapped to HTTP errors',async()=>{
 let captured;
 const db={execute:async(sql,params)=>{captured={sql,params};return[{affectedRows:1}]}};
 const store=makeStore(async()=>db);
 await store.vote(voter,'o01-1','q01');
 assert.equal((captured.sql.match(/\?/g)||[]).length,captured.params.length);
 assert.deepEqual(captured.params,[voter,'o01-1','q01','q01']);assert(!captured.sql.includes(voter));
 db.execute=async()=>{throw Object.assign(new Error('dup'),{code:'ER_DUP_ENTRY'})};
 await assert.rejects(store.vote(voter,'o01-1','q01'),e=>e.code==='already_voted');
 db.execute=async()=>[{affectedRows:0}];
 await assert.rejects(store.vote(voter,'o01-1','q01'),e=>e.code==='invalid_option');
});
test('mysql create is transactional, all user values are placeholders, and rolls back when limit reached',async()=>{
 let committed=0,rolled=0,released=0,rowsLimit=1;const statements=[];
 const conn={
  beginTransaction:async()=>{},commit:async()=>{committed++},rollback:async()=>{rolled++},release:()=>{released++},
  execute:async(sql,params)=>{
   statements.push([sql,params]);
   assert.equal((sql.match(/\?/g)||[]).length,params.length);
   if(sql.startsWith('SELECT id FROM polls'))return [[]];
   if(sql.startsWith('SELECT request_count'))return [[{request_count:rowsLimit}]];
   return [{affectedRows:1}];
  }
 };
 const store=makeStore(async()=>({getConnection:async()=>conn}));
 const id=await store.createSurvey({title:"Namuna 'maxsus'",isPublic:false,questions:[{label:'Q',options:['A','B','C']}]},voter,randomUUID());
 assert.match(id,/^[a-z0-9-]{36}$/);assert.equal(committed,1);assert.equal(released,1);
 assert(statements.some(([sql,params])=>sql.startsWith('INSERT INTO polls')&&params.includes("Namuna 'maxsus'")));
 assert(!statements.some(([sql])=>sql.includes("Namuna 'maxsus'")));
 rowsLimit=101;
 await assert.rejects(store.createSurvey({title:'x',questions:[]},voter,randomUUID()),e=>e.code==='creation_limit');
 assert.equal(rolled,1);assert.equal(released,2);
});
