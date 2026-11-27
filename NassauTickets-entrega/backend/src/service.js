import db, { transaction } from './db.js';
const TYPES = ['SP','SG','SE'];
const STATES = ['EMITIDA','AGUARDANDO','CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO','ATENDIDA','NAO_COMPARECEU','DESCARTADA'];
const now = () => new Date().toISOString();
const day = () => { const d = new Date(); return String(d.getFullYear()).slice(-2)+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'); };
// IGNORE_WORKING_HOURS=true libera o sistema fora das 7h-17h (útil para demonstração/testes).
const inHours = () => { if (process.env.IGNORE_WORKING_HOURS === 'true') return true; const h = new Date().getHours(); return h >= 7 && h < 17; };
export function issue(type) { if (!TYPES.includes(type)) throw new Error('Tipo de senha inválido.'); if (!inHours()) throw new Error('Fora do expediente. O atendimento funciona das 7h às 17h.'); return transaction(() => { const d=day(), c=db.prepare('SELECT value FROM counters WHERE day=? AND type=?').get(d,type)?.value||0; const seq=c+1; db.prepare('INSERT INTO counters(day,type,value) VALUES (?,?,?) ON CONFLICT(day,type) DO UPDATE SET value=excluded.value').run(d,type,seq); const number=`${d}-${type}${String(seq).padStart(3,'0')}`, t=now(); const r=db.prepare('INSERT INTO tickets(number,type,state,issued_at) VALUES (?,?,?,?)').run(number,type,'EMITIDA',t); db.prepare('INSERT INTO state_history(ticket_id,state,changed_at) VALUES (?,?,?)').run(r.lastInsertRowid,'EMITIDA',t); db.prepare('INSERT INTO state_history(ticket_id,state,changed_at) VALUES (?,?,?)').run(r.lastInsertRowid,'AGUARDANDO',t); db.prepare('UPDATE tickets SET state=? WHERE id=?').run('AGUARDANDO',r.lastInsertRowid); return getTicket(r.lastInsertRowid); })(); }
// Alternância SP -> (SE|SG) -> SP. A "última" é a última senha chamada HOJE, mesmo que já esteja encerrada.
function nextType() {
  const today = day();
  const last = db.prepare("SELECT type FROM tickets WHERE last_call_at IS NOT NULL AND substr(number,1,6)=? ORDER BY last_call_at DESC, id DESC LIMIT 1").get(today)?.type;
  const order = last === 'SP' ? ['SE','SG','SP'] : last === 'SE' ? ['SP','SG','SE'] : ['SP','SE','SG'];
  return order.find(type => db.prepare("SELECT 1 FROM tickets WHERE type=? AND state='AGUARDANDO' AND substr(number,1,6)=? LIMIT 1").get(type, today));
}
export function callNext(userId, guiche) { discardStale(); if (!inHours()) throw new Error('Fora do expediente.'); return transaction(() => { if(db.prepare("SELECT 1 FROM tickets WHERE guiche=? AND state IN ('CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO')").get(guiche)) throw new Error('Encerre o atendimento atual antes de chamar outra senha.'); const type=nextType(); if(!type) return null; const ticket=db.prepare("SELECT * FROM tickets WHERE type=? AND state='AGUARDANDO' AND substr(number,1,6)=? ORDER BY id LIMIT 1").get(type, day()); const t=now(), n=db.prepare('SELECT COUNT(*) AS n FROM calls WHERE ticket_id=?').get(ticket.id).n+1; db.prepare("UPDATE tickets SET state='CHAMADA',guiche=?,attendant_id=?,last_call_at=? WHERE id=?").run(guiche,userId,t,ticket.id); db.prepare('INSERT INTO calls(ticket_id,attendant_id,guiche,call_number,called_at) VALUES (?,?,?,?,?)').run(ticket.id,userId,guiche,n,t); db.prepare('INSERT INTO state_history(ticket_id,state,changed_at,attendant_id) VALUES (?,?,?,?)').run(ticket.id,'CHAMADA',t,userId); return getTicket(ticket.id); })(); }
function transition(id, from, to, userId, extra={}) { return transaction(() => { const t=db.prepare('SELECT * FROM tickets WHERE id=?').get(id); if(!t || !from.includes(t.state)) throw new Error('Essa transição não é permitida para o estado atual.'); const at=now(); if(to==='CHAMADA_NOVAMENTE'){ const n=db.prepare('SELECT COUNT(*) AS n FROM calls WHERE ticket_id=?').get(id).n+1; db.prepare('INSERT INTO calls(ticket_id,attendant_id,guiche,call_number,called_at) VALUES (?,?,?,?,?)').run(id,userId,t.guiche,n,at); db.prepare('UPDATE tickets SET state=?,last_call_at=? WHERE id=?').run(to,at,id); } else if(to==='EM_ATENDIMENTO') db.prepare('UPDATE tickets SET state=?,started_at=? WHERE id=?').run(to,at,id); else if(to==='ATENDIDA') db.prepare('UPDATE tickets SET state=?,finished_at=? WHERE id=?').run(to,at,id); else db.prepare('UPDATE tickets SET state=? WHERE id=?').run(to,id); db.prepare('INSERT INTO state_history(ticket_id,state,changed_at,attendant_id) VALUES (?,?,?,?)').run(id,to,at,userId); return getTicket(id); })(); }
export const repeat=(id,u)=>transition(id,['CHAMADA'],'CHAMADA_NOVAMENTE',u);
export const start=(id,u)=>transition(id,['CHAMADA','CHAMADA_NOVAMENTE'],'EM_ATENDIMENTO',u);
export const finish=(id,u)=>transition(id,['EM_ATENDIMENTO'],'ATENDIDA',u);
export const noShow=(id,u)=>transition(id,['CHAMADA_NOVAMENTE'],'NAO_COMPARECEU',u);
export function getTicket(id){ return db.prepare('SELECT * FROM tickets WHERE id=?').get(id); }
export function state(){ discardStale(); const tickets=db.prepare('SELECT * FROM tickets WHERE substr(number,1,6)=? ORDER BY id').all(day()); return {tickets}; }
export function panel(){ return {current: db.prepare("SELECT t.* FROM tickets t WHERE t.state IN ('CHAMADA','CHAMADA_NOVAMENTE') ORDER BY t.last_call_at DESC LIMIT 1").get()||null, history: db.prepare('SELECT t.* FROM tickets t WHERE t.last_call_at IS NOT NULL ORDER BY t.last_call_at DESC LIMIT 5').all()}; }
export function report(period='day'){ const prefix=period==='month'?new Date().toISOString().slice(0,7):new Date().toISOString().slice(0,10); const where=period==='month'?"issued_at LIKE ?":"issued_at LIKE ?"; const p=period==='month'?`${prefix}%`:`${prefix}%`; const tickets=db.prepare(`SELECT * FROM tickets WHERE ${where} ORDER BY issued_at`).all(p); const byType=Object.fromEntries(TYPES.map(x=>[x,{issued:tickets.filter(t=>t.type===x).length,attended:tickets.filter(t=>t.type===x&&t.state==='ATENDIDA').length}])); const attended=tickets.filter(t=>t.state==='ATENDIDA'); const avg=attended.length?attended.reduce((a,t)=>a+(new Date(t.finished_at)-new Date(t.started_at)),0)/attended.length/60000:0; const audit=tickets.map(t=>({...t,calls:db.prepare('SELECT * FROM calls WHERE ticket_id=? ORDER BY call_number').all(t.id)})); return {period,issued:tickets.length,attended:attended.length,byType,averageMinutes:Number(avg.toFixed(2)),audit}; }
// Regra: ao fim do expediente (ou na virada do dia) as senhas que ainda aguardam são descartadas.
export function discardStale() {
  return transaction(() => {
    const today = day(), t = now(), closed = inHours() ? 0 : 1;
    const stale = db.prepare("SELECT id FROM tickets WHERE state='AGUARDANDO' AND (substr(number,1,6) <> ? OR ? = 1)").all(today, closed);
    for (const { id } of stale) {
      db.prepare("UPDATE tickets SET state='DESCARTADA', discarded_at=? WHERE id=?").run(t, id);
      db.prepare('INSERT INTO state_history(ticket_id,state,changed_at) VALUES (?,?,?)').run(id, 'DESCARTADA', t);
    }
    return stale.length;
  })();
}
export const closeWaiting = discardStale;
export { STATES, inHours };
