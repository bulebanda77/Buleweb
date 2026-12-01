// Panel de edición de BULE: eventos.

import * as D from './datos.js';
import { conContrasinal, substituirEventos } from './api.js';

const $ = (selector) => document.querySelector(selector);

let datos = null;
let editandoId = null;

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
  const form = $('#form-evento');
  const tipo = $('#f-tipo').value;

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
  boton.disabled = true;
  try {
    const gardado = await gardarEventos(novos);
    if (!gardado) return;
    pecharFormulario();
    renderEventos();
  } catch (erro) {
    estadoEventos(erro.message, true);
  } finally {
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
  } catch (erro) {
    estadoEventos(erro.message, true);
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

  $('#btn-exportar-eventos').addEventListener('click', () => {
    if (!datos) return;
    D.descargar('eventos.json', `${JSON.stringify(datos, null, 2)}\n`);
  });

  cargarTodo();
}

iniciar();
