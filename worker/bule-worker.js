// Worker de Cloudflare para BULE.
// Garda o token de GitHub como segredo e valida o contrasinal compartido.
//
// Segredos necesarios (Settings → Variables and Secrets):
//   CLAVE         contrasinal do grupo, por exemplo Bule2026!
//   GITHUB_TOKEN  token fine-grained con Contents: read and write
//   REPO          usuario/BuleWeb
//   RAMA          main
//   ORIXE         (opcional) https://usuario.github.io

const TIPOS = ['concerto', 'gravacion', 'ensaio', 'xunta', 'entrevista', 'radio', 'fotografia', 'videoclipe', 'tarefa'];
const ESTADOS_MATERIAL = ['confirmado', 'por_confirmar', 'non_precisa'];
const ESTADOS_PROBA = ['confirmada', 'por_confirmar', 'sen_proba'];

class ErroHTTP extends Error {
  constructor(mensaxe, estado = 400) {
    super(mensaxe);
    this.estado = estado;
  }
}

function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ORIXE || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function responder(corpo, estado, cabeceras) {
  return new Response(JSON.stringify(corpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cabeceras }
  });
}

function claveCorrecta(introducida, env) {
  const a = String(introducida ?? '');
  const b = String(env.CLAVE ?? '');
  if (!b || a.length !== b.length) return false;
  let diferenza = 0;
  for (let i = 0; i < a.length; i += 1) diferenza |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenza === 0;
}

/* ---------- Normalización ---------- */

function texto(valor, maximo = 500) {
  return String(valor ?? '').trim().slice(0, maximo);
}

function dataValida(valor) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor);
}

function horaValida(valor) {
  return /^\d{2}:\d{2}$/.test(valor);
}

function normalizarEvento(orixinal = {}) {
  const tipo = TIPOS.includes(orixinal.tipo) ? orixinal.tipo : 'concerto';
  const id = texto(orixinal.id, 100) || crypto.randomUUID();
  const titulo = texto(orixinal.titulo, 200);
  const data = texto(orixinal.data, 10);
  if (!titulo) throw new ErroHTTP('O título é obrigatorio.');
  if (!dataValida(data)) throw new ErroHTTP('A data non é válida.');

  const material = (Array.isArray(orixinal.material) ? orixinal.material : [])
    .slice(0, 60)
    .map((aspecto) => {
      const nome = texto(aspecto?.nome, 100);
      if (!nome) return null;
      return {
        tipo: aspecto?.tipo === 'aloxamento' ? 'aloxamento' : 'material',
        nome,
        estado: ESTADOS_MATERIAL.includes(aspecto?.estado) ? aspecto.estado : 'confirmado',
        nota: texto(aspecto?.nota, 300),
        detalle: texto(aspecto?.detalle, 200)
      };
    })
    .filter(Boolean);

  const proba = {
    hora: horaValida(texto(orixinal?.proba?.hora, 5)) ? texto(orixinal.proba.hora, 5) : '',
    estado: ESTADOS_PROBA.includes(orixinal?.proba?.estado) ? orixinal.proba.estado : 'sen_proba'
  };

  return {
    id,
    tipo,
    titulo,
    data,
    hora: horaValida(texto(orixinal.hora, 5)) ? texto(orixinal.hora, 5) : '',
    lugar: texto(orixinal.lugar, 200),
    localidade: texto(orixinal.localidade, 200),
    maps: texto(orixinal.maps, 500),
    proba,
    material: tipo === 'concerto' ? material : [],
    notas: texto(orixinal.notas, 2000),
    feita: Boolean(orixinal.feita),
    relacionado: texto(orixinal.relacionado, 100)
  };
}

