# NAD · site

![NAD: pranchas feitas à mão para a sua onda](portfolio/00-capa.jpg)

Site de uma página da NAD, que faz pranchas de surf e stand up artesanais em Florianópolis. O layout segue o mock-up "Maré".

**No ar:** https://jgltrindade.github.io/NAD/

## Imagens

| | |
|---|---|
| ![Navegador e celular](portfolio/01-navegador-e-celular.jpg) | ![Três telas no celular](portfolio/02-celulares.jpg) |
| ![Prancheta do shaper com a prancha em 3D](portfolio/04-prancheta-3d.jpg) | ![Passagem para a oficina](portfolio/06-passagem.jpg) |

Todas as imagens ficam em `portfolio/`: as composições na raiz da pasta e as capturas de cada seção, no computador (2880 × 1800) e no celular (1170 × 2532), em `portfolio/capturas/`.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` | A página: topo, A oficina, Pranchas, chamada para o WhatsApp, Visite e rodapé |
| `css/styles.css` | Estilos e versões para celular (quebras em 900 px e 720 px) |
| `js/waves.js` | Desenha e anima as ondas entre as seções e as ondas recortadas nas fotos |
| `assets/logo-nad*.svg` | Logo redesenhado em vetor, em versão escura e branca |
| `assets/fotos/web/` | Fotos otimizadas em WebP, com 800 px e 1600 px de largura |
| `assets/favicon.svg`, `apple-touch-icon.png`, `og-image.jpg` | Ícone da aba, ícone do celular e imagem de compartilhamento |
| `assets/fotos/CREDITOS.md` | Autores e licenças das fotos (também listados no rodapé) |
| `js/prancha-3d.js` | A prancha em 3D da seção "Na prancheta do shaper", que gira com arraste e setas |
| `mockups/` | Os mock-ups de design, que não são usados pelo site |
| `portfolio/` | Capa do projeto, composições e capturas para portfólio, que não são usadas pelo site |
| `tools/servidor-local.js` | Servidor local para testar o site |

## Ver no computador

```powershell
node tools/servidor-local.js
```

Depois abra http://localhost:5180.

## Publicar

O site é publicado pelo **GitHub Pages**, a partir da branch `main` (pasta raiz):
https://jgltrindade.github.io/NAD/

Para atualizar, basta fazer commit e push na `main`: o Pages republica sozinho em um ou dois minutos.

O site é estático e não tem build. O arquivo `.nojekyll` faz o Pages servir os arquivos como estão.

As tags `og:url`, `og:image` e `canonical` em `index.html` apontam para esse endereço. Se o site mudar de domínio, troque nos três lugares.

## Editar textos e contatos

- Os textos ficam todos em `index.html`.
- O número do WhatsApp aparece em vários links `https://wa.me/5548984047260`. Para trocar o número, substitua em todos eles.
- O endereço aparece em três lugares: na seção Visite, no link "Como chegar" e nos dados estruturados (`application/ld+json`) do `<head>`.

## Ondas

As ondas são calculadas por `js/waves.js`. Cada uma soma duas senoides cuja amplitude varia com o tempo, então a altura da onda muda enquanto ela anda.

- A animação só roda nas seções que estão visíveis na tela.
- Para quem ativa "reduzir movimento" no sistema, as ondas aparecem paradas.
- Para mudar velocidade e altura, ajuste o array `CAMADAS` no começo do arquivo.
