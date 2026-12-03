// Panel de edición de BULE: eventos.

import * as D from './datos.js';
import { amosarAviso, conContrasinal, substituirEventos } from './api.js';
import { cargarCamisolas, TIPOS_MERCH, totalDeseño } from './merch.js';

const $ = (selector) => document.querySelector(selector);

let datos = null;
let editandoId = null;
let enviando = false;

/* ---------- Mensaxes ---------- */

function estadoEventos(mensaxe, erro = false) {
  const el = $('#estado-eventos');
  el.textContent = mensaxe;
  el.classList.toggle('erro', erro);
}

/* ---------- Carga ---------- */

async function cargarTodo() {
  try {
    datos = await D.cargarEventos();
    estadoEventos('');
    renderEventos();
  } catch (erro) {
    datos = D.normalizar({ eventos: [] });
    estadoEventos(`Non se puideron cargar os eventos: ${erro.message}`, true);
    renderEventos();
  }
}

function renderEventos() {
  if (!datos) return;
  const lista = $('#lista-eventos-admin');
  const eventos = datos.eventos;
  const pendentes = eventos.filter((evento) => evento.tipo === 'tarefa' && !evento.feita).length;

  $('#conta-eventos').textContent = `${eventos.length} ${eventos.length === 1 ? 'rexistro' : 'rexistros'} · ${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}`;

  lista.innerHTML = eventos.length
    ? eventos.map((evento) => {
        const tipo = D.infoTipo(evento.tipo);
        const pendentesEvento = D.aspectosPendentes(evento);
        const detalle = [evento.data, tipo.etiqueta, evento.hora, pendentesEvento ? `${pendentesEvento} por confirmar` : '']
          .filter(Boolean)
          .join(' · ');
        return `
          <div class="fila-admin">
            <div class="fila-admin-info">
              <strong>${D.esc(evento.titulo)}${evento.tipo === 'tarefa' && evento.feita ? ' ✓' : ''}</strong>
              <span>${D.esc(detalle)}</span>
            </div>
            <div class="fila-accions">
              <button class="mini-boton" type="button" data-editar="${D.esc(evento.id)}">Editar</button>
              <button class="mini-boton perigo" type="button" data-borrar="${D.esc(evento.id)}">Borrar</button>
            </div>
          </div>`;
      }).join('')
    : '<p class="baleiro">Non hai eventos. Preme «+ Novo» para comezar.</p>';
}

/* ---------- Material e proba ---------- */

const OPCIONS_ESTADO_MATERIAL = [
  { valor: 'confirmado', etiqueta: 'Confirmado' },
  { valor: 'por_confirmar', etiqueta: 'Por confirmar' },
  { valor: 'non_precisa', etiqueta: 'Non fai falta' }
];

function filaMaterial(aspecto = {}) {
  const tipo = aspecto.tipo === 'aloxamento' ? 'aloxamento' : 'material';
  const estado = D.ESTADOS_MATERIAL[aspecto.estado] ? aspecto.estado : 'confirmado';
  return `
    <div class="material-fila" data-tipo="${tipo}">
      <div class="material-fila-cabeza">
        <input data-campo="nome" value="${D.esc(aspecto.nome || '')}" placeholder="${tipo === 'aloxamento' ? 'Aloxamento' : 'Aspecto'}" aria-label="Nome do aspecto">
        <select data-campo="estado" aria-label="Estado do aspecto">
          ${OPCIONS_ESTADO_MATERIAL.map((opcion) => `<option value="${opcion.valor}" ${opcion.valor === estado ? 'selected' : ''}>${D.infoEstadoMaterial(opcion.valor, tipo).etiqueta}</option>`).join('')}
        </select>
        <button type="button" class="mini-boton perigo" data-borrar-material aria-label="Borrar aspecto">✕</button>
      </div>
      <input data-campo="detalle" value="${D.esc(aspecto.detalle || '')}" placeholder="Onde nos aloxamos" aria-label="Onde" ${tipo === 'aloxamento' ? '' : 'hidden'}>
      <input data-campo="nota" value="${D.esc(aspecto.nota || '')}" placeholder="Nota (opcional)" aria-label="Nota do aspecto">
    </div>`;
}

function renderEditorMaterial(aspectos) {
  $('#editor-material').innerHTML = (aspectos || []).map((aspecto) => filaMaterial(aspecto)).join('');
}

