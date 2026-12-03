# BULE — axenda do grupo

Web estática para GitHub Pages: concertos, gravacións, ensaios, xuntas, entrevistas,
radio, cousas pendentes, material por evento e mercadoría (camisolas con tallas,
vinilos e totes).

Os datos públicos viven en `data/eventos.json` e a mercadoría en `data/camisolas.json`. Para escribir no repositorio sen expoñer un token, a web usa un
Worker de Cloudflare que comproba un contrasinal compartido.

## Publicar en GitHub Pages

1. Crea un repositorio **público** chamado, por exemplo, `BuleWeb`.
2. Sube todos os ficheiros deste cartafol á rama `main`.
3. No repositorio: **Settings → Pages → Build and deployment**.
   - Source: *Deploy from a branch*.
   - Branch: `main` e cartafol `/ (root)`.
4. En un ou dous minutos a web estará en `https://USUARIO.github.io/BuleWeb/`.
5. Abre `https://USUARIO.github.io/BuleWeb/admin.html` para editar.

O ficheiro `.nojekyll` xa está incluído, así que Pages serve os ficheiros tal cal.

## Configurar a edición

As escrituras pasan por un Worker de Cloudflare que garda o token de GitHub no servidor.
O navegador só envía o contrasinal do grupo.

1. Desprega o Worker seguindo `worker/README.md`.
2. Copia a URL do Worker en `assets/js/config.js` (`URL_API`).
3. Listo: a pestana **Engadir**, a edición e borrado na ficha de cada evento, a
   mercadoría e o panel piden o contrasinal cada vez.
Ningún teléfono garda tokens. Se cambias o contrasinal, faise no panel do Worker.

O token de GitHub debe ser fine-grained, só para `BuleWeb`, con
**Contents: read and write**.

> Todo o que está en `data/eventos.json` e `data/camisolas.json` é público. Non
> escribas alí información privada (teléfonos, importes, nomes de clientes…).

## Mercadoría

- O stock é público: calquera pode ver produtos, fotos, tallas e cantidades.
- Na pestana **Mercadoría**, o botón **Editar mercadoría** pide o contrasinal do grupo.
- Cos datos desbloqueados podes engadir produtos, cambiar cantidades, poñer ou quitar
  unha foto e borralos.
- Tipos: **Camisola** (tallas S–XXL), **Vinilo**, **Tote bag** e **Outro** (cantidade
  única).
- A foto escóllese do dispositivo; redúcese no navegador e gárdase en
  `assets/img/camisolas/`.
- Ao gardar, o Worker fai o commit e actualiza a data visible como
  **"Última actualización"**.
- Non hai cifrado. Só se gardan produto, nota, tallas ou cantidade e foto, sen datos
  persoais.

## Copias de seguridade

No panel de edición, a sección **Copias de seguridade** permite:

- **Copia completa (HTML)**: descarga unha páxina autónoma que se pode abrir no
  móbil ou imprimir como PDF. Inclúe os próximos eventos, as cousas que pasaron,
  as tarefas, o material e a mercadoría coas fotos.
- **Descargar eventos.json** e **Descargar camisolas.json**: copias técnicas en
  JSON para gardar ou restaurar os datos.

A copia HTML tamén leva dentro os datos en JSON e un botón para descargalos.

## Probar en local

O sitio usa módulos ES e `fetch`, así que hai que servilo por HTTP (non abrir o
ficheiro directamente):

```powershell
python -m http.server 8080
```

Logo abre `http://localhost:8080/`.

A lectura funciona sen Worker. Para probar as altas, edicións e o gardado da
mercadoría en local hai que despregar o Worker (ou imitar os seus endpoints) e poñer
a súa URL en `assets/js/config.js`.

## Como editar a man

Se non hai acceso ao panel, calquera pode editar `data/eventos.json` desde a web de
GitHub. Cada evento ten esta forma:

```json
{
  "id": "concerto-2026-12-20",
  "tipo": "concerto",
  "titulo": "Concerto na Sala X",
  "data": "2026-12-20",
  "hora": "22:00",
  "lugar": "Sala X",
  "localidade": "A Coruña",
  "maps": "",
  "proba": { "hora": "19:30", "estado": "confirmada" },
  "material": [
    { "tipo": "material", "nome": "guitarras", "estado": "confirmado", "nota": "", "detalle": "" },
    { "tipo": "material", "nome": "ampli", "estado": "por_confirmar", "nota": "Depende da sala", "detalle": "" },
    { "tipo": "aloxamento", "nome": "Aloxamento", "estado": "por_confirmar", "nota": "", "detalle": "Pensión A Marina" }
  ],
  "notas": "Proba de son ás 19:30.",
  "feita": false
}
```

Tipos válidos: `concerto`, `gravacion`, `ensaio`, `xunta`, `entrevista`, `radio`,
`fotografia`, `videoclipe` e `tarefa`. As tarefas usan `feita` para marcarse como rematadas.

Estados de `proba`: `confirmada`, `por_confirmar` e `sen_proba`.
Estados de cada aspecto de `material`: `confirmado`, `por_confirmar` e `non_precisa`.
Todo o que quede en `por_confirmar` aparece como aviso na web.

O material só se garda nos concertos. As tarefas creadas desde a ficha dun evento
levan `relacionado` co id dese evento e aparecen na pestana Pendentes.

A lista habitual dos concertos novos gárdase en `plantillaMaterial` e edítase desde
o panel; tamén se pode substituír por unha lista propia en cada evento.

## Estrutura

```
index.html                 app pública con pestanas
admin.html                 panel de edición
assets/css/estilo.css      estilos (escuro, móbil primeiro)
assets/js/config.js        URL do Worker
assets/js/api.js           contrasinal e chamadas ao Worker
assets/js/datos.js         datas, formatos .ics, carga de datos
assets/js/merch.js         mercadoría pública e editor
assets/js/app.js           portada, calendario, pendentes
assets/js/engadir.js       alta e edición de eventos
assets/js/admin.js         editor
worker/bule-worker.js      código do Worker de Cloudflare
worker/README.md           como despregalo
assets/img/camisolas/    fotos de exemplo e fotos subidas
data/eventos.json          datos públicos
data/camisolas.json        mercadoría (tipo, tallas ou cantidade, foto e actualización)
```
