// Constantes, utilidades de data e acceso aos datos de BULE.

export const TALLAS = ['S', 'M', 'L', 'XL', 'XXL'];

export const TIPOS = {
  concerto: { etiqueta: 'Concerto', abrev: 'CONC', cor: '#ff5b3a' },
  gravacion: { etiqueta: 'Gravación', abrev: 'GRAV', cor: '#4cc9f0' },
  ensaio: { etiqueta: 'Ensaio', abrev: 'ENSAIO', cor: '#a78bfa' },
  xunta: { etiqueta: 'Xunta', abrev: 'XUNTA', cor: '#ffd166' },
  entrevista: { etiqueta: 'Entrevista', abrev: 'ENTREV', cor: '#7ee787' },
  radio: { etiqueta: 'Radio', abrev: 'RADIO', cor: '#f78fb3' },
  fotografia: { etiqueta: 'Sesión fotográfica', abrev: 'FOTO', cor: '#f97316' },
  videoclipe: { etiqueta: 'Videoclipe', abrev: 'VÍDEO', cor: '#22d3ee' },
  tarefa: { etiqueta: 'Tarefa', abrev: 'TAREFA', cor: '#94a3b8' }
};

export const TIPOS_ACTIVIDADE = [
  'concerto',
  'gravacion',
  'ensaio',
  'xunta',
  'entrevista',
  'radio',
  'fotografia',
  'videoclipe'
];

export const ESTADOS_MATERIAL = {
  confirmado: { etiqueta: 'Confirmado', curto: 'OK', cor: '#7ee787' },
  por_confirmar: { etiqueta: 'Por confirmar', curto: '?', cor: '#ffd166' },
  non_precisa: { etiqueta: 'Non fai falta', curto: '—', cor: '#737d8e' }
};

export const ESTADOS_PROBA = {
  confirmada: { etiqueta: 'Confirmada', cor: '#7ee787' },
  por_confirmar: { etiqueta: 'Por confirmar', cor: '#ffd166' },
  sen_proba: { etiqueta: 'Sen proba', cor: '#737d8e' }
};

export const PLANTILLA_CONCERTO = [
  { tipo: 'material', nome: 'guitarras', estado: 'confirmado', nota: '', detalle: '' },
  { tipo: 'material', nome: 'baixo', estado: 'confirmado', nota: '', detalle: '' },
  { tipo: 'material', nome: 'ampli de baixo', estado: 'por_confirmar', nota: '', detalle: '' },
  { tipo: 'material', nome: 'ampli', estado: 'por_confirmar', nota: '', detalle: '' },
  { tipo: 'material', nome: 'batería', estado: 'confirmado', nota: '', detalle: '' },
  { tipo: 'aloxamento', nome: 'Aloxamento', estado: 'por_confirmar', nota: '', detalle: '' }
];

export function infoEstadoMaterial(estado, tipo = 'material') {
  const info = ESTADOS_MATERIAL[estado] || ESTADOS_MATERIAL.confirmado;
  let etiqueta = info.etiqueta;
  if (tipo === 'aloxamento' && estado === 'por_confirmar') etiqueta = 'Pendente reservar';
  if (tipo === 'material' && estado === 'confirmado') etiqueta = 'Hai que levar';
  return { ...info, etiqueta };
}

export function infoEstadoProba(estado) {
  return ESTADOS_PROBA[estado] || ESTADOS_PROBA.sen_proba;
}

const MESES = ['xaneiro', 'febreiro', 'marzo', 'abril', 'maio', 'xuño', 'xullo', 'agosto', 'setembro', 'outubro', 'novembro', 'decembro'];
const MESES_CURTOS = ['xan', 'feb', 'mar', 'abr', 'mai', 'xuñ', 'xul', 'ago', 'set', 'out', 'nov', 'dec'];
const DIAS_SEMANA = ['luns', 'martes', 'mércores', 'xoves', 'venres', 'sábado', 'domingo'];
const DIAS_SEMANA_CURTOS = ['LUN', 'MAR', 'MÉR', 'XOV', 'VEN', 'SÁB', 'DOM'];