function engadirMaterial(aspecto = {}) {
  $('#editor-material').insertAdjacentHTML('beforeend', filaMaterial(aspecto));
}

function lerEditorMaterial() {
  return [...document.querySelectorAll('#editor-material .material-fila')]
    .map((fila) => {
      const tipo = fila.dataset.tipo === 'aloxamento' ? 'aloxamento' : 'material';
      return D.normalizarMaterial({
        tipo,
        nome: fila.querySelector('[data-campo="nome"]').value,
        estado: fila.querySelector('[data-campo="estado"]').value,
        nota: fila.querySelector('[data-campo="nota"]').value,
        detalle: fila.querySelector('[data-campo="detalle"]').value
      });
    })
    .filter(Boolean);
}

function usarMaterialHabitual() {
  renderEditorMaterial(datos?.plantillaMaterial?.length ? datos.plantillaMaterial : D.PLANTILLA_CONCERTO);
}

function confirmarTodoMaterial() {
  document.querySelectorAll('#editor-material select[data-campo="estado"]').forEach((select) => {
    select.value = 'confirmado';
  });
}

/* ---------- Tarefas ligadas ---------- */

function filaTarefa(tarefa = {}) {
  return `
    <div class="tarefa-fila" data-id="${D.esc(tarefa.id || '')}">
      <input data-campo="titulo" value="${D.esc(tarefa.titulo || '')}" placeholder="Que hai que facer?" aria-label="Tarefa pendente">
      <button type="button" class="mini-boton perigo" data-borrar-tarefa aria-label="Borrar tarefa">✕</button>
    </div>`;
}

function renderEditorTarefas(tarefas) {
  $('#editor-tarefas').innerHTML = (tarefas || []).map((tarefa) => filaTarefa(tarefa)).join('');
}

function engadirTarefa() {
  const contedor = $('#editor-tarefas');
  contedor.insertAdjacentHTML('beforeend', filaTarefa());
  const ultima = contedor.lastElementChild;
  if (ultima) ultima.querySelector('input').focus();
}

function lerEditorTarefas() {
  return [...document.querySelectorAll('#editor-tarefas .tarefa-fila')]
    .map((fila) => {
      const titulo = fila.querySelector('[data-campo="titulo"]').value.trim();
      if (!titulo) return null;
      return { id: fila.dataset.id || '', titulo };
    })
    .filter(Boolean);
}

function actualizarCamposTipo() {
  const tipo = $('#f-tipo').value;
  document.querySelectorAll('#form-evento [data-solo-actividade]').forEach((campo) => {
    campo.hidden = tipo === 'tarefa';
  });
  document.querySelectorAll('#form-evento [data-solo-concerto]').forEach((campo) => {
    campo.hidden = tipo !== 'concerto';
  });
}

/* ---------- Formulario de eventos ---------- */

function abrirFormulario(evento) {
  const formulario = $('#form-evento');
  editandoId = evento ? evento.id : null;
  formulario.hidden = false;

  const tipo = evento ? evento.tipo : 'concerto';
  $('#f-tipo').value = tipo;
  $('#f-titulo').value = evento ? evento.titulo : '';
  $('#f-data').value = evento ? evento.data : D.hoxeISO();
  $('#f-hora').value = evento ? evento.hora : '';
  $('#f-lugar').value = evento ? evento.lugar : '';
  $('#f-localidade').value = evento ? evento.localidade : '';
  $('#f-maps').value = evento ? evento.maps : '';
  $('#f-proba-hora').value = evento ? evento.proba?.hora || '' : '';
  $('#f-proba-estado').value = evento ? evento.proba?.estado || 'sen_proba' : 'por_confirmar';
  $('#f-notas').value = evento ? evento.notas : '';
  $('#f-feita').checked = Boolean(evento && evento.feita);

  const aspectos =
    tipo === 'concerto'
      ? evento
        ? evento.material || []
        : datos?.plantillaMaterial || D.PLANTILLA_CONCERTO
      : [];
  renderEditorMaterial(aspectos);

  const tarefasLigadas =
    evento && tipo !== 'tarefa'
      ? datos.eventos.filter(
          (item) => item.tipo === 'tarefa' && item.relacionado === evento.id && !item.feita
        )
      : [];
  renderEditorTarefas(tarefasLigadas);

  actualizarCamposTipo();
  formulario.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#f-titulo').focus({ preventScroll: true });
}

function pecharFormulario() {
  editandoId = null;
  $('#form-evento').hidden = true;
}

