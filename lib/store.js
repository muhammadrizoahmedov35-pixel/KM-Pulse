/** Parameterized SQL using mysql2/promise. Cloud credentials remain server-side. */
import { randomUUID,createHash } from 'node:crypto';
import { AppError } from './handler.js';
let poolPromise;
async function getPool(){
  if(!poolPromise) {
    poolPromise=(async()=>{
      const {TIDB_HOST:host,TIDB_USER:user,TIDB_PASSWORD:password,TIDB_DATABASE:database,TIDB_PORT:port,TIDB_CA:ca}=process.env;
      if(!host||!user||!password||!database) throw new AppError(503,'database_not_configured','TiDB server sozlamalari hali to‘ldirilmagan.');
      const module=await import('mysql2/promise');
      const mysql=module.default??module;
      return mysql.createPool({host,user,password,database,port:Number(port||4000),charset:'utf8mb4',
        ssl:{rejectUnauthorized:true,minVersion:'TLSv1.2',...(ca?{ca:ca.replace(/\\n/g,'\n')}:{})},
        connectTimeout:7000,waitForConnections:true,connectionLimit:3,queueLimit:20,enableKeepAlive:true,timezone:'Z'});
    })();
    poolPromise.catch(()=>{poolPromise=undefined;});
  }
  return poolPromise;
}
export function makeStore(pool=getPool){
  return {
    async listPublic(){
      const db=await pool();
      const [rows]=await db.execute(
        'SELECT p.id,p.title,p.created_at,COUNT(q.id) AS question_count FROM polls p JOIN questions q ON p.id=q.poll_id WHERE p.is_public=? GROUP BY p.id,p.title,p.created_at ORDER BY (p.id = ?) DESC,p.created_at DESC LIMIT 40',
        [1,'km-pulse']);
      return rows.map(r=>({id:r.id,title:r.title,questionCount:Number(r.question_count)}));
    },
    async getPoll(id,voter){
      const db=await pool();
      const [meta]=await db.execute('SELECT id,title FROM polls WHERE id=?',[id]);
      if(!meta.length) return null;
      const [rows]=await db.execute(
       'SELECT q.id AS question_id,q.label AS question_label,q.sort_order AS question_position,o.id AS option_id,o.label AS option_label,o.sort_order AS option_position,COUNT(v.id) AS vote_count,MAX(CASE WHEN v.voter_id=? THEN 1 ELSE 0 END) AS chosen FROM questions q JOIN poll_options o ON o.question_id=q.id LEFT JOIN votes v ON v.option_id=o.id AND v.question_id=q.id WHERE q.poll_id=? GROUP BY q.id,q.label,q.sort_order,o.id,o.label,o.sort_order ORDER BY q.sort_order,o.sort_order',
       [voter,id]);
      const map=new Map();
      for(const row of rows){
        if(!map.has(row.question_id)) map.set(row.question_id,{id:row.question_id,label:row.question_label,position:Number(row.question_position),answeredOptionId:null,options:[]});
        const q=map.get(row.question_id);
        q.options.push({id:row.option_id,label:row.option_label,votes:Number(row.vote_count)});
        if(Number(row.chosen)===1)q.answeredOptionId=row.option_id;
      }
      const questions=[...map.values()];
      for(const q of questions)q.total=q.options.reduce((acc,o)=>acc+o.votes,0);
      return {id:meta[0].id,title:meta[0].title,questions};
    },
    async vote(voter,optionId,questionId){
      const db=await pool();
      try{
        // SELECT proves the option belongs to the requested question in the same statement.
        const [r]=await db.execute('INSERT INTO votes(question_id,option_id,voter_id) SELECT question_id,id,? FROM poll_options WHERE id=? AND (? IS NULL OR question_id=?)',[voter,optionId,questionId,questionId]);
        if(r.affectedRows!==1)throw new AppError(400,'invalid_option','Bu javob varianti mavjud emas.');
      }catch(e){
        if(e?.code==='ER_DUP_ENTRY'||e?.errno===1062)throw new AppError(409,'already_voted','Bu savolga avval ovoz bergansiz.');
        throw e;
      }
    },
    async createSurvey(form,voter,requestId=null){
      const db=await pool();
      // Stable across a retry after a lost network response.
      const hash=requestId?createHash('sha256').update(voter+'|'+requestId).digest('hex').slice(0,32):null;
      const id=hash?[hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20)].join('-'):randomUUID();
      const conn=await db.getConnection();
      const day=new Date().toISOString().slice(0,10);
      try{
        await conn.beginTransaction();
        const [previous]=await conn.execute('SELECT id FROM polls WHERE id=?',[id]);
        if(previous.length){await conn.commit();return id;}
        // These limits reduce accidental/unbounded public creation. They are not identity proof.
        for(const [scope,limit] of [['global',100],['voter:'+voter,3]]){
          await conn.execute('INSERT INTO creation_limits(scope,day_bucket,request_count) VALUES (?,?,?) ON DUPLICATE KEY UPDATE request_count=request_count+1',[scope,day,1]);
          const [rows]=await conn.execute('SELECT request_count FROM creation_limits WHERE scope=? AND day_bucket=?',[scope,day]);
          if(Number(rows[0]?.request_count)>limit)throw new AppError(429,'creation_limit','Bugungi so‘rovnoma yaratish limiti tugadi.');
        }
        const questions=[],options=[];
        for(const [i,q] of form.questions.entries()){
          const qid=randomUUID();
          questions.push([qid,id,i+1,q.label]);
          for(const [j,o] of q.options.entries())options.push([randomUUID(),qid,j+1,o]);
        }
        await conn.execute('INSERT INTO polls(id,title,is_public) VALUES (?,?,?)',[id,form.title,form.isPublic?1:0]);
        const insert=async(table,cols,data)=>{
          // Table and column names are hard-coded below. Only placeholder count is generated.
          for(let i=0;i<data.length;i+=100){
            const chunk=data.slice(i,i+100);
            const placeholders=chunk.map(()=>'(?,?,?,?)').join(',');
            await conn.execute('INSERT INTO '+table+'('+cols+') VALUES '+placeholders,chunk.flat());
          }
        };
        await insert('questions','id,poll_id,sort_order,label',questions);
        await insert('poll_options','id,question_id,sort_order,label',options);
        await conn.commit();
        return id;
      }catch(e){
        try{await conn.rollback();}catch{}
        if(requestId&&(e?.code==='ER_DUP_ENTRY'||e?.errno===1062)){
          const [previous]=await conn.execute('SELECT id FROM polls WHERE id=?',[id]);
          if(previous.length)return id;
        }
        throw e;
      }finally{conn.release();}
    }
  };
}
