# Chrome Web Store — Kit de Publicação (v1.4.2)

Este arquivo reúne todos os textos, justificativas de permissão, declarações de privacidade e assets prontos para copiar e colar no **Chrome Web Store Developer Dashboard**.

> **Link público da Política de Privacidade (já no GitHub):**
> `https://github.com/IgorFZ/dual-subs-youtube/blob/main/PRIVACY.md`

---

## 1. Informações da Loja (Store Listing)

- **Nome (igual ao `manifest.json`):** `Dual Subs for YouTube`
- **Resumo / Short description (EN — ≤ 132 chars):**
  `Show any two YouTube subtitles simultaneously—native or translated—with clean in-player controls and full text styling.`
  *(118 caracteres)*
- **Resumo / Short description (PT-BR — ≤ 132 chars):**
  `Exiba duas legendas simultâneas no YouTube (nativas ou traduzidas) com controles no player e estilo personalizável.`
  *(115 caracteres)*
- **Categoria:** `Productivity` → `Tools` (ou `Education`)
- **Idioma padrão:** English (ou Português — Brasil)
- **Site / Homepage URL:** `https://github.com/IgorFZ/dual-subs-youtube`
- **Support URL:** `https://github.com/IgorFZ/dual-subs-youtube/issues`

### Descrição detalhada (EN — pronta para colar)

```text
Dual Subs for YouTube is a lightweight, open-source extension that displays any two YouTube subtitle tracks at the same time—stacked cleanly inside the player—without accounts, ads, paywalls, or distracting sidebars.

KEY FEATURES
• Combine any two subtitles: native + native, native + translated, or two auto-translated languages simultaneously (for example, Albanian + Portuguese or English + Spanish).
• Native-feeling in-player controls: click the CC² button next to YouTube's built-in CC icon to pick languages and customize the look.
• Resilient translation: uses YouTube's caption tracks first and automatically falls back to lightweight batched translation if YouTube's auto-translate endpoint is rate-limited (HTTP 429).
• Full text styling (2-column panel, no scrolling): font family, weight, independent sizes (12px–60px, default 30px), independent colors with quick swatches, background opacity (0%–95%), black text outline, line spacing, and height (20px–260px, default 100px).
• Live preview inside the Style tab—adjust typography even while paused.
• Smart persistence: remembers your languages and gracefully matches manual or auto-generated tracks across videos.
• Keyboard friendly: press Alt+D to toggle dual subtitles on/off and Esc to close the panel; arrow keys navigate tabs with visible focus states.
• Broad YouTube support: works on watch pages (/watch?v=...), Shorts (/shorts/...), and embeds (/embed/...).

PRIVACY & SIMPLICITY
• Zero accounts, zero ads, zero telemetry, zero developer-owned servers.
• Preferences stay local in chrome.storage.local.
• Open-source (MIT License): https://github.com/IgorFZ/dual-subs-youtube
```

### Descrição detalhada (PT-BR — opcional para localização)

```text
Dual Subs for YouTube é uma extensão leve e open-source que exibe duas legendas simultâneas no YouTube — uma embaixo da outra, dentro do próprio player — sem conta, sem anúncios, sem assinatura e sem painéis laterais pesados.

RECURSOS PRINCIPAIS
• Qualquer combinação de 2 legendas: nativa + nativa, nativa + traduzida ou dois idiomas traduzidos ao mesmo tempo (ex.: Albanês + Português ou Inglês + Espanhol).
• Controles integrados ao player: clique no botão CC² ao lado do ícone CC padrão do YouTube.
• Tradução resiliente: aproveita as legendas do próprio YouTube e ativa tradução direta em lote caso o endpoint de tradução automática do YouTube atinja o limite (HTTP 429).
• Estilo completo (painel em 2 colunas, sem rolagem): fonte, peso, tamanho independente (12px–60px, padrão 30px), cores independentes com atalhos rápidos, opacidade do fundo (0%–95%), contorno preto, espaço entre linhas e altura (20px–260px, padrão 100px).
• Prévia ao vivo na aba Estilo mesmo com o vídeo pausado.
• Persistência inteligente entre vídeos e suporte a /watch, /shorts e /embed.
• Atalhos e acessibilidade: Alt+D liga/desliga as legendas duplas, Esc fecha o painel e foco de teclado visível.

PRIVACIDADE
• Sem conta, sem anúncios, sem telemetria e sem servidor próprio.
• Preferências salvas apenas localmente em chrome.storage.local.
• Código aberto (MIT): https://github.com/IgorFZ/dual-subs-youtube
```