async function gardarEventos(novosEventos) {
  const resposta = await conContrasinal(
    (clave) => substituirEventos(novosEventos, clave),
    {
      titulo: 'Gardar cambios',
      texto: 'Introduce o contrasinal do grupo para gardar os eventos.',
      boton: 'Gardar'
    }
  );
  if (!resposta) return false;
  datos = D.normalizar(resposta.datos || { ...datos, eventos: novosEventos });
  estadoEventos('Gardado. GitHub Pages actualizarase nun minuto.');
  return true;
}

async function enviarEvento(evento) {
  evento.preventDefault();
  if (enviando) return;
  const form = $('#form-evento');
  const tipo = $('#f-tipo').value;
  const editando = Boolean(editandoId);

  const id = editandoId || (crypto.randomUUID ? crypto.randomUUID() : `ev-${Date.now()}`);
  const anterior = editandoId ? datos.eventos.find((item) => item.id === editandoId) : null;

  const novo = D.normalizarEvento({
    id,
    tipo,
    titulo: $('#f-titulo').value,
    data: $('#f-data').value,
    hora: $('#f-hora').value,
    lugar: $('#f-lugar').value,
    localidade: $('#f-localidade').value,
    maps: $('#f-maps').value,
    proba:
      tipo === 'concerto'
        ? { hora: $('#f-proba-hora').value, estado: $('#f-proba-estado').value }
        : { hora: '', estado: 'sen_proba' },
    material: tipo === 'concerto' ? lerEditorMaterial() : [],
    notas: $('#f-notas').value,
    feita: $('#f-feita').checked,
    relacionado: anterior ? anterior.relacionado : ''
  });

  if (!novo.titulo || !novo.data) {
    estadoEventos('O título e a data son obrigatorios.', true);
    return;
  }

  const tarefasForm = tipo === 'tarefa' ? [] : lerEditorTarefas();
  const idsTarefas = new Set(tarefasForm.map((tarefa) => tarefa.id).filter(Boolean));

  let novos = datos.eventos.filter((item) => {
    const pendenteLigada = item.tipo === 'tarefa' && item.relacionado === novo.id && !item.feita;
    return !(pendenteLigada && !idsTarefas.has(item.id));
  });

  const indice = novos.findIndex((item) => item.id === novo.id);
  if (indice >= 0) novos[indice] = novo;
  else novos.push(novo);

  tarefasForm.forEach((tarefa) => {
    if (tarefa.id) {
      const posicion = novos.findIndex((item) => item.id === tarefa.id);
      if (posicion >= 0) {
        novos[posicion] = { ...novos[posicion], titulo: tarefa.titulo, data: novo.data, relacionado: novo.id };
        return;
      }
    }
    novos.push(
      D.normalizarEvento({
        id:
          tarefa.id ||
          (crypto.randomUUID
            ? crypto.randomUUID()
            : `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        tipo: 'tarefa',
        titulo: tarefa.titulo,
        data: novo.data,
        relacionado: novo.id,
        feita: false
      })
    );
  });

  const boton = form.querySelector('button[type="submit"]');
  enviando = true;
  boton.disabled = true;
  try {
    const gardado = await gardarEventos(novos);
    if (!gardado) return;
    pecharFormulario();
    renderEventos();
    await amosarAviso({
      titulo: editando ? 'Cambios gardados' : 'Evento engadido',
      texto: editando
        ? `«${novo.titulo}» actualizouse correctamente.`
        : `«${novo.titulo}» engadiuse á axenda.`
    });
  } catch (erro) {
    estadoEventos(erro.message, true);
  } finally {
    enviando = false;
    boton.disabled = false;
  }
}

async function borrarEvento(id) {
  const evento = datos.eventos.find((item) => item.id === id);
  if (!evento) return;
  if (!confirm(`Borrar «${evento.titulo}»?`)) return;

  const novos = datos.eventos
    .filter((item) => item.id !== id)
    .map((item) => (item.relacionado === id ? { ...item, relacionado: '' } : item));
  try {
    const gardado = await gardarEventos(novos);
    if (!gardado) return;
    renderEventos();
    await amosarAviso({
      titulo: 'Evento borrado',
      texto: `«${evento.titulo}» borrouse da axenda.`
    });
  } catch (erro) {
    estadoEventos(erro.message, true);
  }
}

/* ---------- Copia completa ---------- */

const ESTILOS_COPIA = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 24px 16px;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background: #f4f2ee;
    color: #1d1f23;
    line-height: 1.5;
  }
  .folla { max-width: 860px; margin: 0 auto; }
  header { border-bottom: 3px solid #ff5b3a; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0 0 6px; font-size: 1.9rem; letter-spacing: -0.02em; }
  h2 { margin: 32px 0 12px; font-size: 1.35rem; border-bottom: 1px solid #d8d3ca; padding-bottom: 6px; }
  h3 { margin: 0 0 6px; font-size: 1.08rem; }
  h4 { margin: 12px 0 6px; font-size: .82rem; text-transform: uppercase; letter-spacing: .04em; color: #5c5f66; }
  p { margin: 4px 0; }
  .meta { color: #5c5f66; font-size: .9rem; }
  .resumo { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .resumo span { background: #fff; border: 1px solid #ddd8cf; border-radius: 999px; padding: 4px 10px; font-size: .85rem; }
  .evento, .produto { background: #fff; border: 1px solid #ddd8cf; border-radius: 14px; padding: 16px; margin-bottom: 12px; }
  .evento-cabeza { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 4px; }
  .tipo { display: inline-block; border-left: 4px solid var(--cor, #ff5b3a); background: #f6f3ee; border-radius: 6px; padding: 2px 10px; font-size: .78rem; font-weight: 700; }
  .data { color: #5c5f66; font-size: .88rem; }
  .lugar { font-weight: 600; }
  .notas { color: #44474d; }
  ul { margin: 6px 0 0; padding-left: 20px; }
  li { margin-bottom: 4px; }
  .estado { display: inline-block; background: #f0ede7; border-radius: 999px; padding: 1px 8px; font-size: .74rem; font-weight: 600; color: #44474d; }
  .produto { display: flex; gap: 14px; align-items: flex-start; }
  .produto-foto { width: 120px; height: 120px; object-fit: cover; border-radius: 10px; border: 1px solid #ddd8cf; background: #fff; flex: 0 0 auto; }
  .produto-info { min-width: 0; }
  .tallas { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .tallas span { background: #f0ede7; border-radius: 8px; padding: 2px 8px; font-size: .82rem; }
  .total { font-weight: 700; }
  .accions { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0 0; }
  button { font: inherit; border: 0; border-radius: 999px; padding: 10px 18px; background: #1d1f23; color: #fff; cursor: pointer; }
  button.secundario { background: #fff; color: #1d1f23; border: 1px solid #c9c3b8; }
  footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #d8d3ca; color: #6d7077; font-size: .82rem; }
  @media (max-width: 560px) {
    body { padding: 16px 12px; }
    .produto { flex-direction: column; }
    .produto-foto { width: 100%; height: 180px; }
  }
  @media print {
    body { background: #fff; padding: 0; }
    .accions { display: none; }
    .evento, .produto { break-inside: avoid; border-color: #bbb; }
  }
`;

const cacheFotosCopia = new Map();

function cargarImaxe(ruta) {
  return new Promise((resolver, rexeitar) => {
    const imaxe = new Image();
    const temporizador = setTimeout(() => {
      imaxe.onload = null;
      imaxe.onerror = null;
      rexeitar(new Error('Tempo esgotado ao cargar a foto.'));
    }, 4000);
    imaxe.onload = () => {
      clearTimeout(temporizador);
      resolver(imaxe);
    };
    imaxe.onerror = () => {
      clearTimeout(temporizador);
      rexeitar(new Error('Non se puido cargar a foto.'));
    };
    imaxe.src = ruta;
  });
}

async function miniaturaFoto(ruta) {
  const imaxe = await cargarImaxe(ruta);
  const ancho = imaxe.naturalWidth || imaxe.width || 600;
  const alto = imaxe.naturalHeight || imaxe.height || 600;
  const escala = Math.min(1, 360 / Math.max(ancho, alto));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(ancho * escala));
  canvas.height = Math.max(1, Math.round(alto * escala));
  const contexto = canvas.getContext('2d');
  contexto.fillStyle = '#ffffff';
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  contexto.drawImage(imaxe, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

async function fotoParaCopia(ruta) {
  if (!ruta) return '';
  if (cacheFotosCopia.has(ruta)) return cacheFotosCopia.get(ruta);

  let datos = '';
  try {
    if (/\.svg(?:[?#]|$)/i.test(ruta)) {
      const resposta = await fetch(ruta);
      if (resposta.ok) {
        datos = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await resposta.text())}`;
      }
    } else {
      datos = await miniaturaFoto(ruta);
    }
  } catch {
    datos = '';
  }

  cacheFotosCopia.set(ruta, datos);
  return datos;
}

function htmlMaterialCopia(evento) {
  if (evento.tipo !== 'concerto') return '';
  const aspectos = D.aspectosDoEvento(evento);
  if (!aspectos.length) return '';
  return `
    <div class="bloque">
      <h4>Material e loxística</h4>
      <ul>
        ${aspectos.map((aspecto) => {
          const estado = D.infoEstadoMaterial(aspecto.estado, aspecto.tipo);
          const extra = [aspecto.detalle, aspecto.nota].filter(Boolean).join(' · ');
          return `<li><b>${D.esc(aspecto.nome)}</b> <span class="estado">${D.esc(estado.etiqueta)}</span>${extra ? ` · ${D.esc(extra)}` : ''}</li>`;
        }).join('')}
      </ul>
    </div>`;
}

function htmlTarefasDoEvento(evento, eventos) {
  const tarefas = eventos.filter((item) => item.tipo === 'tarefa' && item.relacionado === evento.id);
  if (!tarefas.length) return '';
  return `
    <div class="bloque">
      <h4>Tarefas</h4>
      <ul>
        ${tarefas.map((tarefa) => `<li>${tarefa.feita ? '✓' : '○'} ${D.esc(tarefa.titulo)} <span class="estado">${tarefa.feita ? 'Feita' : 'Pendente'}</span></li>`).join('')}
      </ul>
    </div>`;
}

function htmlEventoCopia(evento, eventos) {
  const tipo = D.infoTipo(evento.tipo);
  const lugar = D.lugarDe(evento);
  const proba = evento.tipo === 'concerto' ? evento.proba : null;
  return `
    <article class="evento">
      <div class="evento-cabeza">
        <span class="tipo" style="--cor:${tipo.cor}">${D.esc(tipo.etiqueta)}</span>
        <span class="data">${D.esc(D.fmtDataLonga(evento.data))}${evento.hora ? ` · ${D.esc(evento.hora)}` : ''}</span>
      </div>
      <h3>${D.esc(evento.titulo)}</h3>
      ${lugar ? `<p class="lugar">${D.esc(lugar)}</p>` : ''}
      ${proba && proba.estado !== 'sen_proba' ? `<p>Proba de son: ${D.esc(D.textoProba(evento))}</p>` : ''}
      ${evento.notas ? `<p class="notas">${D.esc(evento.notas).replace(/\n/g, '<br>')}</p>` : ''}
      ${htmlMaterialCopia(evento)}
      ${htmlTarefasDoEvento(evento, eventos)}
    </article>`;
}

function htmlTarefaCopia(tarefa, eventos) {
  const relacionado = tarefa.relacionado
    ? eventos.find((item) => item.id === tarefa.relacionado)
    : null;
  return `<li>${tarefa.feita ? '✓' : '○'} <b>${D.esc(tarefa.titulo)}</b>${relacionado ? ` · ${D.esc(relacionado.titulo)}` : ''} <span class="estado">${tarefa.feita ? 'Feita' : 'Pendente'}</span>${tarefa.data ? ` · ${D.esc(D.fmtDataCurta(tarefa.data))}` : ''}</li>`;
}

function htmlProdutoCopia(produto, foto) {
  const total = totalDeseño(produto);
  return `
    <article class="produto">
      ${foto ? `<img class="produto-foto" src="${foto}" alt="${D.esc(produto.nome || 'Produto')}">` : ''}
      <div class="produto-info">
        <span class="tipo">${D.esc(TIPOS_MERCH[produto.tipo] || 'Outro')}</span>
        <h3>${D.esc(produto.nome || 'Produto sen nome')}</h3>
        ${produto.nota ? `<p class="notas">${D.esc(produto.nota)}</p>` : ''}
        ${produto.tipo === 'camisola'
          ? `<div class="tallas">${D.TALLAS.map((talla) => `<span>${talla}: <b>${Number((produto.tallas || {})[talla]) || 0}</b></span>`).join('')}</div>`
          : `<p>Cantidade: <b>${Number(produto.cantidade) || 0}</b></p>`}
        <p class="total">Total: <b>${total}</b> ud.</p>
      </div>
    </article>`;
}

function construirCopiaHtml(datosEventos, camisolas, fotos) {
  const hoxe = D.hoxeISO();
  const eventos = datosEventos.eventos;
  const actividades = eventos.filter((evento) => evento.tipo !== 'tarefa');
  const proximos = actividades.filter((evento) => evento.data >= hoxe);
  const pasados = actividades.filter((evento) => evento.data < hoxe).slice().reverse();
  const tarefas = eventos.filter((evento) => evento.tipo === 'tarefa');
  const pendentes = tarefas.filter((tarefa) => !tarefa.feita);
  const feitas = tarefas.filter((tarefa) => tarefa.feita);
  const totalMerch = camisolas.desenos.reduce((suma, produto) => suma + totalDeseño(produto), 0);
  const xerado = new Date().toISOString();
  const copia = {
    version: datosEventos.version,
    xerado,
    actualizado: datosEventos.actualizado,
    plantillaMaterial: datosEventos.plantillaMaterial,
    eventos,
    camisolas
  };
  const json = JSON.stringify(copia, null, 2).replace(/</g, '\\u003c');

  const seccion = (titulo, contido, baleiro) =>
    `<section><h2>${D.esc(titulo)}</h2>${contido || `<p class="meta">${D.esc(baleiro)}</p>`}</section>`;

  return `<!doctype html>
<html lang="gl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>BULE — copia completa ${D.esc(hoxe)}</title>
  <style>${ESTILOS_COPIA}</style>
</head>
<body>
  <div class="folla">
    <header>
      <h1>BULE — copia completa</h1>
      <p class="meta">Xerada o ${D.esc(D.fmtDataHora(xerado))} · Última actualización dos datos: ${D.esc(datosEventos.actualizado || 'sen data')}</p>
      <div class="resumo">
        <span>${proximos.length} próximos</span>
        <span>${pasados.length} pasados</span>
        <span>${tarefas.length} tarefas</span>
        <span>${camisolas.desenos.length} produtos</span>
        <span>${totalMerch} unidades</span>
      </div>
      <div class="accions">
        <button type="button" id="imprimir">Imprimir / Gardar como PDF</button>
        <button type="button" class="secundario" id="descargar-json">Descargar datos JSON</button>
      </div>
    </header>

    ${seccion('Próximos eventos', proximos.map((evento) => htmlEventoCopia(evento, eventos)).join(''), 'Non hai eventos por diante.')}
    ${seccion('Cousas que pasaron', pasados.map((evento) => htmlEventoCopia(evento, eventos)).join(''), 'Aínda non hai eventos pasados.')}
    ${seccion('Tarefas pendentes', pendentes.length ? `<ul class="tarefas">${pendentes.map((tarefa) => htmlTarefaCopia(tarefa, eventos)).join('')}</ul>` : '', 'Non queda nada pendente.')}
    ${feitas.length ? seccion('Tarefas feitas', `<ul class="tarefas">${feitas.map((tarefa) => htmlTarefaCopia(tarefa, eventos)).join('')}</ul>`) : ''}
    ${seccion('Mercadoría', camisolas.desenos.length ? camisolas.desenos.map((produto) => htmlProdutoCopia(produto, fotos.get(produto.foto) || '')).join('') : '', 'Non hai produtos rexistrados.')}
    ${seccion('Material habitual dos concertos', datosEventos.plantillaMaterial.length ? `<ul>${datosEventos.plantillaMaterial.map((aspecto) => {
      const estado = D.infoEstadoMaterial(aspecto.estado, aspecto.tipo);
      return `<li><b>${D.esc(aspecto.nome)}</b> <span class="estado">${D.esc(estado.etiqueta)}</span></li>`;
    }).join('')}</ul>` : '', 'Sen material habitual.')}

    <footer>
      <p>BULE · axenda do grupo. Copia xerada desde o panel de edición.</p>
      <p>Este ficheiro pódese abrir sen conexión. O botón «Descargar datos JSON» garda os datos para unha restauración técnica.</p>
    </footer>
  </div>
  <script type="application/json" id="datos-bule">${json}</script>
  <script>
    document.getElementById('imprimir').addEventListener('click', function () { window.print(); });
    document.getElementById('descargar-json').addEventListener('click', function () {
      var texto = document.getElementById('datos-bule').textContent;
      var blob = new Blob([texto], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'bule-datos-${hoxe}.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    });
  </script>
</body>
</html>`;
}

async function exportarCopiaCompleta() {
  const boton = $('#btn-exportar-copia');
  const estado = $('#estado-copia');
  boton.disabled = true;
  estado.classList.remove('erro');
  estado.textContent = 'Xerando a copia…';

  try {
    const [datosEventos, camisolas] = await Promise.all([
      datos ? Promise.resolve(datos) : D.cargarEventos(),
      cargarCamisolas()
    ]);
    const rutas = [...new Set(camisolas.desenos.map((produto) => produto.foto).filter(Boolean))];
    const fotos = new Map();
    await Promise.all(
      rutas.map(async (ruta) => {
        fotos.set(ruta, await fotoParaCopia(ruta));
      })
    );

    const html = construirCopiaHtml(datosEventos, camisolas, fotos);
    D.descargar(`bule-copia-${D.hoxeISO()}.html`, html, 'text/html');
    estado.textContent = 'Copia descargada.';
  } catch (erro) {
    estado.textContent = `Non se puido xerar a copia: ${erro.message}`;
    estado.classList.add('erro');
  } finally {
    boton.disabled = false;
  }
}

/* ---------- Eventos da interface ---------- */

function iniciar() {
  $('#btn-novo').addEventListener('click', () => abrirFormulario(null));
  $('#btn-cancelar').addEventListener('click', pecharFormulario);
  $('#f-tipo').addEventListener('change', () => {
    actualizarCamposTipo();
    if (!editandoId && $('#f-tipo').value === 'concerto' && !document.querySelectorAll('#editor-material .material-fila').length) {
      renderEditorMaterial(datos?.plantillaMaterial || D.PLANTILLA_CONCERTO);
      $('#f-proba-estado').value = 'por_confirmar';
    }
  });
  $('#form-evento').addEventListener('submit', enviarEvento);

  $('#btn-engadir-material').addEventListener('click', () => engadirMaterial({ tipo: 'material' }));
  $('#btn-engadir-aloxamento').addEventListener('click', () => {
    const existente = document.querySelector('#editor-material .material-fila[data-tipo="aloxamento"]');
    if (existente) {
      existente.querySelector('[data-campo="nome"]').focus();
      return;
    }
    engadirMaterial({ tipo: 'aloxamento', nome: 'Aloxamento', estado: 'por_confirmar' });
  });
  $('#btn-material-habitual').addEventListener('click', usarMaterialHabitual);
  $('#btn-confirmar-todo').addEventListener('click', confirmarTodoMaterial);

  $('#editor-material').addEventListener('click', (evento) => {
    const borrar = evento.target.closest('[data-borrar-material]');
    if (borrar) borrar.closest('.material-fila').remove();
  });

  $('#btn-engadir-tarefa').addEventListener('click', engadirTarefa);

  $('#editor-tarefas').addEventListener('click', (evento) => {
    const borrar = evento.target.closest('[data-borrar-tarefa]');
    if (borrar) borrar.closest('.tarefa-fila').remove();
  });

  $('#lista-eventos-admin').addEventListener('click', (evento) => {
    const editar = evento.target.closest('[data-editar]');
    if (editar) {
      const encontrado = datos.eventos.find((item) => item.id === editar.dataset.editar);
      if (encontrado) abrirFormulario(encontrado);
      return;
    }
    const borrar = evento.target.closest('[data-borrar]');
    if (borrar) borrarEvento(borrar.dataset.borrar);
  });

  $('#btn-exportar-copia').addEventListener('click', exportarCopiaCompleta);

  $('#btn-exportar-eventos').addEventListener('click', () => {
    if (!datos) return;
    D.descargar('eventos.json', `${JSON.stringify(datos, null, 2)}\n`);
  });

  $('#btn-exportar-camisolas').addEventListener('click', async () => {
    const boton = $('#btn-exportar-camisolas');
    const estado = $('#estado-copia');
    boton.disabled = true;
    estado.classList.remove('erro');
    estado.textContent = 'Descargando mercadoría…';
    try {
      const camisolas = await cargarCamisolas();
      D.descargar('camisolas.json', `${JSON.stringify(camisolas, null, 2)}\n`);
      estado.textContent = 'Mercadoría descargada.';
    } catch (erro) {
      estado.textContent = `Non se puido descargar a mercadoría: ${erro.message}`;
      estado.classList.add('erro');
    } finally {
      boton.disabled = false;
    }
  });

  cargarTodo();
}

iniciar();
