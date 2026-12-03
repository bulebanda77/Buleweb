// Aplicación pública de BULE: portada, calendario, pendentes, alta e mercadoría.

import * as D from './datos.js';
import { amosarAviso, conContrasinal, borrarEvento as borrarEventoApi, editarEvento } from './api.js';
import { renderCamisolas, bloquearCamisolas } from './merch.js';
import { renderEngadir } from './engadir.js';

const app = document.getElementById('app');
const folla = document.getElementById('folla');
const follaFondo = document.getElementById('folla-fondo');
const avisoEl = document.getElementById('aviso');
const topoNota = document.getElementById('topo-nota');

const VISTAS = ['inicio', 'calendario', 'pendentes', 'engadir', 'camisolas'];
const TITULOS = {
  inicio: 'Axenda',
  calendario: 'Calendario',
  pendentes: 'Pendentes',
  engadir: 'Engadir',
  camisolas: 'Mercadoría'
};

const estado = {
  cargando: true,
  erro: null,
  datos: null,
  mes: null,
  diaFolla: null,
  vista: null,
  temporizadorAviso: 0
};

/* ---------- Utilidades ---------- */

function vistaActual() {
  const bruto = location.hash.replace(/^#\/?/, '').split('?')[0];
  return VISTAS.includes(bruto) ? bruto : 'inicio';
}

function buscarEvento(id) {
  return (estado.datos?.eventos || []).find((evento) => evento.id === id);
}

function eventosDoDia(fecha) {
  return (estado.datos?.eventos || []).filter((evento) => evento.data === fecha);
}

function slug(texto) {
  return String(texto || 'evento')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 40);
}

function aviso(mensaxe, erro = false) {
  clearTimeout(estado.temporizadorAviso);
  avisoEl.textContent = mensaxe;
  avisoEl.classList.toggle('erro', erro);
  avisoEl.hidden = false;
  requestAnimationFrame(() => avisoEl.classList.add('visible'));
  estado.temporizadorAviso = setTimeout(() => {
    avisoEl.classList.remove('visible');
    setTimeout(() => {
      if (!avisoEl.classList.contains('visible')) avisoEl.hidden = true;
    }, 250);
  }, 3800);
}

/* ---------- Portada ---------- */

function heroHTML(evento) {
  const tipo = D.infoTipo(evento.tipo);
  const lugar = D.lugarDe(evento);
  const maps = D.mapsUrl(evento);
  const pendentes = D.aspectosPendentes(evento);
  const proba = evento.tipo === 'concerto' ? evento.proba : null;
  return `
    <section class="hero" style="--cor:${tipo.cor}">
      <p class="hero-tipo">
        <span class="punto"></span>${D.esc(tipo.etiqueta)}
        ${pendentes ? `<span class="aviso-pendente">${pendentes} por confirmar</span>` : ''}
        <span class="hero-cando">${D.esc(D.relativo(evento.data))}</span>
      </p>
      <h1 class="hero-titulo">${D.esc(evento.titulo)}</h1>
      <p class="hero-meta">${D.esc(D.maiuscula(D.fmtDataLonga(evento.data)))}${evento.hora ? ` · ${D.esc(evento.hora)}` : ''}</p>
      ${lugar ? `<p class="hero-lugar">${D.esc(lugar)}</p>` : ''}
      ${proba && proba.estado !== 'sen_proba' ? `<p class="hero-proba">Proba de son · ${D.esc(D.textoProba(evento))}</p>` : ''}
      <div class="hero-accions">
        <button class="boton boton-principal" type="button" data-evento="${D.esc(evento.id)}">Ver detalles</button>
        ${maps ? `<a class="boton boton-fantasma" href="${D.esc(maps)}" target="_blank" rel="noopener">Como chegar</a>` : ''}
      </div>
    </section>`;
}

