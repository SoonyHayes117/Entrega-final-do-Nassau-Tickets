import { useEffect, useState } from 'react';
const API = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const NOMES = { SP: 'prioritária', SG: 'geral', SE: 'exames' };
const token = () => JSON.parse(sessionStorage.getItem('nassauTickets:sessao') || 'null')?.token;
const map = (t) => t ? ({ ...t, id: t.id, guiche: t.guiche, atendente: t.attendant_id, numero: t.number, tipo: t.type, estado: t.state, emitidaEm: t.issued_at, chamadas: [], iniciadoEm: t.started_at, finalizadoEm: t.finished_at }) : t;
async function request(path, options = {}) { const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }; if (token()) headers.Authorization = `Bearer ${token()}`; const r = await fetch(`${API}${path}`, { ...options, headers }); const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.error || 'Não foi possível atualizar o sistema.'); return data; }
export const modoDemo = () => localStorage.getItem('nassauTickets:demo') === '1';
export const dentroDoExpediente = () => true;
export const ler = async () => { const data = await request('/state'); return { tickets: data.tickets.map(map) }; };
export const emitir = async (tipo) => map(await request('/tickets', { method: 'POST', body: JSON.stringify({ type: tipo }) }));
export const chamarProxima = async (guiche) => map(await request('/tickets/next', { method: 'POST', body: JSON.stringify({ guiche }) }));
async function action(numero, name) { const s = await ler(); const t = s.tickets.find(x => x.numero === numero); if (!t) throw new Error('Senha não encontrada.'); return map(await request(`/tickets/${t.id}/${name}`, { method: 'POST' })); }
export const chamarNovamente = (numero) => action(numero, 'repeat');
export const iniciar = (numero) => action(numero, 'start');
export const encerrar = (numero) => action(numero, 'finish');
export const naoCompareceu = (numero) => action(numero, 'no-show');
export const atendimentoDoGuiche = (s, guiche) => s.tickets.find(t => t.guiche === guiche && ['CHAMADA','CHAMADA_NOVAMENTE','EM_ATENDIMENTO'].includes(t.estado));
export const fila = (s, tipo) => s.tickets.filter(t => t.tipo === tipo && t.estado === 'AGUARDANDO');
export const aguardando = (s, tipo) => fila(s, tipo).length;
export const ultimasChamadas = (s) => s.tickets.filter(t => t.last_call_at).sort((a,b) => new Date(b.last_call_at || b.emitidaEm) - new Date(a.last_call_at || a.emitidaEm)).slice(0,5);
export const anuncio = (t, ultima) => `${ultima ? 'Última chamada. ' : ''}Senha ${NOMES[t.tipo]} ${Number(t.numero.slice(-3))}, guichê ${t.guiche}.`;
export function falar(texto) { if (!('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(texto); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u); }
export function useFila() { const [s,setS] = useState({ tickets: [] }); const [erro,setErro] = useState(false); useEffect(() => { let active = true; const refresh = async () => { try { const next = await ler(); if(active){setS(next);setErro(false);} } catch { if(active)setErro(true); } }; refresh(); const timer = setInterval(refresh, 3000); return () => { active=false; clearInterval(timer); }; }, []); return { s, erro }; }
export async function login(usuario, senha) { return request('/auth/login', { method: 'POST', body: JSON.stringify({ username: usuario, password: senha }) }); }