function normalizarTarefas(lista, evento) {
  return (Array.isArray(lista) ? lista : [])
    .slice(0, 30)
    .map((tarefa) => {
      const titulo = texto(tarefa?.titulo, 200);
      if (!titulo) return null;
      return {
        id: texto(tarefa?.id, 100) || crypto.randomUUID(),
        tipo: 'tarefa',
        titulo,
        data: evento.data,
        hora: '',
        lugar: '',
        localidade: '',
        maps: '',
        proba: { hora: '', estado: 'sen_proba' },
        material: [],
        notas: '',
        feita: false,
        relacionado: evento.id
      };
    })
    .filter(Boolean);
}

/* ---------- GitHub ---------- */

function cabecerasGitHub(env, conCorpo = false) {
  return {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'BULE-Axenda',
    ...(conCorpo ? { 'Content-Type': 'application/json' } : {})
  };
}

function codificar(textoPlano) {
  const bytes = new TextEncoder().encode(textoPlano);
  let binario = '';
  bytes.forEach((byte) => {
    binario += String.fromCharCode(byte);
  });
  return btoa(binario);
}

function descodificar(base64) {
  const binario = atob(String(base64 || '').replace(/\s/g, ''));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function detalleResposta(resposta) {
  try {
    return (await resposta.text()).slice(0, 400);
  } catch {
    return '';
  }
}

async function lerFicheiro(env, ruta) {
  const rama = encodeURIComponent(env.RAMA || 'main');
  const resposta = await fetch(
    `https://api.github.com/repos/${env.REPO}/contents/${ruta}?ref=${rama}&t=${Date.now()}`,
    { headers: cabecerasGitHub(env) }
  );
  if (resposta.status === 404) return null;
  if (!resposta.ok) {
    const detalle = await detalleResposta(resposta);
    throw new ErroHTTP(`GitHub respondeu ${resposta.status}. ${detalle}`.trim(), 502);
  }
  const datos = await resposta.json();
  return { texto: descodificar(datos.content), sha: datos.sha };
}

async function escribirFicheiro(env, ruta, contido, mensaxe, sha) {
  const corpo = {
    message: mensaxe,
    content: codificar(contido),
    branch: env.RAMA || 'main'
  };
  if (sha) corpo.sha = sha;

  const resposta = await fetch(`https://api.github.com/repos/${env.REPO}/contents/${ruta}`, {
    method: 'PUT',
    headers: cabecerasGitHub(env, true),
    body: JSON.stringify(corpo)
  });

  if (resposta.status === 409 || resposta.status === 422) {
    throw new ErroHTTP('Alguén editou ao mesmo tempo. Téntao de novo.', 409);
  }
  if (!resposta.ok) {
    const detalle = await detalleResposta(resposta);
    throw new ErroHTTP(`GitHub respondeu ${resposta.status}. ${detalle}`.trim(), 502);
  }
  return resposta.json();
}

function hoxe() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

async function actualizarEventos(env, transformar, mensaxe) {
  for (let intento = 0; intento < 2; intento += 1) {
    const ficheiro = await lerFicheiro(env, 'data/eventos.json');
    if (!ficheiro) throw new ErroHTTP('Non se atopa data/eventos.json no repositorio.', 500);

    let datos;
    try {
      datos = JSON.parse(ficheiro.texto);
    } catch {
      throw new ErroHTTP('O eventos.json do repositorio non é válido.', 500);
    }

    datos.eventos = Array.isArray(datos.eventos) ? datos.eventos : [];
    datos.actualizado = hoxe();
    const resultado = await transformar(datos);
    datos.eventos.sort((a, b) => String(a.data).localeCompare(String(b.data)) || String(a.hora || '').localeCompare(String(b.hora || '')));

    try {
      await escribirFicheiro(
        env,
        'data/eventos.json',
        `${JSON.stringify(datos, null, 2)}\n`,
        mensaxe,
        ficheiro.sha
      );
      return { datos, resultado };
    } catch (erro) {
      if (erro.estado === 409 && intento === 0) continue;
      throw erro;
    }
  }
  throw new ErroHTTP('Alguén editou ao mesmo tempo. Téntao de novo.', 409);
}

/* ---------- Accións ---------- */

async function xestionarEventos(corpo, env, cabeceras) {
  const accion = corpo.accion;

  if (accion === 'substituir') {
    const eventos = (Array.isArray(corpo.eventos) ? corpo.eventos : []).map(normalizarEvento);
    const { datos } = await actualizarEventos(env, (datos) => {
      datos.eventos = eventos;
    }, 'Substituír os eventos');
    return responder({ ok: true, datos }, 200, cabeceras);
  }

  if (accion === 'borrar') {
    const id = texto(corpo.id, 100);
    if (!id) throw new ErroHTTP('Falta o id do evento.');
    const { datos } = await actualizarEventos(env, (datos) => {
      datos.eventos = datos.eventos
        .filter((evento) => evento.id !== id)
        .map((evento) => (evento.relacionado === id ? { ...evento, relacionado: '' } : evento));
    }, `Borrar evento: ${id}`);
    return responder({ ok: true, datos }, 200, cabeceras);
  }

  if (accion === 'crear' || accion === 'editar') {
    const evento = normalizarEvento(corpo.evento);
    const tarefas = normalizarTarefas(corpo.tarefas, evento);
    const { datos } = await actualizarEventos(env, (datos) => {
      const indice = datos.eventos.findIndex((item) => item.id === evento.id);
      if (accion === 'crear') {
        if (indice >= 0) throw new ErroHTTP('Xa existe un evento con ese id.', 409);
        datos.eventos.push(evento);
        tarefas.forEach((tarefa) => datos.eventos.push(tarefa));
      } else {
        if (indice < 0) throw new ErroHTTP('Non se atopa o evento a editar.', 404);
        datos.eventos[indice] = evento;

        const idsEnviados = new Set(tarefas.map((tarefa) => tarefa.id));
        datos.eventos = datos.eventos.filter(
          (item) =>
            !(
              item.tipo === 'tarefa' &&
              item.relacionado === evento.id &&
              !item.feita &&
              !idsEnviados.has(item.id)
            )
        );

        tarefas.forEach((tarefa) => {
          const posicion = datos.eventos.findIndex((item) => item.id === tarefa.id);
          if (posicion >= 0) {
            datos.eventos[posicion].titulo = tarefa.titulo;
            datos.eventos[posicion].data = evento.data;
            datos.eventos[posicion].relacionado = evento.id;
          } else {
            datos.eventos.push(tarefa);
          }
        });
      }
    }, `${accion === 'crear' ? 'Engadir' : 'Editar'}: ${evento.titulo}`);
    return responder({ ok: true, evento, datos }, 200, cabeceras);
  }

  throw new ErroHTTP('Acción descoñecida.');
}

function analizarDataUrl(valor) {
  const coincidencia = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(valor || ''));
  if (!coincidencia) throw new ErroHTTP('A foto non ten un formato válido.');
  const bytes = Math.ceil((coincidencia[2].length * 3) / 4);
  if (bytes > 4 * 1024 * 1024) throw new ErroHTTP('A foto é demasiado grande (máximo 4 MB).');
  return { tipo: coincidencia[1], base64: coincidencia[2] };
}