function filaEvento(evento) {
  const tipo = D.infoTipo(evento.tipo);
  const pendentes = D.aspectosPendentes(evento);
  const detalle = [evento.hora, D.lugarDe(evento)].filter(Boolean).join(' · ');
  const proba = evento.tipo === 'concerto' ? evento.proba : null;
  return `
    <button class="evento" type="button" data-evento="${D.esc(evento.id)}">
      <span class="evento-data">
        <i class="evento-semana">${D.diaSemanaCurto(evento.data)}</i>
        <b>${D.diaDoMes(evento.data)}</b>
        <i>${D.nomeMesCurto(evento.data)}</i>
      </span>
      <span class="evento-info">
        <span class="evento-etiquetas">
          <span class="evento-tipo" style="--cor:${tipo.cor}">${D.esc(tipo.etiqueta)}</span>
          ${pendentes ? `<span class="aviso-pendente">${pendentes} por confirmar</span>` : ''}
        </span>
        <strong>${D.esc(evento.titulo)}</strong>
        ${detalle ? `<span class="evento-meta">${D.esc(detalle)}</span>` : ''}
        ${proba && proba.estado !== 'sen_proba' ? `<span class="evento-proba ${proba.estado === 'por_confirmar' ? 'pendente' : ''}">Proba ${proba.estado === 'por_confirmar' ? 'por confirmar' : D.esc(proba.hora)}</span>` : ''}
      </span>
      <span class="evento-frecha" aria-hidden="true">›</span>
    </button>`;
}

function vistaInicio() {
  const hoxe = D.hoxeISO();
  const actividades = estado.datos.eventos.filter((evento) => evento.tipo !== 'tarefa');
  const proximas = actividades.filter((evento) => evento.data >= hoxe);
  const heroe = proximas[0] || null;
  const resto = proximas.filter((evento) => evento !== heroe).slice(0, 8);

  if (!proximas.length) {
    return `
      <div class="vista">
        <div class="vista-cabeza">
          <h1>Axenda</h1>
          <p>Non hai datas por diante. Haberá que mover ficha.</p>
        </div>
        <p class="baleiro">Engade concertos, gravacións ou ensaios desde <a href="admin.html">o panel de edición</a>.</p>
      </div>`;
  }

  return `
    <div class="vista">
      ${heroe ? heroHTML(heroe) : ''}
      <section class="panel">
        <header class="panel-cabeza">
          <h2>Próximas actividades</h2>
          <span class="conta">${proximas.length}</span>
        </header>
        ${resto.length
          ? `<div class="lista-eventos">${resto.map(filaEvento).join('')}</div>`
          : '<p class="baleiro">Non hai máis nada apuntado.</p>'}
        <a class="panel-pe" href="#/calendario">Ver o calendario completo <span aria-hidden="true">→</span></a>
      </section>
    </div>`;
}

/* ---------- Calendario ---------- */

