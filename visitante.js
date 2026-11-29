// ===== 38.1. ARMAZENAMENTO LOCAL DO VISITANTE =====
// Chave composta: nunca coincide com o UID de uma conta Firebase.
import { lerCache, salvarCache } from './offline.js';
const CHAVE = ['visitante', 'v38'];
export const lerVisitante = () => lerCache(CHAVE);
export const salvarVisitante = (estado, nome, prefs={}) => salvarCache(CHAVE, { estado, nome, prefs, nomeConfirmado:true });

export const salvarMigracaoVisitante = dados => salvarCache(CHAVE,dados);