export function infoTipo(tipo) {
  return TIPOS[tipo] || { etiqueta: tipo || 'Actividade', abrev: tipo || 'ACT', cor: '#94a3b8' };
}

export function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

/* ---------- Datas ---------- */

export function parseISO(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texto || ''))) return null;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const data = new Date(ano, mes - 1, dia);
  return Number.isNaN(data.getTime()) ? null : data;
}

export function iso(data) {
  const p = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
}

export function hoxeISO() {
  return iso(new Date());
}

export function addDias(data, dias) {
  const nova = new Date(data.getTime());
  nova.setDate(nova.getDate() + dias);
  return nova;
}

export function diasAta(fecha) {
  const alvo = parseISO(fecha);
  if (!alvo) return null;
  const hoxe = parseISO(hoxeISO());
  return Math.round((alvo - hoxe) / 86400000);
}

export function relativo(fecha) {
  const dias = diasAta(fecha);
  if (dias === null) return '';
  if (dias === 0) return 'hoxe';
  if (dias === 1) return 'mañá';
  if (dias === -1) return 'onte';
  if (dias > 1) return `en ${dias} días`;
  return `hai ${Math.abs(dias)} días`;
}

export function fmtDataLonga(fecha) {
  const data = parseISO(fecha);
  if (!data) return '';
  return `${DIAS_SEMANA[(data.getDay() + 6) % 7]}, ${data.getDate()} de ${MESES[data.getMonth()]} de ${data.getFullYear()}`;
}

export function maiuscula(texto) {
  const cadea = String(texto || '');
  return cadea ? cadea.charAt(0).toUpperCase() + cadea.slice(1) : '';
}

export function fmtDataCurta(fecha) {
  const data = parseISO(fecha);
  if (!data) return '';
  return `${data.getDate()} ${MESES_CURTOS[data.getMonth()]}`;
}

export function diaSemanaCurto(fecha) {
  const data = parseISO(fecha);
  if (!data) return '';
  return DIAS_SEMANA_CURTOS[(data.getDay() + 6) % 7];
}

export function fmtDataHora(valor) {
  if (!valor) return '';
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    const soData = parseISO(valor);
    return soData ? fmtDataLonga(valor) : '';
  }
  const horas = String(data.getHours()).padStart(2, '0');
  const minutos = String(data.getMinutes()).padStart(2, '0');
  return `${data.getDate()} de ${MESES[data.getMonth()]} de ${data.getFullYear()}, ${horas}:${minutos}`;
}

export function fmtMesAno(ano, mes) {
  return `${MESES[mes]} de ${ano}`;
}

export function nomeMesCurto(fecha) {
  const data = parseISO(fecha);
  return data ? MESES_CURTOS[data.getMonth()] : '';
}

export function diaDoMes(fecha) {
  const data = parseISO(fecha);
  return data ? data.getDate() : '';
}

export function matrizMes(ano, mes) {
  const primeiro = new Date(ano, mes, 1);
  const desprazamento = (primeiro.getDay() + 6) % 7;
  const dias = new Date(ano, mes + 1, 0).getDate();
  const celas = [];
  for (let i = 0; i < desprazamento; i += 1) celas.push(null);
  for (let dia = 1; dia <= dias; dia += 1) celas.push(iso(new Date(ano, mes, dia)));
  while (celas.length % 7 !== 0) celas.push(null);
  return celas;
}

/* ---------- Textos auxiliares ---------- */

export function lugarDe(evento) {
  const partes = [evento.lugar, evento.localidade].filter(Boolean);
  return partes.join(', ');
}