function vistaCalendario() {
  const { ano, mes } = estado.mes;
  const prefixo = `${ano}-${String(mes + 1).padStart(2, '0')}`;
  const hoxe = D.hoxeISO();
  const porDia = new Map();
  const tiposNoMes = new Set();

  estado.datos.eventos.forEach((evento) => {
    if (!evento.data || !evento.data.startsWith(prefixo)) return;
    if (!porDia.has(evento.data)) porDia.set(evento.data, []);
    porDia.get(evento.data).push(evento);
    tiposNoMes.add(evento.tipo);
  });

  const celas = D.matrizMes(ano, mes)
    .map((fecha) => {
      if (!fecha) return '<span class="celda baleira" aria-hidden="true"></span>';
      const eventos = porDia.get(fecha) || [];
      const amosar = eventos.slice(0, 2);
      const etiquetas = amosar
        .map((evento) => {
          const tipo = D.infoTipo(evento.tipo);
          return `
            <span class="celda-evento" style="--cor:${tipo.cor}">
              <span class="celda-tipo">
                <span class="tipo-curto">${D.esc(tipo.abrev)}</span>
                <span class="tipo-longo">${D.esc(tipo.etiqueta)}</span>
              </span>
              <span class="celda-titulo">${D.esc(evento.titulo)}</span>
            </span>`;
        })
        .join('');
      const resto = eventos.length > 2 ? `<span class="celda-mas">+${eventos.length - 2}</span>` : '';
      const descricion = eventos
        .map((evento) => `${D.infoTipo(evento.tipo).etiqueta}: ${evento.titulo}`)
        .join('; ');
      const etiqueta = `${D.fmtDataLonga(fecha)}${descricion ? `. ${descricion}` : ''}`;
      return `
        <button class="celda ${fecha === hoxe ? 'hoxe' : ''} ${eventos.length ? 'con-eventos' : ''}"
          type="button" data-dia="${fecha}" aria-label="${D.esc(etiqueta)}">
          <span class="celda-num">${D.diaDoMes(fecha)}</span>
          <span class="celda-eventos">${etiquetas}${resto}</span>
        </button>`;
    })
    .join('');

  const totalMes = [...porDia.values()].reduce((suma, lista) => suma + lista.length, 0);
  const lenda = [...tiposNoMes].length
    ? [...tiposNoMes].map((tipo) => D.infoTipo(tipo))
    : D.TIPOS_ACTIVIDADE.map((tipo) => D.infoTipo(tipo));

  return `
    <div class="vista">
      <div class="vista-cabeza">
        <h1>Calendario</h1>
        <p>${totalMes ? `${totalMes} ${totalMes === 1 ? 'actividade' : 'actividades'} este mes` : 'Nada apuntado este mes'}.</p>
      </div>

      <div class="mes-barra">
        <button class="mes-frecha" type="button" data-mes="-1" aria-label="Mes anterior">‹</button>
        <h2>${D.esc(D.maiuscula(D.fmtMesAno(ano, mes)))}</h2>
        <button class="mes-frecha" type="button" data-mes="1" aria-label="Mes seguinte">›</button>
      </div>

      <div class="dias-cabecera" aria-hidden="true">
        <span>L</span><span>M</span><span>M</span><span>X</span><span>V</span><span>S</span><span>D</span>
      </div>
      <div class="grella-mes">${celas}</div>

      <div class="mes-accions">
        <button class="boton boton-fantasma boton-pequeno" type="button" data-hoxe>Ir a hoxe</button>
      </div>

      <div class="lenda">
        ${lenda.map((tipo) => `<span class="lenda-item"><i style="background:${tipo.cor}"></i>${D.esc(tipo.etiqueta)}</span>`).join('')}
      </div>
    </div>`;
}

/* ---------- Pendentes ---------- */

