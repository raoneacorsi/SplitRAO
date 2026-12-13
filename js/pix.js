import QRCode from './pix-qr.js';
// 01. Validação de formato (não verifica titularidade bancária).
export function normalizarPix(tipo, chave, nome, cidade) {
  chave=String(chave).trim();
  if(tipo==='cpf'||tipo==='cnpj') chave=chave.replace(/[.\/\-\s]/g,'');
  if(tipo==='telefone') chave=chave.replace(/[()\-\s]/g,'');
  if(tipo==='email'||tipo==='aleatoria') chave=chave.toLowerCase();
  const formatos={cpf:/^\d{11}$/,cnpj:/^\d{14}$/,telefone:/^\+55\d{10,11}$/,email:/^[!-~]+@[a-z0-9.-]+\.[a-z]{2,}$/i,aleatoria:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i};
  const limpar=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 .'-]/g,'').trim();
  nome=limpar(nome); cidade=limpar(cidade);
  if(!formatos[tipo]?.test(chave)||chave.length>77||!nome||nome.length>25||!cidade||cidade.length>15) throw Error('pix-format');
  return {tipo,chave,nome,cidade};
}
// 02. BR Code estático, TLV ASCII e CRC16-CCITT-FALSE.
export function crcPix(s){let crc=0xffff;for(const c of s){crc^=c.charCodeAt(0)<<8;for(let i=0;i<8;i++)crc=((crc&0x8000)?(crc<<1)^0x1021:crc<<1)&0xffff;}return crc.toString(16).toUpperCase().padStart(4,'0');}
export function payloadPix(dados, valor){
 const p=normalizarPix(dados.tipo,dados.chave,dados.nome,dados.cidade);
 const centavos=Math.round(Number(valor)*100);if(!Number.isSafeInteger(centavos)||centavos<=0||centavos>999999999999)throw Error('pix-value');
 const tlv=(id,v)=>{if(v.length>99)throw Error('pix-length');return id+String(v.length).padStart(2,'0')+v;};
 const s=tlv('00','01')+tlv('26',tlv('00','br.gov.bcb.pix')+tlv('01',p.chave))+tlv('52','0000')+tlv('53','986')+tlv('54',(centavos/100).toFixed(2))+tlv('58','BR')+tlv('59',p.nome)+tlv('60',p.cidade)+tlv('62',tlv('05','***'))+'6304';return s+crcPix(s);
}
// 03. QR local, margem de quatro módulos, sem serviços externos.
export function matrizPix(payload){const qr=new QRCode(-1,1);qr.addData(payload);qr.make();return qr.modules;}
export function desenharPix(payload){const m=matrizPix(payload),n=m.length+8;const canvas=document.createElement('canvas');canvas.width=canvas.height=n*5;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#000';m.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+4)*5,(y+4)*5,5,5);}));canvas.className='pix-qr';return canvas;}
