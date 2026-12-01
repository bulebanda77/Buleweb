# Worker de BULE

Intermediario entre a web estática e GitHub. Garda o token no servidor e comproba o
contrasinal do grupo en cada escritura.

## Despregar en Cloudflare (unha vez)

1. Entra en [dash.cloudflare.com](https://dash.cloudflare.com/) e crea unha conta gratuíta (non pide tarxeta).
2. **Workers & Pages → Create → Worker**.
3. Ponlle un nome, por exemplo `bule-api`, e preme **Deploy**.
4. **Edit code**: borra o exemplo, pega todo o contido de `bule-worker.js` e volve **Deploy**.
5. En **Settings → Variables and Secrets**, engade estes segredos:

| Nome | Valor |
| --- | --- |
| `CLAVE` | O contrasinal do grupo, por exemplo `Bule2026!` |
| `GITHUB_TOKEN` | Token fine-grained con **Contents: read and write** no repo |
| `REPO` | `USUARIO/BuleWeb` |
| `RAMA` | `main` |
| `ORIXE` | `https://USUARIO.github.io` (opcional, para limitar CORS) |

6. Copia a URL do Worker (`https://bule-api.ALGO.workers.dev`) e pégaa en
   `assets/js/config.js`, na constante `URL_API`.

Os segredos non aparecen no código nin no navegador. Se cambias o contrasinal, cámbiao
só aquí; non hai que tocar a web.

## Probar

Dende a consola do navegador na web:

```js
fetch('https://bule-api.ALGO.workers.dev/comprobar', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ clave: 'Bule2026!' })
}).then(r => r.json()).then(console.log);
```

Debe devolver `{ ok: true }`. Cun contrasinal incorrecto devolve `401`.

## Que fai

- `POST /comprobar`: valida o contrasinal.
- `POST /diagnostico`: comproba que o token pode ver o repositorio e se ten permiso de push.
- `POST /eventos`: crear, editar, borrar ou substituír eventos en `data/eventos.json`.
- `POST /camisolas`: garda o stock público en `data/camisolas.json`, actualiza a data
  e, se veñen fotos novas, gárdaas en `assets/img/camisolas/`.

Cada cambio fai un commit no repositorio. GitHub Pages pode tardar un minuto en
reflectilo nas outras persoas.