function vistaPendentes() {
  const hoxe = D.hoxeISO();
  const tarefas = estado.datos.eventos.filter((evento) => evento.tipo === 'tarefa');
  const pendentes = tarefas.filter((evento) => !evento.feita);
  const feitas = tarefas.filter((evento) => evento.feita);

  const orde = (a, b) => {
    if (!a.data) return 1;
    if (!b.data) return -1;
    return a.data.localeCompare(b.data);
  };
  pendentes.sort(orde);
  feitas.sort(orde);

  const grupos = [];
  estado.datos.eventos
    .filter((evento) => evento.tipo === 'concerto' && evento.data >= hoxe)
    .forEach((evento) => {
      const material = D.aspectosDoEvento(evento).filter(
        (aspecto) => aspecto.tipo === 'material' && aspecto.estado === 'por_confirmar'
      );
      const aloxamento = D.aspectosDoEvento(evento).some(
        (aspecto) => aspecto.tipo === 'aloxamento' && aspecto.estado === 'por_confirmar'
      );
      const proba = Boolean(evento.proba && evento.proba.estado === 'por_confirmar');
      if (material.length || aloxamento || proba) {
        grupos.push({ evento, material, aloxamento, proba });
      }
    });

  const fila = (evento, feita) => {
    const relacionado = evento.relacionado
      ? estado.datos.eventos.find((item) => item.id === evento.relacionado)
      : null;
    const contexto = relacionado ? `${relacionado.titulo} · ` : '';
    return `
    <button class="tarefa ${feita ? 'feita' : ''}" type="button" data-evento="${D.esc(evento.id)}">
      <span class="tarefa-badge ${feita ? 'feita' : ''}">${feita ? 'Feita' : 'Pendente'}</span>
      <span class="tarefa-texto">
        <strong>${D.esc(evento.titulo)}</strong>
        ${evento.data ? `<span>${D.esc(contexto)}${D.esc(D.fmtDataCurta(evento.data))} · ${D.esc(D.relativo(evento.data))}</span>` : ''}
      </span>
      <span class="evento-frecha" aria-hidden="true">›</span>
    </button>`;
  };

  const filaAspectos = (grupo, titulo) => `
    <button class="tarefa" type="button" data-evento="${D.esc(grupo.evento.id)}">
      <span class="tarefa-badge">Pendente</span>
      <span class="tarefa-texto">
        <strong>${D.esc(titulo)}</strong>
        <span>${D.esc(grupo.evento.titulo)} · ${D.esc(D.fmtDataCurta(grupo.evento.data))}</span>
      </span>
      <span class="evento-frecha" aria-hidden="true">›</span>
    </button>`;

  const entradas = [
    ...pendentes.map((evento) => ({ fecha: evento.data, html: fila(evento, false) }))
  ];

  grupos.forEach((grupo) => {
    const partes = [];
    if (grupo.material.length) partes.push('Instrumentos');
    if (grupo.aloxamento) partes.push('Aloxamento');
    if (partes.length) {
      entradas.push({ fecha: grupo.evento.data, html: filaAspectos(grupo, partes.join(' e ')) });
    }
    if (grupo.proba) {
      entradas.push({ fecha: grupo.evento.data, html: filaAspectos(grupo, 'Proba de son') });
    }
  });

  entradas.sort((a, b) => (a.fecha || '9999-99-99').localeCompare(b.fecha || '9999-99-99'));

  const totalPendentes = entradas.length;
  const resumo = totalPendentes
    ? `${totalPendentes} ${totalPendentes === 1 ? 'pendente' : 'pendentes'}`
    : 'Todo ao día.';

  return `
    <div class="vista">
      <div class="vista-cabeza">
        <h1>Pendentes</h1>
        <p>${D.esc(resumo)}</p>
      </div>

      ${totalPendentes ? `
        <section class="panel">
          <header class="panel-cabeza">
            <h2>Tarefas</h2>
            <span class="conta">${totalPendentes}</span>
          </header>
          <div class="lista-tarefas">
            ${entradas.map((entrada) => entrada.html).join('')}
          </div>
        </section>` : '<p class="baleiro">Non queda nada pendente.</p>'}

      ${feitas.length
        ? `<details class="panel panel-details">
            <summary>Feitas (${feitas.length})</summary>
            <div class="lista-tarefas">${feitas.map((evento) => fila(evento, true)).join('')}</div>
          </details>`
        : ''}
    </div>`;
}

/* ---------- Follas (detail) ---------- */

function abrirFolla(html) {
  folla.innerHTML = `
    <span class="folla-asider" aria-hidden="true"></span>
    <button class="folla-pechar" type="button" data-pechar aria-label="Pechar">✕</button>
    <div class="folla-corpo">${html}</div>`;
  folla.hidden = false;
  follaFondo.hidden = false;
  requestAnimationFrame(() => {
    folla.classList.add('aberta');
    follaFondo.classList.add('aberta');
  });
  document.body.classList.add('sen-scroll');
  folla.focus({ preventScroll: true });
}

