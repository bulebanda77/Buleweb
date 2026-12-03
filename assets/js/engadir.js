// Alta e edición rápida de eventos desde a web pública.

import * as D from './datos.js';
import { amosarAviso, conContrasinal, crearEvento, editarEvento } from './api.js';

let enviando = false;

const OPCIONS_ESTADO = [
  { valor: 'confirmado', etiqueta: 'Confirmado' },
  { valor: 'por_confirmar', etiqueta: 'Por confirmar' },
  { valor: 'non_precisa', etiqueta: 'Non fai falta' }
];

/* ---------- Material ---------- */

function filaAspecto(aspecto = {}) {
  const tipo = aspecto.tipo === 'aloxamento' ? 'aloxamento' : 'material';
  const estado = D.ESTADOS_MATERIAL[aspecto.estado] ? aspecto.estado : 'confirmado';
  return `
    <div class="material-fila" data-tipo="${tipo}">
      <div class="material-fila-cabeza">
        <input data-campo="nome" value="${D.esc(aspecto.nome || '')}" placeholder="${tipo === 'aloxamento' ? 'Aloxamento' : 'Aspecto'}" aria-label="Nome do aspecto">
        <select data-campo="estado" aria-label="Estado do aspecto">
          ${OPCIONS_ESTADO.map((opcion) => `<option value="${opcion.valor}" ${opcion.valor === estado ? 'selected' : ''}>${D.infoEstadoMaterial(opcion.valor, tipo).etiqueta}</option>`).join('')}
        </select>
        <button type="button" class="mini-boton perigo" data-borrar-aspecto aria-label="Borrar aspecto">✕</button>
      </div>
      <input data-campo="detalle" value="${D.esc(aspecto.detalle || '')}" placeholder="Onde nos aloxamos" aria-label="Onde" ${tipo === 'aloxamento' ? '' : 'hidden'}>
      <input data-campo="nota" value="${D.esc(aspecto.nota || '')}" placeholder="Nota (opcional)" aria-label="Nota do aspecto">
    </div>`;
}

