// Stock público de mercadoría e edición protexida co contrasinal do grupo.

import * as D from './datos.js';
import { amosarAviso, conContrasinal, comprobarClave, gardarCamisolas } from './api.js';

let datos = null;
let claveEdicion = null;
let editando = false;
let mensaxe = '';

export const TIPOS_MERCH = {
  camisola: 'Camisola',
  vinilo: 'Vinilo',
  tote: 'Tote bag',
  outro: 'Outro'
};
const TIPOS_MERCH_KEYS = Object.keys(TIPOS_MERCH);
const TIPOS_SEN_TALLA = ['vinilo', 'tote', 'outro'];

function normalizarProduto(produto = {}) {
  const tipo = TIPOS_MERCH[produto.tipo] ? produto.tipo : 'camisola';
  const tallas = {};
  D.TALLAS.forEach((talla) => {
    const valor = Number((produto.tallas || {})[talla]);
    tallas[talla] = Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 0;
  });
  return {
    id: String(produto.id || ''),
    tipo,
    nome: String(produto.nome || ''),
    nota: String(produto.nota || ''),
    foto: String(produto.foto || ''),
    tallas: tipo === 'camisola' ? tallas : {},
    cantidade:
      tipo === 'camisola' ? 0 : Math.max(0, Math.floor(Number(produto.cantidade) || 0))
  };
}

/* ---------- Totais ---------- */

export function totalDeseño(deseno) {
  if (deseno.tipo !== 'camisola') return Number(deseno.cantidade) || 0;
  const tallas = deseno.tallas || {};
  return D.TALLAS.reduce((suma, talla) => suma + (Number(tallas[talla]) || 0), 0);
}

export function totalTalla(desenos, talla) {
  return (desenos || [])
    .filter((deseno) => deseno.tipo === 'camisola')
    .reduce((suma, deseno) => suma + (Number((deseno.tallas || {})[talla]) || 0), 0);
}

/* ---------- Carga ---------- */

export async function cargarCamisolas() {
  const resposta = await fetch(`data/camisolas.json?v=${Date.now()}`, { cache: 'no-store' });
  if (resposta.status === 404) return { actualizado: '', desenos: [] };
  if (!resposta.ok) throw new Error(`Non se puido cargar a mercadoría (${resposta.status}).`);
  const d = await resposta.json();
  return {
    actualizado: typeof d.actualizado === 'string' ? d.actualizado : '',
    desenos: Array.isArray(d.desenos) ? d.desenos.map(normalizarProduto) : []
  };
}

function metaActualizacion() {
  return datos && datos.actualizado
    ? `Última actualización: ${D.fmtDataHora(datos.actualizado)}`
    : 'Sen actualizacións';
}

/* ---------- Vista de stock ---------- */

