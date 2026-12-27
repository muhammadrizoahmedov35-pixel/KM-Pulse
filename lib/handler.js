/** API validation and HTTP mapping. Database access lives in store.js. */
const ID = /^[a-z0-9-]{1,36}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DEFAULT_POLL = 'km-pulse';
export class AppError extends Error {
  constructor(status, code, message) { super(message); this.status=status; this.code=code; }
}
const invalid = message => new AppError(400, 'invalid_input', message);
export function validateId(value, name) {
  if(typeof value !== 'string' || !ID.test(value)) throw invalid(name + ' noto‘g‘ri.');
  return value;
}
export function validateVoter(value) {
  if(typeof value !== 'string' || !UUID.test(value)) throw invalid('Brauzer identifikatori noto‘g‘ri.');
  return value.toLowerCase();
}
function clean(value,max,name) {
  if(typeof value !== 'string') throw invalid(name + ' matn bo‘lishi kerak.');
  const text=value.trim().replace(/\s+/g,' ');
  if(!text || text.length>max || /[\u0000-\u0008\u000e-\u001f\u007f]/.test(text)) throw invalid(name+' 1–'+max+' belgi bo‘lishi kerak.');
  return text;
}
export function validateSurvey(body) {
  const title=clean(body.title,120,'So‘rovnoma nomi');
  if(!Array.isArray(body.questions) || body.questions.length<1 || body.questions.length>100) throw invalid('1–100 ta savol kiriting.');
  const questions=body.questions.map((q,i)=>{
    if(!q || typeof q!=='object') throw invalid((i+1)+'-savol noto‘g‘ri.');
    const label=clean(q.label,240,(i+1)+'-savol');
    if(!Array.isArray(q.options)||q.options.length<3||q.options.length>5) throw invalid((i+1)+'-savolda 3–5 ta variant bo‘lsin.');
    const options=q.options.map((o,j)=>clean(o,100,(j+1)+'-variant'));
    if(new Set(options.map(o=>o.toLocaleLowerCase('uz'))).size!==options.length) throw invalid((i+1)+'-savolda bir xil variantlar bor.');
    return {label,options};
  });
  return {title,questions,isPublic:body.isPublic===true};
}
function bodyOf(req) {
  let body=req.body;
  try { if(Buffer.isBuffer(body)) body=body.toString('utf8'); if(typeof body==='string') body=JSON.parse(body); }
  catch { throw invalid('JSON ma’lumot noto‘g‘ri.'); }
  if(!body || typeof body!=='object'||Array.isArray(body)) throw invalid('So‘rov ma’lumoti yuborilmadi.');
  if(Buffer.byteLength(JSON.stringify(body),'utf8')>400000) throw new AppError(413,'too_large','So‘rov hajmi juda katta.');
  return body;
}
function queryOf(req) {
  if(req.query && typeof req.query==='object') return req.query;
  return Object.fromEntries(new URL(req.url||'/', 'http://localhost').searchParams);
}
export function createHandler(store) {
  return async function handler(req,res) {
    res.setHeader('Cache-Control','no-store, max-age=0');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    try {
      if(req.method==='GET') {
        const query=queryOf(req);
        if(query.catalog==='1') return res.status(200).json({polls:await store.listPublic()});
        const id=validateId(query.poll??DEFAULT_POLL,'So‘rovnoma ID');
        const rawVoter=req.headers?.['x-voter-id'];
        const voter=rawVoter==null?null:validateVoter(rawVoter);
        const poll=await store.getPoll(id,voter);
        if(!poll) throw new AppError(404,'not_found','So‘rovnoma topilmadi.');
        // The first-question fields also support the teacher's simple GET contract.
        return res.status(200).json({poll,question:poll.questions[0]?.label??'',options:poll.questions[0]?.options??[]});
      }
      if(req.method==='POST') {
        const body=bodyOf(req);
        const voter=validateVoter(body.voterId??body.voter_id);
        if(body.action==='create') {
          const survey=validateSurvey(body);
          const requestId=body.requestId==null?null:validateVoter(body.requestId);
          const id=await store.createSurvey(survey,voter,requestId);
          return res.status(201).json({ok:true,id});
        }
        if(body.action && body.action!=='vote') throw invalid('So‘rov turi noto‘g‘ri.');
        const optionId=validateId(body.optionId??body.option_id,'Variant ID');
        const q=body.questionId??body.question_id;
        const questionId=q==null?null:validateId(q,'Savol ID');
        await store.vote(voter,optionId,questionId);
        return res.status(201).json({ok:true});
      }
      res.setHeader('Allow','GET, POST');
      return res.status(405).json({error:'Faqat GET va POST so‘rovlari mumkin.',code:'method_not_allowed'});
    } catch(err) {
      if(err instanceof AppError) return res.status(err.status).json({error:err.message,code:err.code});
      // Never return credentials, SQL, stack traces or voter identifiers.
      console.error('KM Pulse database/service error:',err?.code||err?.name||'unknown');
      return res.status(503).json({error:'Ma’lumotlar bazasi bilan aloqa hozircha mavjud emas. Birozdan keyin qayta urinib ko‘ring.',code:'service_unavailable'});
    }
  };
}