async function gardarImaxe(env, id, dataUrl) {
  const { tipo, base64 } = analizarDataUrl(dataUrl);
  const extension = tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg';
  const nome = `${String(id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'camisola'}-${Date.now()}.${extension}`;
  const ruta = `assets/img/camisolas/${nome}`;
  const resposta = await fetch(`https://api.github.com/repos/${env.REPO}/contents/${ruta}`, {
    method: 'PUT',
    headers: cabecerasGitHub(env, true),
    body: JSON.stringify({
      message: `Engadir foto de camisola ${texto(id, 60)}`,
      content: base64,
      branch: env.RAMA || 'main'
    })
  });
  if (!resposta.ok) {
    const detalle = await detalleResposta(resposta);
    throw new ErroHTTP(`Non se puido gardar a foto (${resposta.status}). ${detalle}`.trim(), 502);
  }
  return ruta;
}

async function xestionarCamisolas(corpo, env, cabeceras) {
  const entradas = Array.isArray(corpo?.camisolas?.desenos) ? corpo.camisolas.desenos.slice(0, 100) : [];
  const desenos = [];
  let fotos = 0;

  for (const deseno of entradas) {
    const id = texto(deseno?.id, 100) || crypto.randomUUID();
    const nome = texto(deseno?.nome, 200);
    const nota = texto(deseno?.nota, 300);
    const tipo = ['camisola', 'vinilo', 'tote', 'outro'].includes(deseno?.tipo)
      ? deseno.tipo
      : 'camisola';
    let foto = texto(deseno?.foto, 500);

    if (deseno?.fotoNova) {
      if (fotos >= 10) throw new ErroHTTP('Demasiadas fotos nunha soa operación.');
      foto = await gardarImaxe(env, id, deseno.fotoNova);
      fotos += 1;
    }

    desenos.push({
      id,
      tipo,
      nome,
      nota,
      tallas:
        tipo === 'camisola'
          ? Object.fromEntries(
              ['S', 'M', 'L', 'XL', 'XXL'].map((talla) => [
                talla,
                Math.max(0, Math.floor(Number(deseno?.tallas?.[talla]) || 0))
              ])
            )
          : {},
      cantidade:
        tipo === 'camisola'
          ? 0
          : Math.max(0, Math.floor(Number(deseno?.cantidade) || 0)),
      foto
    });
  }

  const camisolas = { actualizado: new Date().toISOString(), desenos };
  const ficheiro = await lerFicheiro(env, 'data/camisolas.json');
  await escribirFicheiro(
    env,
    'data/camisolas.json',
    `${JSON.stringify(camisolas, null, 2)}\n`,
    'Actualizar camisolas',
    ficheiro ? ficheiro.sha : undefined
  );
  return responder({ ok: true, camisolas }, 200, cabeceras);
}