function pecharFolla() {
  folla.classList.remove('aberta');
  follaFondo.classList.remove('aberta');
  document.body.classList.remove('sen-scroll');
  estado.diaFolla = null;
  setTimeout(() => {
    if (!folla.classList.contains('aberta')) {
      folla.hidden = true;
      follaFondo.hidden = true;
      folla.innerHTML = '';
    }
  }, 220);
}

function follaDia(fecha) {
  estado.diaFolla = fecha;
  const eventos = eventosDoDia(fecha);
  abrirFolla(`
    <p class="folla-eyebrow">${D.esc(D.maiuscula(D.fmtDataLonga(fecha)))}</p>
    <h2 class="folla-titulo">${eventos.length ? `${eventos.length} ${eventos.length === 1 ? 'actividade' : 'actividades'}` : 'Día libre'}</h2>
    ${eventos.length
      ? `<div class="lista-eventos">${eventos.map(filaEvento).join('')}</div>`
      : '<p class="baleiro">Non hai nada apuntado para este día.</p>'}
  `);
}

function follaEvento(evento) {
  const tipo = D.infoTipo(evento.tipo);
  const lugar = D.lugarDe(evento);
  const maps = D.mapsUrl(evento);
  const aspectos = D.aspectosDoEvento(evento);
  const tarefasLigadas = estado.datos.eventos
    .filter((item) => item.tipo === 'tarefa' && item.relacionado === evento.id)
    .sort((a, b) => Number(a.feita) - Number(b.feita) || (a.data || '').localeCompare(b.data || ''));
  const proba = evento.proba || { hora: '', estado: 'sen_proba' };
  const infoProba = D.infoEstadoProba(proba.estado);
  const amosaProba = evento.tipo === 'concerto';

  const detalleAspecto = (aspecto) => {
    if (aspecto.tipo !== 'aloxamento') return '';
    if (aspecto.detalle) return `Onde: ${aspecto.detalle}`;
    if (aspecto.estado === 'por_confirmar') return 'Onde: sen decidir';
    return '';
  };

  abrirFolla(`
    <p class="folla-eyebrow" style="color:${tipo.cor}">${D.esc(tipo.etiqueta)} · ${D.esc(D.relativo(evento.data))}</p>
    <h2 class="folla-titulo">${D.esc(evento.titulo)}</h2>
    <p class="folla-data">${D.esc(D.maiuscula(D.fmtDataLonga(evento.data)))}${evento.hora ? ` · ${D.esc(evento.hora)}` : ''}</p>
    ${lugar ? `<p class="folla-lugar">${D.esc(lugar)}</p>` : ''}
    ${amosaProba ? `
      <p class="folla-proba">
        <span>Proba de son${proba.estado === 'confirmada' && proba.hora ? ` · ${D.esc(proba.hora)}` : ''}</span>
        <span class="estado" style="--estado-cor:${infoProba.cor}">${D.esc(infoProba.etiqueta)}</span>
      </p>` : ''}

    ${evento.tipo === 'tarefa' ? `
      <div class="folla-bloque">
        <h3>Estado</h3>
        <div class="estado-selector">
          <button class="estado-opcion ${evento.feita ? '' : 'activa'}" type="button"
            data-estado-tarefa="${D.esc(evento.id)}" data-estado-valor="0">Pendente</button>
          <button class="estado-opcion ${evento.feita ? 'activa' : ''}" type="button"
            data-estado-tarefa="${D.esc(evento.id)}" data-estado-valor="1">Feita</button>
        </div>
      </div>` : ''}

    ${evento.tipo === 'concerto' && aspectos.length ? `
      <div class="folla-bloque">
        <h3>Material e loxística</h3>
        <ul class="aspectos">
          ${aspectos.map((aspecto) => {
            const estado = D.infoEstadoMaterial(aspecto.estado, aspecto.tipo);
            const detalle = detalleAspecto(aspecto);
            return `
              <li class="aspecto">
                <span class="aspecto-texto">
                  <span class="aspecto-nome">${D.esc(aspecto.nome)}</span>
                  ${detalle ? `<small>${D.esc(detalle)}</small>` : ''}
                </span>
                <span class="estado" style="--estado-cor:${estado.cor}">${D.esc(estado.etiqueta)}</span>
              </li>`;
          }).join('')}
        </ul>
      </div>` : ''}

    ${tarefasLigadas.length ? `
      <div class="folla-bloque">
        <h3>Tarefas</h3>
        <div class="lista-tarefas folla-tarefas">
          ${tarefasLigadas.map((tarefa) => `
            <button class="tarefa ${tarefa.feita ? 'feita' : ''}" type="button" data-evento="${D.esc(tarefa.id)}">
              <span class="tarefa-badge ${tarefa.feita ? 'feita' : ''}">${tarefa.feita ? 'Feita' : 'Pendente'}</span>
              <span class="tarefa-texto">
                <strong>${D.esc(tarefa.titulo)}</strong>
              </span>
              <span class="evento-frecha" aria-hidden="true">›</span>
            </button>`).join('')}
        </div>
      </div>` : ''}

    ${evento.notas ? `
      <div class="folla-bloque">
        <h3>Notas</h3>
        <p>${D.esc(evento.notas).replace(/\n/g, '<br>')}</p>
      </div>` : ''}

    <div class="folla-accions">
      <button class="boton boton-principal" type="button" data-ics="${D.esc(evento.id)}">Descargar .ics</button>
      <a class="boton boton-fantasma" href="${D.esc(D.gcalUrl(evento))}" target="_blank" rel="noopener">Google Calendar</a>
      ${maps ? `<a class="boton boton-fantasma" href="${D.esc(maps)}" target="_blank" rel="noopener">Como chegar</a>` : ''}
    </div>

    <div class="folla-accions folla-xestion">
      <button class="boton boton-fantasma" type="button" data-editar-evento="${D.esc(evento.id)}">Editar</button>
      <button class="boton boton-perigo" type="button" data-borrar-evento="${D.esc(evento.id)}">Borrar</button>
    </div>

    ${estado.diaFolla ? '<button class="boton boton-texto" type="button" data-volver-dia>‹ Volver ao día</button>' : ''}
  `);
}

