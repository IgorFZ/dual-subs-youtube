# Dual Subs for YouTube

Extensão leve e open-source (Manifest V3, zero dependências) para exibir **duas legendas simultâneas no YouTube** — incluindo combinações livres entre **dois idiomas traduzidos automaticamente** — com controles limpos e integrados ao visual do próprio player.

> **English summary:** Lightweight, zero-dependency Manifest V3 extension that displays any two YouTube subtitle tracks simultaneously (including two auto-translated languages at once), with accessible YouTube-native in-player controls and full text styling.

![Demonstração animada do Dual Subs for YouTube](docs/assets/demo.gif)

<sub>Demonstração gravada localmente com os arquivos reais da extensão (<code>src/content/dual-subs.css</code> + <code>src/content/dual-subs.js</code>) em um player simulado.</sub>

## Capturas

| Legendas simultâneas | Aba Legendas | Aba Estilo (2 colunas, sem rolagem) |
|---|---|---|
| ![Duas legendas ativas](docs/assets/preview-dual.png) | ![Aba Legendas](docs/assets/panel-subs.png) | ![Aba Estilo](docs/assets/panel-style.png) |

## Recursos

- **Qualquer combinação de 2 legendas:** nativa + nativa, nativa + traduzida, ou **traduzida + traduzida** (ex.: Albanês + Português ou Albanês + Inglês ao mesmo tempo).
- **Tradução resiliente:** reutiliza o token do próprio player do YouTube (`pot`) quando disponível e ativa **tradução direta em lote** caso o endpoint `tlang` do YouTube atinja o limite (`HTTP 429`) ou retorne vazio.
- **Painel integrado ao player:** visual dark matte alinhado ao YouTube, sem blur exagerado, com abas **Legendas** e **Estilo**, ícones SVG consistentes, prévia ao vivo e botão **`CC²`** com indicador ativo discreto.
- **Customização completa de estilo:**
  - Fonte (`Roboto`, `Sem serifa`, `Arial`, `Verdana`, `Georgia`, `Monoespaçada`) e peso (`Normal`, `Médio`, `Negrito`).
  - Tamanho independente para cada linha (**12px – 60px**, padrão **30px**).
  - Cores independentes com seletor livre e atalhos rápidos com nome e estado selecionado.
  - Opacidade do fundo (**0% – 95%**), contorno preto no texto, altura (**20px – 260px**, padrão **100px**) e espaço entre linhas (**0px – 16px**).
  - Avisos suaves para evitar escolhas duplicadas ou texto ilegível, além de **Desfazer** ao restaurar estilo.
- **Acessibilidade e teclado:** rótulos `label`/`aria` em todos os controles, navegação por foco visível (`:focus-visible`), `ArrowLeft`/`ArrowRight` nas abas, **`Esc`** para fechar o painel e **`Alt + D`** para ligar ou desligar as legendas duplas.
- **Suporte e limitações:** funciona nas páginas desktop de `https://www.youtube.com/` (e abas diretas `/embed/...`). Iframes em sites de terceiros, Shorts, mobile web (`m.youtube.com`), lives e vídeos sem legenda no YouTube não são suportados atualmente.
- **Interface bilíngue:** inglês (`en`) por padrão e português do Brasil (`pt_BR`) automático conforme o idioma do navegador.
- **Popup na barra do navegador:** mostra o par de idiomas salvo, liga/desliga rapidamente e ajusta tamanho e altura ao vivo.

## Como instalar (Modo desenvolvedor)

1. Baixe ou clone este repositório.
2. Abra `chrome://extensions/` (Chrome), `brave://extensions/` (Brave) ou `edge://extensions/` (Edge).
3. Ative o **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta do projeto.

## Como usar

1. Abra um vídeo no YouTube.
2. Clique no botão **`CC²`** na barra inferior do player (ao lado do botão `CC` nativo).
3. Na aba **Legendas**, escolha a **Legenda 1 (cima)** e a **Legenda 2 (baixo)**. Use **Trocar ordem** para inverter.
4. Na aba **Estilo**, personalize fonte, peso, tamanhos, cores, fundo, contorno, altura e espaço entre linhas (com prévia imediata mesmo com o vídeo pausado).
5. Use **`Alt + D`** a qualquer momento para ligar/desligar rapidamente e **`Esc`** para fechar o painel.

## Estrutura do projeto

```text
├── manifest.json                 # Configuração Manifest V3 (v1.5.0)
├── _locales/                     # Traduções (en padrão, pt_BR)
│   ├── en/messages.json
│   └── pt_BR/messages.json
├── src/
│   ├── background/
│   │   └── service-worker.js     # Fila e tradução em lote (fallback)
│   ├── content/
│   │   ├── main-world.js         # Mundo MAIN: lê faixas e intercepta /api/timedtext
│   │   ├── dual-subs.js          # Overlay, painel acessível, fallback por slot e i18n
│   │   └── dual-subs.css         # Estilos do overlay e do painel no player
│   └── popup/
│       ├── popup.html            # Popup compacto na barra de ferramentas
│       ├── popup.css             # Estilos do popup
│       └── popup.js              # Lógica do popup
├── icons/                        # Ícones 16px, 48px e 128px
├── docs/
│   ├── PRIVACY.md                # Política de privacidade (EN + PT-BR)
│   ├── CHROME_WEB_STORE.md       # Kit de publicação na Chrome Web Store
│   ├── assets/                   # GIF animado e capturas do README
│   └── store/                    # Screenshots e promo tiles nas dimensões da loja
└── scripts/
    └── build.py                  # Gera o .zip limpo em release/
```

## Gerar pacote para Chrome Web Store

```bash
python3 scripts/build.py
```

O pacote limpo será gerado em `release/dual-subs-youtube-v1.5.0.zip`. Consulte [docs/CHROME_WEB_STORE.md](docs/CHROME_WEB_STORE.md) e [docs/PRIVACY.md](docs/PRIVACY.md).

## Privacidade

- **Sem telemetria, sem anúncios, sem servidor próprio.**
- Suas preferências ficam salvas apenas localmente em `chrome.storage.local`.
- Quando a tradução direta (fallback) é acionada, apenas o texto das falas próximas ao ponto de reprodução é enviado para `https://translate.googleapis.com`.

## Limitações conhecidas

- Vídeos sem nenhuma faixa de legenda disponível no YouTube não podem ser legendados por esta extensão.
- O endpoint `tlang` do YouTube possui limite de requisições (`HTTP 429`). Quando isso ocorre, a extensão ativa automaticamente a tradução direta e informa `2 legendas ativas (tradução direta)`.

## Licença

[MIT](LICENSE) — Extensão independente e open-source; não afiliada, endossada ou patrocinada pelo YouTube ou Google LLC.