function vistaStock() {
  const desenos = datos.desenos;
  const total = desenos.reduce((suma, deseno) => suma + totalDeseño(deseno), 0);
  const tallasTotais = D.TALLAS.map((talla) => ({ talla, total: totalTalla(desenos, talla) }));
  const tenCamisolas = desenos.some((deseno) => deseno.tipo === 'camisola');
  const outros = TIPOS_SEN_TALLA.filter((tipo) => desenos.some((deseno) => deseno.tipo === tipo)).map(
    (tipo) => ({
      tipo,
      etiqueta: TIPOS_MERCH[tipo],
      total: desenos
        .filter((deseno) => deseno.tipo === tipo)
        .reduce((suma, deseno) => suma + (Number(deseno.cantidade) || 0), 0)
    })
  );

  return `
    <div class="vista">
      <div class="vista-cabeza">
        <h1>Mercadoría</h1>
        <p>${total === 1 ? '1 unidade' : `${total} unidades`} · ${D.esc(metaActualizacion())}</p>
      </div>

      ${mensaxe ? `<p class="nota">${D.esc(mensaxe)}</p>` : ''}

      ${desenos.length ? `
        ${tenCamisolas ? `
          <div class="tallas-resumo">
            ${tallasTotais.map(({ talla, total: n }) => `<span class="talla-resumo ${n ? 'con' : ''}"><b>${talla}</b><i>${n}</i></span>`).join('')}
          </div>` : ''}

        ${outros.length ? `
          <div class="tipos-resumo">
            ${outros.map(({ etiqueta, total: n }) => `<span class="tipo-resumo ${n ? 'con' : ''}">${D.esc(etiqueta)} <b>${n}</b></span>`).join('')}
          </div>` : ''}

        <div class="lista-desenos">
          ${desenos.map((deseno) => {
            const tallas = deseno.tallas || {};
            return `
              <article class="deseno">
                ${deseno.foto ? `
                  <div class="deseno-foto">
                    <img src="${D.esc(deseno.foto)}" alt="${D.esc(deseno.nome || TIPOS_MERCH[deseno.tipo])}" loading="lazy">
                  </div>` : ''}
                <div class="deseno-info">
                  <span class="produto-tipo">${D.esc(TIPOS_MERCH[deseno.tipo] || 'Outro')}</span>
                  <header class="deseno-cabeza">
                    <h2>${D.esc(deseno.nome || 'Produto sen nome')}</h2>
                    <span class="deseno-total">${totalDeseño(deseno)} ud.</span>
                  </header>
                  ${deseno.nota ? `<p class="deseno-nota">${D.esc(deseno.nota)}</p>` : ''}
                  ${deseno.tipo === 'camisola' ? `
                    <div class="deseno-tallas">
                      ${D.TALLAS.map((talla) => {
                        const n = Number(tallas[talla]) || 0;
                        return `<span class="talla ${n ? 'con' : ''}"><b>${talla}</b><i>${n}</i></span>`;
                      }).join('')}
                    </div>` : `
                    <p class="produto-cantidade">Cantidade: <b>${Number(deseno.cantidade) || 0}</b></p>`}
                </div>
              </article>`;
          }).join('')}
        </div>` : `
        <p class="baleiro">Aínda non hai produtos rexistrados. Podes engadir o primeiro co botón «Editar mercadoría».</p>`}

      <div class="accions">
        <button class="boton boton-fantasma" type="button" data-editar-stock>Editar mercadoría</button>
      </div>
    </div>`;
}

/* ---------- Editor ---------- */

function bloqueEditor(deseno = {}) {
  const tallas = deseno.tallas || {};
  const foto = deseno.foto || '';
  const tipo = TIPOS_MERCH[deseno.tipo] ? deseno.tipo : 'camisola';
  const cantidade = Number(deseno.cantidade) || 0;
  return `
    <div class="deseno-editor" data-id="${D.esc(deseno.id || '')}" data-foto="${D.esc(foto)}" data-tipo="${tipo}">
      <div class="fila-cabeza">
        <input data-campo="nome" value="${D.esc(deseno.nome || '')}" placeholder="Nome do produto" aria-label="Nome do produto">
        <button class="mini-boton perigo" type="button" data-borrar-deseno aria-label="Borrar produto">✕</button>
      </div>
      <label class="campo-tipo">
        <span>Tipo</span>
        <select data-tipo-produto aria-label="Tipo de produto">
          ${TIPOS_MERCH_KEYS.map((clave) => `<option value="${clave}" ${clave === tipo ? 'selected' : ''}>${TIPOS_MERCH[clave]}</option>`).join('')}
        </select>
      </label>
      <input data-campo="nota" value="${D.esc(deseno.nota || '')}" placeholder="Nota (opcional)" aria-label="Nota do produto">
      <div class="deseno-foto-editor">
        <img data-vista-foto src="${D.esc(foto)}" alt="" ${foto ? '' : 'hidden'}>
        <label class="mini-boton">
          <input type="file" accept="image/*" data-foto-file hidden>
          <span data-texto-foto>${foto ? 'Cambiar foto' : 'Poñer foto'}</span>
        </label>
        <button type="button" class="mini-boton perigo" data-quitar-foto ${foto ? '' : 'hidden'}>Quitar foto</button>
      </div>
      <div class="tallas-editor" data-campos-tallas ${tipo === 'camisola' ? '' : 'hidden'}>
        ${D.TALLAS.map((talla) => `
          <label>${talla}
            <input type="number" min="0" inputmode="numeric" data-talla="${talla}" value="${Number(tallas[talla]) || 0}" aria-label="Cantidade ${talla}">
          </label>`).join('')}
      </div>
      <div class="cantidade-editor" data-campos-cantidade ${tipo === 'camisola' ? 'hidden' : ''}>
        <label>Cantidade
          <input type="number" min="0" inputmode="numeric" data-campo="cantidade" value="${cantidade}" aria-label="Cantidade">
        </label>
      </div>
    </div>`;
}