/* ---------- Accións ---------- */

function cambiarMes(delta) {
  const { ano, mes } = estado.mes;
  const data = new Date(ano, mes + delta, 1);
  estado.mes = { ano: data.getFullYear(), mes: data.getMonth() };
  render();
}

function irHoxe() {
  const data = new Date();
  estado.mes = { ano: data.getFullYear(), mes: data.getMonth() };
  render();
}

function descargarICS(id) {
  const evento = buscarEvento(id);
  if (!evento) return;
  D.descargar(`bule-${evento.data}-${slug(evento.titulo)}.ics`, D.icsTexto(evento), 'text/calendar');
}

async function cambiarEstadoTarefa(id, feito) {
  const evento = buscarEvento(id);
  if (!evento || Boolean(evento.feita) === feito) return;

  const actualizado = { ...evento, feita: feito };
  try {
    const resultado = await conContrasinal(
      (clave) => editarEvento(actualizado, [], clave),
      {
        titulo: feito ? 'Marcar como feita' : 'Marcar como pendente',
        texto: `«${evento.titulo}». Introduce o contrasinal do grupo para gardar o cambio.`,
        boton: feito ? 'Marcar feita' : 'Reabrir'
      }
    );
    if (!resultado) return;

    if (resultado.datos) estado.datos = D.normalizar(resultado.datos);
    else evento.feita = feito;
    estado.datos.actualizado = D.hoxeISO();
    topoNota.textContent = `actualizado ${D.fmtDataCurta(estado.datos.actualizado)}`;

    render();
    const actual = buscarEvento(id);
    if (actual) follaEvento(actual);
    await amosarAviso({
      titulo: feito ? 'Tarefa feita' : 'Tarefa reaberta',
      texto: `«${evento.titulo}» actualizouse correctamente.`
    });
    aviso(feito ? 'Tarefa marcada como feita.' : 'Tarefa reaberta.');
  } catch (erro) {
    aviso(`Non se puido cambiar o estado: ${erro.message}`, true);
  }
}

