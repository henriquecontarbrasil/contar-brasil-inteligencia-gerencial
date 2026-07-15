import type {ImportRecord} from './types';
const BASE=import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
export async function listImports(){const r=await fetch(`${BASE}/api/imports`);if(!r.ok)throw new Error('Não foi possível carregar as importações.');return r.json() as Promise<ImportRecord[]>}
export async function uploadFiles(files:File[]){const body=new FormData();files.forEach(f=>body.append('files',f));const r=await fetch(`${BASE}/api/imports`,{method:'POST',body});if(!r.ok){const e=await r.json().catch(()=>({detail:'Falha na importação.'}));throw new Error(e.detail)}return (await r.json()).imports as ImportRecord[]}
export async function consolidate(id:number){const r=await fetch(`${BASE}/api/imports/${id}/consolidate`,{method:'POST'});if(!r.ok){const e=await r.json();throw new Error(e.detail)}return r.json() as Promise<ImportRecord>}
