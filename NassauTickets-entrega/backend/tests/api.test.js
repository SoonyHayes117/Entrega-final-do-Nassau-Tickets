import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// As variáveis precisam existir ANTES de importar o app (os imports são executados primeiro).
vi.hoisted(() => {
  process.env.DB_FILE = ':memory:';
  process.env.IGNORE_WORKING_HOURS = 'true';
  process.env.JWT_SECRET = 'segredo-de-teste';
});

import app from '../src/app.js';

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const emitir = async (type) => (await request(app).post('/api/tickets').send({ type })).body;
const entrar = async (username, password) => (await request(app).post('/api/auth/login').send({ username, password })).body.token;
const proxima = (token, guiche) => request(app).post('/api/tickets/next').set(auth(token)).send({ guiche });
const acao = (token, id, nome) => request(app).post(`/api/tickets/${id}/${nome}`).set(auth(token));

let atendente, gestor;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 26, 10, 0, 0)); // 26/11/2026, 10h (dentro do expediente)
  atendente = await entrar('atendente', 'nassau123');
  gestor = await entrar('gestor', 'gestor123');
});
afterAll(() => vi.useRealTimers());

describe('infraestrutura e autenticação', () => {
  it('retorna health check', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
  });
  it('rejeita login inválido', async () => {
    const r = await request(app).post('/api/auth/login').send({ username: 'x', password: 'y' });
    expect(r.status).toBe(401);
  });
  it('rejeita tipo de senha inválido', async () => {
    const r = await request(app).post('/api/tickets').send({ type: 'XX' });
    expect(r.status).toBe(400);
  });
  it('exige token para chamar a próxima senha', async () => {
    const r = await request(app).post('/api/tickets/next').send({ guiche: 1 });
    expect(r.status).toBe(401);
  });
  it('relatório é só do gestor', async () => {
    expect((await request(app).get('/api/reports').set(auth(atendente))).status).toBe(403);
    expect((await request(app).get('/api/reports').set(auth(gestor))).status).toBe(200);
  });
});

describe('regras de atendimento', () => {
  it('numera as senhas no formato YYMMDD-PPSQ com sequência por tipo', async () => {
    const a = await emitir('SP'), b = await emitir('SP'), c = await emitir('SG'), d = await emitir('SG'), e = await emitir('SE');
    expect([a, b, c, d, e].map((t) => t.number)).toEqual(['261126-SP001', '261126-SP002', '261126-SG001', '261126-SG002', '261126-SE001']);
    expect(a.state).toBe('AGUARDANDO');
  });

  it('segue a alternância de prioridade SP -> SE/SG -> SP, mesmo após encerrar cada atendimento', async () => {
    const chamadas = [];
    for (let i = 0; i < 5; i++) {
      const r = await proxima(atendente, 1);
      expect(r.status).toBe(200);
      chamadas.push(r.body.number);
      expect((await acao(atendente, r.body.id, 'start')).status).toBe(200);
      expect((await acao(atendente, r.body.id, 'finish')).status).toBe(200);
    }
    expect(chamadas).toEqual(['261126-SP001', '261126-SE001', '261126-SP002', '261126-SG001', '261126-SG002']);
  });

  it('não devolve senha quando a fila está vazia', async () => {
    const r = await proxima(atendente, 1);
    expect(r.status).toBe(200);
    expect(r.body).toBeNull();
  });

  it('dois guichês chamando ao mesmo tempo recebem senhas diferentes', async () => {
    await emitir('SG'); await emitir('SG');
    const [r1, r2] = await Promise.all([proxima(atendente, 11), proxima(atendente, 12)]);
    expect(r1.body.number).not.toBe(r2.body.number);
    for (const r of [r1, r2]) { await acao(atendente, r.body.id, 'start'); await acao(atendente, r.body.id, 'finish'); }
  });

  it('um guichê não chama outra senha antes de encerrar a atual', async () => {
    await emitir('SG'); await emitir('SG');
    const primeira = await proxima(atendente, 21);
    const segunda = await proxima(atendente, 21);
    expect(segunda.status).toBe(400);
    await acao(atendente, primeira.body.id, 'start'); await acao(atendente, primeira.body.id, 'finish');
    const terceira = await proxima(atendente, 21);
    await acao(atendente, terceira.body.id, 'start'); await acao(atendente, terceira.body.id, 'finish');
  });

  it('máquina de estados: chamada, nova chamada, não comparecimento e transições inválidas', async () => {
    await emitir('SE');
    const t = (await proxima(atendente, 31)).body;
    expect(t.state).toBe('CHAMADA');
    expect((await acao(atendente, t.id, 'finish')).status).toBe(400);   // não dá para encerrar sem iniciar
    expect((await acao(atendente, t.id, 'no-show')).status).toBe(400);  // precisa da 2ª chamada antes
    expect((await acao(atendente, t.id, 'repeat')).body.state).toBe('CHAMADA_NOVAMENTE');
    expect((await acao(atendente, t.id, 'repeat')).status).toBe(400);   // só há uma "chamar novamente"
    expect((await acao(atendente, t.id, 'no-show')).body.state).toBe('NAO_COMPARECEU');
  });

  it('painel mostra no máximo as 5 últimas chamadas', async () => {
    const r = await request(app).get('/api/panel');
    expect(r.body.history.length).toBeLessThanOrEqual(5);
  });

  it('relatório do dia conta emitidas e atendidas por tipo', async () => {
    const r = await request(app).get('/api/reports?period=day').set(auth(gestor));
    expect(r.body.issued).toBeGreaterThan(0);
    expect(r.body.attended).toBeGreaterThan(0);
    expect(r.body.byType.SG.issued).toBeGreaterThanOrEqual(r.body.byType.SG.attended);
  });
});

describe('expediente das 7h às 17h', () => {
  it('descarta as senhas que sobraram e bloqueia emissão e chamada fora do horário', async () => {
    const sobra = await emitir('SG');
    process.env.IGNORE_WORKING_HOURS = 'false';
    vi.setSystemTime(new Date(2026, 10, 26, 17, 30, 0)); // 17h30

    const estado = (await request(app).get('/api/state')).body.tickets.find((t) => t.id === sobra.id);
    expect(estado.state).toBe('DESCARTADA');
    expect((await request(app).post('/api/tickets').send({ type: 'SG' })).status).toBe(400);
    expect((await proxima(atendente, 1)).status).toBe(400);

    vi.setSystemTime(new Date(2026, 10, 26, 10, 0, 0));
    process.env.IGNORE_WORKING_HOURS = 'true';
  });

  it('senhas de dias anteriores não são chamadas no dia seguinte', async () => {
    const velha = await emitir('SP'); // emitida em 26/11
    vi.setSystemTime(new Date(2026, 10, 27, 8, 0, 0)); // 27/11, 8h
    const nova = await emitir('SG');
    const tokenNovoDia = await entrar('atendente', 'nassau123'); // o token de ontem (8h) já expirou
    const chamada = (await proxima(tokenNovoDia, 1)).body;
    expect(chamada.id).toBe(nova.id);
    expect(nova.number).toBe('261127-SG001');
    const estadoVelha = (await request(app).get('/api/state')).body.tickets.find((t) => t.id === velha.id);
    expect(estadoVelha).toBeUndefined(); // o /state só devolve as senhas do dia
  });
});