function lerMaterial(contedor) {
  return [...contedor.querySelectorAll('#e-material .material-fila')]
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

function actualizarResumo(contedor) {
  const resumo = contedor.querySelector('#e-material-resumo');
  if (!resumo) return;
  const total = contedor.querySelectorAll('#e-material .material-fila').length;
  resumo.textContent = `${total} ${total === 1 ? 'aspecto' : 'aspectos'}`;
}

/* ---------- Tarefas ligadas ---------- */

function filaTarefa(tarefa = {}) {
  return `
    <div class="tarefa-fila" data-id="${D.esc(tarefa.id || '')}">
      <input data-campo="titulo" value="${D.esc(tarefa.titulo || '')}" placeholder="Que hai que facer?" aria-label="Tarefa pendente">
      <button type="button" class="mini-boton perigo" data-borrar-tarefa aria-label="Borrar tarefa">✕</button>
    </div>`;
}

function lerTarefas(contedor) {
  return [...contedor.querySelectorAll('#e-tarefas .tarefa-fila')]
    .map((fila) => {
      const titulo = fila.querySelector('[data-campo="titulo"]').value.trim();
      if (!titulo) return null;
      return { id: fila.dataset.id || '', titulo };
    })
    .filter(Boolean);
}

/* ---------- Formulario ---------- */

function vistaFormulario(plantilla, evento, tarefasLigadas) {
  const editando = Boolean(evento);
  const tarefas = Array.isArray(tarefasLigadas) ? tarefasLigadas : [];
  const aspectos = editando
    ? evento.material || []
    : Array.isArray(plantilla) && plantilla.length
      ? plantilla
      : D.PLANTILLA_CONCERTO;
  const tipos = [...D.TIPOS_ACTIVIDADE, 'tarefa'];
  const proba = (evento && evento.proba) || { hora: '', estado: 'por_confirmar' };

  return `
    <div class="vista">
      <div class="vista-cabeza">
        <h1>${editando ? 'Editar evento' : 'Engadir'}</h1>
        <p>${editando ? 'Cambia o que faga falta e garda co contrasinal do grupo.' : 'Alta rápida desde o móbil. O material habitual xa vén posto.'}</p>
      </div>

      <form id="form-engadir" class="panel formulario" autocomplete="off">
        <div class="grella-form">
          <label class="campo">
            <span>Tipo</span>
            <select id="e-tipo">
              ${tipos.map((tipo) => `<option value="${tipo}" ${tipo === (evento ? evento.tipo : 'concerto') ? 'selected' : ''}>${D.esc(D.infoTipo(tipo).etiqueta)}</option>`).join('')}
            </select>
          </label>
          <label class="campo">
            <span>Data</span>
            <input id="e-data" type="date" value="${D.esc(evento ? evento.data : D.hoxeISO())}" required>
          </label>
          <label class="campo ancho">
            <span>Título</span>
            <input id="e-titulo" value="${D.esc(evento ? evento.titulo : '')}" placeholder="Concerto na Sala X" required>
          </label>
          <label class="campo">
            <span>Hora</span>
            <input id="e-hora" type="time" value="${D.esc(evento ? evento.hora : '')}">
          </label>
          <label class="campo">
            <span>Lugar</span>
            <input id="e-lugar" value="${D.esc(evento ? evento.lugar : '')}" placeholder="Sala, estudio, casa…">
          </label>
          <label class="campo">
            <span>Localidade</span>
            <input id="e-localidade" value="${D.esc(evento ? evento.localidade : '')}" placeholder="A Coruña">
          </label>
        </div>

        <div class="bloque-proba" data-solo-concerto>
          <div class="grupo-cabeza">
            <span>Proba de son</span>
            <small>Se aínda non se sabe, déixaa en «Por confirmar».</small>
          </div>
          <div class="grella-proba">
            <label>Hora
              <input id="e-proba-hora" type="time" value="${D.esc(proba.hora || '')}">
            </label>
            <label>Estado
              <select id="e-proba-estado">
                <option value="por_confirmar" ${proba.estado === 'por_confirmar' ? 'selected' : ''}>Por confirmar</option>
                <option value="confirmada" ${proba.estado === 'confirmada' ? 'selected' : ''}>Confirmada</option>
                <option value="sen_proba" ${proba.estado === 'sen_proba' ? 'selected' : ''}>Sen proba</option>
              </select>
            </label>
          </div>
        </div>

        <details class="material-rapido" data-solo-concerto>
          <summary>Material e loxística <span id="e-material-resumo">${aspectos.length} aspectos</span></summary>
          <div id="e-material" class="editor-material">
            ${aspectos.map((aspecto) => filaAspecto(aspecto)).join('')}
          </div>
          <div class="accions-material">
            <button type="button" class="mini-boton" data-engadir-aspecto>+ Aspecto</button>
            <button type="button" class="mini-boton" data-engadir-aloxamento>+ Aloxamento</button>
          </div>
        </details>

        <div class="bloque-tarefas" data-solo-actividade>
          <div class="grupo-cabeza">
            <span>Tarefas pendentes</span>
            <small>Se xorden cousas por facer, apúntaas aquí. Veranse na pestana Pendentes.</small>
          </div>
          <div id="e-tarefas" class="editor-tarefas">
            ${tarefas.map((tarefa) => filaTarefa(tarefa)).join('')}
          </div>
          <div class="accions-material">
            <button type="button" class="mini-boton" data-engadir-tarefa>+ Tarefa</button>
          </div>
        </div>

        <label class="campo">
          <span>Notas</span>
          <textarea id="e-notas" placeholder="Prezo, proba de son, quen leva que…">${D.esc(evento ? evento.notas : '')}</textarea>
        </label>

        <button class="boton boton-principal" type="submit">${editando ? 'Gardar cambios' : 'Engadir evento'}</button>
        <p id="e-estado" class="estado-mini"></p>
      </form>
    </div>`;
}

function actualizarTipo(contedor) {
  const tipo = contedor.querySelector('#e-tipo').value;
  contedor.querySelectorAll('[data-solo-concerto]').forEach((campo) => {
    campo.hidden = tipo !== 'concerto';
  });
  contedor.querySelectorAll('[data-solo-actividade]').forEach((campo) => {
    campo.hidden = tipo === 'tarefa';
  });
}

async function enviar(contedor, evento, opcions) {
  if (enviando) return;
  const form = contedor.querySelector('#form-engadir');
  const tipo = form.querySelector('#e-tipo').value;
  const titulo = form.querySelector('#e-titulo').value.trim();
  const data = form.querySelector('#e-data').value;
  const estado = form.querySelector('#e-estado');
  const boton = form.querySelector('button[type="submit"]');
  const editando = Boolean(evento);

  estado.classList.remove('erro');
  if (!titulo || !data) {
    estado.textContent = 'O título e a data son obrigatorios.';
    estado.classList.add('erro');
    return;
  }

  const novo = D.normalizarEvento({
    id: evento ? evento.id : crypto.randomUUID ? crypto.randomUUID() : `ev-${Date.now()}`,
    tipo,
    titulo,
    data,
    hora: form.querySelector('#e-hora').value,
    lugar: form.querySelector('#e-lugar').value.trim(),
    localidade: form.querySelector('#e-localidade').value.trim(),
    maps: evento ? evento.maps : '',
    proba:
      tipo === 'concerto'
        ? { hora: form.querySelector('#e-proba-hora').value, estado: form.querySelector('#e-proba-estado').value }
        : { hora: '', estado: 'sen_proba' },
    material: tipo === 'concerto' ? lerMaterial(contedor) : [],
    notas: form.querySelector('#e-notas').value.trim(),
    feita: evento ? evento.feita : false,
    relacionado: evento ? evento.relacionado : ''
  });

  const tarefas = tipo === 'tarefa' ? [] : lerTarefas(contedor);

  estado.textContent = '';
  enviando = true;
  boton.disabled = true;

  try {
    const resultado = await conContrasinal(
      (clave) => (editando ? editarEvento(novo, tarefas, clave) : crearEvento(novo, tarefas, clave)),
      {
        titulo: editando ? 'Gardar cambios' : 'Engadir evento',
        texto: `Introduce o contrasinal do grupo para ${editando ? 'gardar os cambios' : 'engadir o evento'}.`,
        boton: editando ? 'Gardar' : 'Engadir'
      }
    );
    if (!resultado) {
      boton.disabled = false;
      return;
    }
    await amosarAviso({
      titulo: editando ? 'Cambios gardados' : 'Evento engadido',
      texto: editando
        ? `«${novo.titulo}» actualizouse correctamente.`
        : `«${novo.titulo}» engadiuse á axenda.`
    });
    opcions.aoGardar(novo, editando, resultado.datos);
  } catch (erro) {
    estado.textContent = `Non se puido gardar: ${erro.message}`;
    estado.classList.add('erro');
    boton.disabled = false;
  } finally {
    enviando = false;
  }
}

function conectarFormulario(contedor, evento, opcions) {
  const form = contedor.querySelector('#form-engadir');
  const material = contedor.querySelector('#e-material');
  const tarefas = contedor.querySelector('#e-tarefas');

  actualizarTipo(contedor);

  form.querySelector('#e-tipo').addEventListener('change', () => actualizarTipo(contedor));

  form.addEventListener('click', (eventoClick) => {
    if (eventoClick.target.closest('[data-engadir-aspecto]')) {
      material.insertAdjacentHTML('beforeend', filaAspecto({ tipo: 'material' }));
      actualizarResumo(contedor);
      return;
    }
    if (eventoClick.target.closest('[data-engadir-aloxamento]')) {
      const existente = material.querySelector('.material-fila[data-tipo="aloxamento"]');
      if (existente) {
        existente.querySelector('[data-campo="nome"]').focus();
        return;
      }
      material.insertAdjacentHTML('beforeend', filaAspecto({ tipo: 'aloxamento', nome: 'Aloxamento', estado: 'por_confirmar' }));
      actualizarResumo(contedor);
      return;
    }
    if (eventoClick.target.closest('[data-engadir-tarefa]')) {
      tarefas.insertAdjacentHTML('beforeend', filaTarefa());
      const ultima = tarefas.lastElementChild;
      if (ultima) ultima.querySelector('input').focus();
      return;
    }
    const borrarTarefa = eventoClick.target.closest('[data-borrar-tarefa]');
    if (borrarTarefa) {
      borrarTarefa.closest('.tarefa-fila').remove();
      return;
    }
    const borrar = eventoClick.target.closest('[data-borrar-aspecto]');
    if (borrar) {
      borrar.closest('.material-fila').remove();
      actualizarResumo(contedor);
    }
  });

  form.addEventListener('submit', (eventoSubmit) => {
    eventoSubmit.preventDefault();
    enviar(contedor, evento, opcions);
  });
}

/* ---------- Entrada ---------- */

export function renderEngadir(contedor, opcions) {
  contedor.innerHTML = vistaFormulario(opcions.plantilla, opcions.evento || null, opcions.tarefas || []);
  conectarFormulario(contedor, opcions.evento || null, opcions);
}