async function borrarEvento(id) {
  const evento = buscarEvento(id);
  if (!evento) return;
  try {
    const resultado = await conContrasinal(
      (clave) => borrarEventoApi(id, clave),
      {
        titulo: 'Borrar evento',
        texto: `Vas borrar «${evento.titulo}». Introduce o contrasinal para confirmar.`,
        boton: 'Borrar'
      }
    );
    if (!resultado) return;
    estado.datos.eventos = estado.datos.eventos.filter((item) => item.id !== id);
    estado.datos.actualizado = D.hoxeISO();
    topoNota.textContent = `actualizado ${D.fmtDataCurta(estado.datos.actualizado)}`;
    pecharFolla();
    if (vistaActual() === 'inicio') render();
    else location.hash = '#/inicio';
    await amosarAviso({
      titulo: 'Evento borrado',
      texto: `«${evento.titulo}» borrouse da axenda.`
    });
    aviso('Evento borrado. GitHub Pages actualizarase nun minuto.');
  } catch (erro) {
    aviso(`Non se puido borrar: ${erro.message}`, true);
  }
}

/* ---------- Eventos globais ---------- */

function manexarClick(evento) {
  if (evento.target === follaFondo) {
    pecharFolla();
    return;
  }

  const alvo = evento.target.closest(
    '[data-evento],[data-dia],[data-mes],[data-hoxe],[data-ics],[data-pechar],[data-volver-dia],[data-recargar],[data-editar-evento],[data-borrar-evento],[data-estado-tarefa]'
  );
  if (!alvo) return;

  if (alvo.hasAttribute('data-pechar')) {
    pecharFolla();
    return;
  }
  if (alvo.hasAttribute('data-volver-dia')) {
    if (estado.diaFolla) follaDia(estado.diaFolla);
    return;
  }
  if (alvo.hasAttribute('data-recargar')) {
    cargar();
    return;
  }
  if (alvo.dataset.estadoTarefa) {
    cambiarEstadoTarefa(alvo.dataset.estadoTarefa, alvo.dataset.estadoValor === '1');
    return;
  }
  if (alvo.dataset.editarEvento) {
    const id = alvo.dataset.editarEvento;
    pecharFolla();
    location.hash = `#/engadir?id=${encodeURIComponent(id)}`;
    return;
  }
  if (alvo.dataset.borrarEvento) {
    borrarEvento(alvo.dataset.borrarEvento);
    return;
  }
  if (alvo.dataset.evento) {
    const encontrado = buscarEvento(alvo.dataset.evento);
    if (encontrado) follaEvento(encontrado);
    return;
  }
  if (alvo.dataset.dia) {
    follaDia(alvo.dataset.dia);
    return;
  }
  if (alvo.dataset.mes) {
    cambiarMes(Number(alvo.dataset.mes));
    return;
  }
  if (alvo.hasAttribute('data-hoxe')) {
    irHoxe();
    return;
  }
  if (alvo.dataset.ics) {
    descargarICS(alvo.dataset.ics);
  }
}

function manexarTecla(evento) {
  if (evento.key === 'Escape' && !folla.hidden) pecharFolla();
}

/* ---------- Render ---------- */

function marcarNav(vista) {
  document.querySelectorAll('.nav a').forEach((ligazon) => {
    const activa = ligazon.dataset.vista === vista;
    ligazon.classList.toggle('activo', activa);
    if (activa) ligazon.setAttribute('aria-current', 'page');
    else ligazon.removeAttribute('aria-current');
  });
  document.title = `BULE — ${TITULOS[vista] || 'Axenda'}`;
}

function esqueletoCargando() {
  return `
    <div class="vista">
      <div class="esqueleto esqueleto-hero"></div>
      <div class="esqueleto esqueleto-fila"></div>
      <div class="esqueleto esqueleto-fila"></div>
    </div>`;
}

