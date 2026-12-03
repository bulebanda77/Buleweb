// Intermediario co Worker de Cloudflare e diálogo de contrasinal.

import { URL_API } from './config.js';

/* ---------- Diálogo ---------- */

function escapar(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function montarDialogo({ titulo, texto, boton, erro }) {
  const fondo = document.createElement('div');
  fondo.className = 'clave-fondo';
  fondo.innerHTML = `
    <form class="clave-caixa" autocomplete="off">
      <h2>${escapar(titulo)}</h2>
      ${texto ? `<p class="clave-texto">${escapar(texto)}</p>` : ''}
      <label class="campo">
        <span>Contrasinal</span>
        <input type="password" name="clave" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>
      </label>
      <p class="clave-erro" ${erro ? '' : 'hidden'}>${escapar(erro)}</p>
      <div class="clave-accions">
        <button class="boton boton-fantasma" type="button" data-cancelar>Cancelar</button>
        <button class="boton boton-principal" type="submit">${escapar(boton)}</button>
      </div>
    </form>`;
  return fondo;
}

export function pedirContrasinal(opcions = {}) {
  const config = {
    titulo: 'Contrasinal do grupo',
    texto: '',
    boton: 'Continuar',
    erro: '',
    ...opcions
  };
  return new Promise((resolver) => {
    const fondo = montarDialogo(config);
    const form = fondo.querySelector('form');
    const entrada = form.querySelector('input[name="clave"]');
    let resolta = false;

    const pechar = (valor) => {
      if (resolta) return;
      resolta = true;
      document.removeEventListener('keydown', tecla);
      fondo.remove();
      resolver(valor);
    };

    const tecla = (evento) => {
      if (evento.key === 'Escape') pechar(null);
    };

    form.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const valor = entrada.value.trim();
      if (!valor) return;
      pechar(valor);
    });

    form.querySelector('[data-cancelar]').addEventListener('click', () => pechar(null));
    fondo.addEventListener('click', (evento) => {
      if (evento.target === fondo) pechar(null);
    });
    document.addEventListener('keydown', tecla);

    document.body.appendChild(fondo);
    requestAnimationFrame(() => {
      fondo.classList.add('aberto');
      entrada.focus({ preventScroll: true });
    });
  });
}

let avisoActivo = null;

/**
 * Amosa unha ventá de confirmación co mesmo aspecto que a do contrasinal.
 * Devolve unha promesa que se resolve cando o usuario a pecha.
 */
export function amosarAviso({ titulo, texto = '', boton = 'Aceptar' } = {}) {
  if (avisoActivo) return avisoActivo;

  avisoActivo = new Promise((resolver) => {
    const fondo = document.createElement('div');
    fondo.className = 'clave-fondo';
    fondo.innerHTML = `
      <div class="clave-caixa aviso-caixa" role="alertdialog" aria-modal="true" aria-labelledby="aviso-titulo">
        <p class="aviso-ok" aria-hidden="true">✓</p>
        <h2 id="aviso-titulo">${escapar(titulo || 'Feito')}</h2>
        ${texto ? `<p class="clave-texto">${escapar(texto)}</p>` : ''}
        <div class="clave-accions">
          <button class="boton boton-principal" type="button" data-pechar>${escapar(boton)}</button>
        </div>
      </div>`;

    const pechar = () => {
      avisoActivo = null;
      document.removeEventListener('keydown', tecla);
      fondo.remove();
      resolver();
    };

    const tecla = (evento) => {
      if (evento.key === 'Escape') pechar();
    };

    fondo.querySelector('[data-pechar]').addEventListener('click', pechar);
    fondo.addEventListener('click', (evento) => {
      if (evento.target === fondo) pechar();
    });
    document.addEventListener('keydown', tecla);

    document.body.appendChild(fondo);
    requestAnimationFrame(() => {
      fondo.classList.add('aberto');
      fondo.querySelector('[data-pechar]').focus({ preventScroll: true });
    });
  });

  return avisoActivo;
}

let accionEnCurso = false;

/**
 * Pide o contrasinal, executa a acción e repíteo só se o servidor di 401.
 * Devolve null se o usuario cancela.
 *
 * Mentres hai unha acción pedindo o contrasinal, calquera outra chamada
 * ignórase. Así un dobre toque non abre dous diálogos nin garda dúas veces.
 */
export async function conContrasinal(executar, opcions = {}) {
  if (!URL_API) {
    throw new Error('Falta configurar a URL do Worker en assets/js/config.js.');
  }
  if (accionEnCurso) return null;

  accionEnCurso = true;
  try {
    let erro = '';
    for (;;) {
      const clave = await pedirContrasinal({ ...opcions, erro });
      if (clave === null) return null;
      try {
        return await executar(clave);
      } catch (fallo) {
        if (fallo && fallo.status === 401) {
          erro = 'Contrasinal incorrecta. Proba outra vez.';
          continue;
        }
        throw fallo;
      }
    }
  } finally {
    accionEnCurso = false;
  }
}

/* ---------- API ---------- */

async function chamar(ruta, corpo) {
  if (!URL_API) {
    throw new Error('Falta configurar a URL do Worker en assets/js/config.js.');
  }
  let resposta;
  try {
    resposta = await fetch(`${URL_API.replace(/\/$/, '')}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo)
    });
  } catch {
    throw new Error('Non se puido conectar co servidor. Revisa a conexión e a URL do Worker.');
  }

  const texto = await resposta.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }

  if (!resposta.ok) {
    const erro = new Error((datos && datos.erro) || `Erro do servidor (${resposta.status}).`);
    erro.status = resposta.status;
    throw erro;
  }
  return datos;
}

export function crearEvento(evento, tarefas, clave) {
  return chamar('/eventos', { clave, accion: 'crear', evento, tarefas });
}

export function editarEvento(evento, tarefas, clave) {
  return chamar('/eventos', { clave, accion: 'editar', evento, tarefas });
}

export function borrarEvento(id, clave) {
  return chamar('/eventos', { clave, accion: 'borrar', id });
}

export function substituirEventos(eventos, clave) {
  return chamar('/eventos', { clave, accion: 'substituir', eventos });
}

export function comprobarClave(clave) {
  return chamar('/comprobar', { clave });
}

export function gardarCamisolas(camisolas, clave) {
  return chamar('/camisolas', { clave, camisolas });
}