async function diagnostico(env) {
  const resposta = await fetch(`https://api.github.com/repos/${env.REPO}`, {
    headers: cabecerasGitHub(env)
  });
  const detalle = await resposta.text();
  let permisos = null;
  try {
    permisos = JSON.parse(detalle).permissions || null;
  } catch {
    permisos = null;
  }
  return {
    tokenDefinido: Boolean(env.GITHUB_TOKEN),
    repo: env.REPO,
    rama: env.RAMA,
    status: resposta.status,
    permisos,
    detalle: detalle.slice(0, 1200)
  };
}

/* ---------- Entrada ---------- */

export default {
  async fetch(request, env) {
    const cabeceras = cors(env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cabeceras });
    }
    if (request.method !== 'POST') {
      return responder({ erro: 'Método non permitido.' }, 405, cabeceras);
    }

    const { pathname } = new URL(request.url);
    let corpo;
    try {
      corpo = await request.json();
    } catch {
      return responder({ erro: 'JSON inválido.' }, 400, cabeceras);
    }

    if (!claveCorrecta(corpo.clave, env)) {
      return responder({ erro: 'Contrasinal incorrecta.' }, 401, cabeceras);
    }

    try {
      if (pathname === '/comprobar') return responder({ ok: true }, 200, cabeceras);
      if (pathname === '/diagnostico') return responder(await diagnostico(env), 200, cabeceras);
      if (pathname === '/eventos') return await xestionarEventos(corpo, env, cabeceras);
      if (pathname === '/camisolas') return await xestionarCamisolas(corpo, env, cabeceras);
      return responder({ erro: 'Ruta descoñecida.' }, 404, cabeceras);
    } catch (erro) {
      const estado = erro.estado || 500;
      return responder({ erro: erro.message || 'Erro interno.' }, estado, cabeceras);
    }
  }
};