---

## 2. Aba "Privacy Practices" (Declarações e Justificativas)

- **Single purpose description:**
  `Display two simultaneous subtitle tracks inside the YouTube video player with customizable typography, colors, and positioning.`

- **Permission justifications:**
  - **`storage`**:
    `Stores user preferences (selected subtitle languages, font, sizes, colors, opacity, spacing, height, and toggle state) locally on the user's device.`
  - **`*://*.youtube.com/*`**:
    `Reads caption track metadata from the active YouTube video player and renders the dual subtitle overlay and CC² settings panel inside YouTube watch, Shorts, and embed pages.`
  - **`https://translate.googleapis.com/*`**:
    `Optional fallback used solely to translate short batches of subtitle text when YouTube's built-in auto-translation endpoint returns HTTP 429 or an empty response. No personal data or cookies are sent.`

- **Remote code (`Are you using remote code?`):** **`No`** (todo o código JS/CSS está empacotado localmente no `.zip`).

- **Data usage checkboxes:**
  - Marque **NO / não coleta** para todas as categorias de dados pessoais (identificação, saúde, financeiro, autenticação, comunicações, localização, histórico de navegação, atividade do usuário).
  - Marque as **3 certificações obrigatórias** no rodapé (uso permitido, não venda, não transferência indevida).

- **Aviso importante sobre revisão:** o endpoint `translate.googleapis.com` (`client=gtx`) é não-oficial. A maioria das extensões simples passa, mas se um revisor da CWS questionar essa permissão em alguma atualização futura, a alternativa mais segura será substituir o fallback pela **Translator API nativa do Chrome** ou por chave opcional do usuário (Google Cloud Translation / DeepL).

---

## 3. Assets visuais prontos (em `store/` — RGB PNG sem canal alfa)

| Arquivo | Dimensão | Uso na Chrome Web Store |
|---|---|---|
| `icons/icon128.png` | `128×128` | Ícone da loja (automático pelo `manifest.json`) |
| `store/cws-1-dual-subtitles.png` | `1280×800` | Screenshot 1 — Duas legendas ativas |
| `store/cws-2-languages-panel.png` | `1280×800` | Screenshot 2 — Aba Legendas + botão `CC²` |
| `store/cws-3-style-panel.png` | `1280×800` | Screenshot 3 — Aba Estilo em 2 colunas sem scroll |
| `store/cws-4-popup.png` | `1280×800` | Screenshot 4 — Popup rápido na barra do navegador |
| `store/promo-small-440x280.png` | `440×280` | Small Promo Tile (obrigatório p/ destaque) |
| `store/promo-marquee-1400x560.png` | `1400×560` | Marquee Promo Tile (opcional) |
| `assets/demo.gif` | `860×484` | GIF animado leve (`281 KB`) para GitHub / divulgação |

*(Nota: a Chrome Web Store aceita screenshots PNG/JPEG estáticos — o `demo.gif` é ideal para o README e redes sociais; na página da loja você pode opcionalmente colar o link de um vídeo do YouTube se gravar um depois.)*

---

## 4. Pacote pronto para upload

- Arquivo `.zip` limpo (sem `.git`, `README.md`, `store/`, `assets/`):
  `release/dual-subs-youtube-v1.4.2.zip` (também anexado na Release **`v1.4.2`** no GitHub).

## 5. Passo a passo para publicar

1. Acesse o [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) e pague a taxa única de **US$ 5** (uma vez só).
2. Clique em **New item** → faça upload de `dual-subs-youtube-v1.4.2.zip`.
3. Preencha **Store listing** com os textos da seção 1 e suba as 4 screenshots (`1280×800`) + `promo-small-440x280.png` (+ `promo-marquee-1400x560.png` opcional).
4. Preencha **Privacy practices** com os textos da seção 2 e a URL pública:
   `https://github.com/IgorFZ/dual-subs-youtube/blob/main/PRIVACY.md`
5. Em **Distribution**, escolha **Public** (ou **Unlisted** se quiser testar primeiro só com link direto).
6. Clique em **Submit for review** (em geral a revisão leva de 1 a 3 dias úteis).