function esqueletoErro() {
  return `
    <div class="vista">
      <div class="vista-cabeza"><h1>Non se puido cargar</h1><p>${D.esc(estado.erro || '')}</p></div>
      <button class="boton boton-principal" type="button" data-recargar>Intentar de novo</button>
      <p class="baleiro">Se estás a abrir o ficheiro directamente, proba cun servidor local (por exemplo, <code>python -m http.server</code>).</p>
    </div>`;
}

function render(conScroll = false) {
  const vista = vistaActual();
  estado.vista = vista;
  marcarNav(vista);

  if (estado.cargando) {
    app.innerHTML = esqueletoCargando();
  } else if (estado.erro) {
    app.innerHTML = esqueletoErro();
  } else if (vista === 'camisolas') {
    app.innerHTML = '<div class="vista-contenedor"></div>';
    renderCamisolas(app.firstElementChild);
  } else if (vista === 'calendario') {
    app.innerHTML = vistaCalendario();
  } else if (vista === 'pendentes') {
    app.innerHTML = vistaPendentes();
  } else if (vista === 'engadir') {
    app.innerHTML = '<div class="vista-contenedor"></div>';
    const coincidencia = location.hash.match(/[?&]id=([^&]+)/);
    const idEditar = coincidencia ? decodeURIComponent(coincidencia[1]) : null;
    const eventoEditar = idEditar ? buscarEvento(idEditar) : null;
    const tarefasLigadas = eventoEditar
      ? estado.datos.eventos.filter(
          (item) => item.tipo === 'tarefa' && item.relacionado === eventoEditar.id && !item.feita
        )
      : [];
    renderEngadir(app.firstElementChild, {
      plantilla: estado.datos.plantillaMaterial,
      evento: eventoEditar,
      tarefas: tarefasLigadas,
      aoGardar: (novo, editando, datosServidor) => {
        if (datosServidor) {
          estado.datos = D.normalizar(datosServidor);
        } else if (editando) {
          const indice = estado.datos.eventos.findIndex((item) => item.id === novo.id);
          if (indice >= 0) estado.datos.eventos[indice] = novo;
          else estado.datos.eventos.push(novo);
        } else {
          estado.datos.eventos.push(novo);
        }
        estado.datos.eventos.sort(
          (a, b) => a.data.localeCompare(b.data) || (a.hora || '').localeCompare(b.hora || '')
        );
        estado.datos.actualizado = D.hoxeISO();
        topoNota.textContent = `actualizado ${D.fmtDataCurta(estado.datos.actualizado)}`;
        aviso(
          editando
            ? 'Evento actualizado. GitHub Pages actualizarase nun minuto.'
            : 'Evento engadido. GitHub Pages actualizarase nun minuto.'
        );
        location.hash = '#/inicio';
      }
    });
  } else {
    app.innerHTML = vistaInicio();
  }

  if (conScroll) window.scrollTo(0, 0);
}

async function cargar() {
  estado.cargando = true;
  estado.erro = null;
  render();
  try {
    estado.datos = await D.cargarEventos();
    topoNota.textContent = estado.datos.actualizado ? `actualizado ${D.fmtDataCurta(estado.datos.actualizado)}` : '';
  } catch (erro) {
    estado.erro = erro.message;
    estado.datos = null;
  }
  estado.cargando = false;
  render();
}

function iniciar() {
  const data = new Date();
  estado.mes = { ano: data.getFullYear(), mes: data.getMonth() };
  window.addEventListener('hashchange', () => {
    const nova = vistaActual();
    if (estado.vista === 'camisolas' && nova !== 'camisolas') bloquearCamisolas();
    pecharFolla();
    render(true);
  });
  document.addEventListener('click', manexarClick);
  document.addEventListener('keydown', manexarTecla);
  cargar();
}

iniciar();