function actualizarTipoProducto(bloque) {
  const tipo = bloque.dataset.tipo || 'camisola';
  const tallas = bloque.querySelector('[data-campos-tallas]');
  const cantidade = bloque.querySelector('[data-campos-cantidade]');
  if (tallas) tallas.hidden = tipo !== 'camisola';
  if (cantidade) cantidade.hidden = tipo === 'camisola';
}

function vistaEditor() {
  return `
    <div class="vista">
      <div class="vista-cabeza">
        <h1>Editar mercadoría</h1>
        <p>${D.esc(metaActualizacion())}</p>
      </div>

      <form id="form-stock" class="panel formulario" autocomplete="off">
        <div id="stock-editor">
          ${datos.desenos.map((deseno) => bloqueEditor(deseno)).join('')}
        </div>
        <div class="accions-material">
          <button type="button" class="mini-boton" data-engadir-deseno>+ Produto</button>
        </div>
        <p id="stock-estado" class="estado-mini"></p>
        <div class="accions">
          <button class="boton boton-principal" type="submit">Gardar mercadoría</button>
          <button class="boton boton-fantasma" type="button" data-cancelar-edicion>Cancelar</button>
        </div>
      </form>
    </div>`;
}

function lerEditor(contedor) {
  return [...contedor.querySelectorAll('#stock-editor .deseno-editor')].map((bloque) => {
    const tipo = TIPOS_MERCH[bloque.dataset.tipo] ? bloque.dataset.tipo : 'camisola';
    const tallas = {};
    if (tipo === 'camisola') {
      D.TALLAS.forEach((talla) => {
        const valor = Number(bloque.querySelector(`[data-talla="${talla}"]`).value);
        tallas[talla] = Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 0;
      });
    }
    return {
      id: bloque.dataset.id || (crypto.randomUUID ? crypto.randomUUID() : `d-${Date.now()}`),
      tipo,
      nome: bloque.querySelector('[data-campo="nome"]').value.trim(),
      nota: bloque.querySelector('[data-campo="nota"]').value.trim(),
      tallas,
      cantidade:
        tipo === 'camisola'
          ? 0
          : Math.max(
              0,
              Math.floor(Number(bloque.querySelector('[data-campo="cantidade"]')?.value) || 0)
            ),
      foto: bloque.dataset.foto || '',
      fotoNova: bloque.dataset.fotoNova || ''
    };
  });
}

/* ---------- Fotos ---------- */