export function mapsUrl(evento) {
  if (evento.maps) return evento.maps;
  const consulta = lugarDe(evento);
  if (!consulta) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

export function aspectosDoEvento(evento) {
  return Array.isArray(evento.material) ? evento.material : [];
}

export function aspectosPendentes(evento) {
  if (evento.tipo !== 'concerto') return 0;
  let total = 0;
  aspectosDoEvento(evento).forEach((aspecto) => {
    if (aspecto.estado === 'por_confirmar') total += 1;
  });
  if (evento.tipo === 'concerto' && evento.proba && evento.proba.estado === 'por_confirmar') total += 1;
  return total;
}

export function textoProba(evento) {
  const proba = evento.proba || { hora: '', estado: 'sen_proba' };
  if (proba.estado === 'sen_proba') return 'Sen proba';
  if (proba.estado === 'por_confirmar') return 'Por confirmar';
  return proba.hora || 'Confirmada';
}

export function nomesMaterial(evento) {
  return aspectosDoEvento(evento)
    .filter((aspecto) => aspecto.estado !== 'non_precisa')
    .map((aspecto) => aspecto.nome);
}

/* ---------- Calendarios ---------- */

const HORA_RE = /^\d{2}:\d{2}$/;

function dousDixitos(n) {
  return String(n).padStart(2, '0');
}

function icsLocal(data, conHora = true) {
  const dia = `${data.getFullYear()}${dousDixitos(data.getMonth() + 1)}${dousDixitos(data.getDate())}`;
  return conHora ? `${dia}T${dousDixitos(data.getHours())}${dousDixitos(data.getMinutes())}00` : dia;
}

function dataInicio(evento) {
  const data = parseISO(evento.data);
  if (!data) return null;
  if (HORA_RE.test(evento.hora || '')) {
    const [horas, minutos] = evento.hora.split(':').map(Number);
    data.setHours(horas, minutos, 0, 0);
  }
  return data;
}

function dataFin(evento) {
  const inicio = dataInicio(evento);
  if (!inicio) return null;
  const fin = new Date(inicio.getTime());
  if (HORA_RE.test(evento.hora || '')) fin.setHours(fin.getHours() + 2);
  else fin.setDate(fin.getDate() + 1);
  return fin;
}

function escapaICS(texto) {
  return String(texto || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function descricionEvento(evento) {
  const partes = [];

  if (evento.tipo === 'concerto') {
    const proba = evento.proba || {};
    if (proba.estado === 'confirmada' && proba.hora) partes.push(`Proba de son: ${proba.hora}`);
    else if (proba.estado === 'por_confirmar') partes.push('Proba de son: por confirmar');
    else if (proba.estado === 'sen_proba') partes.push('Sen proba de son');
  }

  if (evento.notas) partes.push(evento.notas);

  const nomes = nomesMaterial(evento);
  if (nomes.length) partes.push(`Material: ${nomes.join(', ')}`);

  const aloxamento = aspectosDoEvento(evento).find((aspecto) => aspecto.tipo === 'aloxamento');
  if (aloxamento && aloxamento.estado !== 'non_precisa') {
    partes.push(`Aloxamento: ${aloxamento.detalle || 'por confirmar'}`);
  }

  return partes.join('\n');
}

export function icsTexto(evento) {
  const inicio = dataInicio(evento);
  const fin = dataFin(evento);
  if (!inicio || !fin) return '';
  const conHora = HORA_RE.test(evento.hora || '');
  const descricion = descricionEvento(evento);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BULE//Axenda//GL',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapaICS(evento.id || Date.now())}@bule`,
    `DTSTAMP:${stamp}`,
    `SUMMARY:${escapaICS(`BULE — ${evento.titulo}`)}`,
    conHora ? `DTSTART:${icsLocal(inicio)}` : `DTSTART;VALUE=DATE:${icsLocal(inicio, false)}`,
    conHora ? `DTEND:${icsLocal(fin)}` : `DTEND;VALUE=DATE:${icsLocal(fin, false)}`,
    `LOCATION:${escapaICS(lugarDe(evento))}`,
    descricion ? `DESCRIPTION:${escapaICS(descricion)}` : '',
    'END:VEVENT',
    'END:VCALENDAR'
  ]
    .filter(Boolean)
    .join('\r\n');
}

export function gcalUrl(evento) {
  const inicio = dataInicio(evento);
  const fin = dataFin(evento);
  if (!inicio || !fin) return '';
  const conHora = HORA_RE.test(evento.hora || '');
  const detalle = descricionEvento(evento);
  const parametros = new URLSearchParams({
    action: 'TEMPLATE',
    text: `BULE — ${evento.titulo}`,
    dates: `${icsLocal(inicio, conHora)}/${icsLocal(fin, conHora)}`,
    details: detalle,
    location: lugarDe(evento),
    ctz: 'Europe/Madrid'
  });
  return `https://calendar.google.com/calendar/render?${parametros.toString()}`;
}

/* ---------- Carga de datos ---------- */

export function normalizarMaterial(aspecto) {
  if (typeof aspecto === 'string') {
    const nome = aspecto.trim();
    return nome ? { tipo: 'material', nome, estado: 'confirmado', nota: '', detalle: '' } : null;
  }
  if (!aspecto || typeof aspecto !== 'object') return null;
  const nome = String(aspecto.nome || '').trim();
  if (!nome) return null;
  const tipo = aspecto.tipo === 'aloxamento' ? 'aloxamento' : 'material';
  const estado = ESTADOS_MATERIAL[aspecto.estado] ? aspecto.estado : 'confirmado';
  return {
    tipo,
    nome,
    estado,
    nota: String(aspecto.nota || ''),
    detalle: tipo === 'aloxamento' ? String(aspecto.detalle || '') : ''
  };
}

export function normalizarProba(proba) {
  const horaValida = (valor) => (/^\d{2}:\d{2}$/.test(String(valor || '')) ? String(valor) : '');
  if (typeof proba === 'string') {
    const hora = horaValida(proba);
    return { hora, estado: hora ? 'confirmada' : 'sen_proba' };
  }
  if (!proba || typeof proba !== 'object') return { hora: '', estado: 'sen_proba' };
  const hora = horaValida(proba.hora);
  const estado = ESTADOS_PROBA[proba.estado] ? proba.estado : hora ? 'confirmada' : 'sen_proba';
  return { hora, estado };
}

function normalizarPlantilla(lista) {
  const base = Array.isArray(lista) && lista.length ? lista : PLANTILLA_CONCERTO;
  const normalizada = base.map(normalizarMaterial).filter(Boolean);
  return normalizada.length ? normalizada : PLANTILLA_CONCERTO.map((aspecto) => ({ ...aspecto }));
}

export function normalizarEvento(evento) {
  const tipo = evento.tipo || 'concerto';
  return {
    id: String(evento.id || ''),
    tipo,
    titulo: String(evento.titulo || ''),
    data: String(evento.data || ''),
    hora: String(evento.hora || ''),
    lugar: String(evento.lugar || ''),
    localidade: String(evento.localidade || ''),
    maps: String(evento.maps || ''),
    proba: normalizarProba(evento.proba),
    material:
      tipo === 'concerto'
        ? (Array.isArray(evento.material) ? evento.material : []).map(normalizarMaterial).filter(Boolean)
        : [],
    notas: String(evento.notas || ''),
    feita: Boolean(evento.feita),
    relacionado: String(evento.relacionado || '')
  };
}

export function normalizar(datos) {
  const eventos = (Array.isArray(datos.eventos) ? datos.eventos : [])
    .map(normalizarEvento)
    .filter((evento) => evento.id && evento.data);
  eventos.sort((a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || ''));
  return {
    version: Number(datos.version) || 1,
    actualizado: String(datos.actualizado || ''),
    plantillaMaterial: normalizarPlantilla(datos.plantillaMaterial || datos.materialPorDefecto),
    eventos
  };
}

export async function cargarEventos() {
  const resposta = await fetch(`data/eventos.json?v=${Date.now()}`, { cache: 'no-store' });
  if (!resposta.ok) throw new Error(`Non se puido cargar a axenda (${resposta.status}).`);
  return normalizar(await resposta.json());
}

/* ---------- Descargas ---------- */

export function descargar(nome, contido, tipo = 'application/json') {
  const blob = new Blob([contido], { type: `${tipo};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const ligazon = document.createElement('a');
  ligazon.href = url;
  ligazon.download = nome;
  document.body.appendChild(ligazon);
  ligazon.click();
  ligazon.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