async function prepararFoto(ficheiro) {
  if (!ficheiro || !String(ficheiro.type).startsWith('image/')) {
    throw new Error('O ficheiro non é unha imaxe.');
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(ficheiro, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await createImageBitmap(ficheiro);
  }
  const maximo = 1200;
  const escala = Math.min(1, maximo / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  const contexto = canvas.getContext('2d');
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

/* ---------- Conexións ---------- */

async function entrarEnEdicion(contedor) {
  let claveIntroducida = '';
  try {
    const resultado = await conContrasinal(
      (clave) => {
        claveIntroducida = clave;
        return comprobarClave(clave);
      },
      {
        titulo: 'Editar mercadoría',
        texto: 'Introduce o contrasinal do grupo para editar a mercadoría.',
        boton: 'Editar'
      }
    );
    if (!resultado) {
      claveEdicion = null;
      return;
    }
    claveEdicion = claveIntroducida;
    editando = true;
    mensaxe = '';
    pintar(contedor);
  } catch (erro) {
    mensaxe = `Non se puido abrir a edición: ${erro.message}`;
    pintar(contedor);
  }
}

async function gardarStock(contedor, evento) {
  evento.preventDefault();
  const estado = contedor.querySelector('#stock-estado');
  const boton = contedor.querySelector('#form-stock button[type="submit"]');
  const desenos = lerEditor(contedor);

  estado.classList.remove('erro');
  estado.textContent = 'Gardando…';
  boton.disabled = true;

  try {
    const resultado = await gardarCamisolas({ desenos }, claveEdicion);
    datos = resultado && resultado.camisolas
      ? resultado.camisolas
      : { desenos, actualizado: new Date().toISOString() };
    editando = false;
    claveEdicion = null;
    mensaxe = 'Mercadoría gardada.';
    pintar(contedor);
    await amosarAviso({
      titulo: 'Mercadoría gardada',
      texto: 'O stock actualizouse correctamente.'
    });
  } catch (erro) {
    estado.textContent = `Non se puido gardar: ${erro.message}`;
    estado.classList.add('erro');
    boton.disabled = false;
  }
}

function pintar(contedor) {
  contedor.innerHTML = editando ? vistaEditor() : vistaStock();

  if (editando) {
    const form = contedor.querySelector('#form-stock');
    const editor = contedor.querySelector('#stock-editor');

    form.querySelector('[data-engadir-deseno]').addEventListener('click', () => {
      editor.insertAdjacentHTML('beforeend', bloqueEditor({ id: crypto.randomUUID ? crypto.randomUUID() : '' }));
      const ultimo = editor.lastElementChild;
      if (ultimo) {
        actualizarTipoProducto(ultimo);
        ultimo.querySelector('[data-campo="nome"]').focus();
      }
    });

    editor.addEventListener('click', (evento) => {
      const quitar = evento.target.closest('[data-quitar-foto]');
      if (quitar) {
        const bloque = quitar.closest('.deseno-editor');
        const vista = bloque.querySelector('[data-vista-foto]');
        delete bloque.dataset.fotoNova;
        bloque.dataset.foto = '';
        vista.src = '';
        vista.hidden = true;
        quitar.hidden = true;
        bloque.querySelector('[data-texto-foto]').textContent = 'Poñer foto';
        return;
      }
      const borrar = evento.target.closest('[data-borrar-deseno]');
      if (borrar) {
        borrar.closest('.deseno-editor').remove();
      }
    });

    editor.addEventListener('change', async (evento) => {
      const selector = evento.target.closest('[data-tipo-produto]');
      if (selector) {
        const bloque = selector.closest('.deseno-editor');
        bloque.dataset.tipo = selector.value;
        actualizarTipoProducto(bloque);
        return;
      }

      const entrada = evento.target.closest('[data-foto-file]');
      if (!entrada || !entrada.files || !entrada.files[0]) return;
      const bloque = entrada.closest('.deseno-editor');
      const estado = contedor.querySelector('#stock-estado');
      estado.classList.remove('erro');
      estado.textContent = 'Preparando foto…';
      try {
        const dataUrl = await prepararFoto(entrada.files[0]);
        bloque.dataset.fotoNova = dataUrl;
        const vista = bloque.querySelector('[data-vista-foto]');
        vista.src = dataUrl;
        vista.hidden = false;
        bloque.querySelector('[data-quitar-foto]').hidden = false;
        bloque.querySelector('[data-texto-foto]').textContent = 'Cambiar foto';
        estado.textContent = '';
      } catch (erro) {
        estado.textContent = `Non se puido preparar a foto: ${erro.message}`;
        estado.classList.add('erro');
      } finally {
        entrada.value = '';
      }
    });

    form.querySelector('[data-cancelar-edicion]').addEventListener('click', () => {
      editando = false;
      claveEdicion = null;
      mensaxe = '';
      pintar(contedor);
    });

    form.addEventListener('submit', (evento) => gardarStock(contedor, evento));
    return;
  }

  const botonEditar = contedor.querySelector('[data-editar-stock]');
  if (botonEditar) {
    botonEditar.addEventListener('click', () => entrarEnEdicion(contedor));
  }
  const reintentar = contedor.querySelector('[data-reintentar-camisolas]');
  if (reintentar) {
    reintentar.addEventListener('click', () => {
      datos = null;
      renderCamisolas(contedor);
    });
  }
}

/* ---------- Entrada ---------- */

export async function renderCamisolas(contedor) {
  if (!datos) {
    contedor.innerHTML = '<div class="vista"><p class="baleiro">Cargando mercadoría…</p></div>';
    try {
      datos = await cargarCamisolas();
    } catch (erro) {
      contedor.innerHTML = `
        <div class="vista">
          <div class="vista-cabeza"><h1>Mercadoría</h1><p>${D.esc(erro.message)}</p></div>
          <button class="boton boton-principal" type="button" data-reintentar-camisolas>Intentar de novo</button>
        </div>`;
      const reintentar = contedor.querySelector('[data-reintentar-camisolas]');
      if (reintentar) {
        reintentar.addEventListener('click', () => {
          datos = null;
          renderCamisolas(contedor);
        });
      }
      return;
    }
  }
  pintar(contedor);
}

export function bloquearCamisolas() {
  claveEdicion = null;
  editando = false;
  mensaxe = '';
}
