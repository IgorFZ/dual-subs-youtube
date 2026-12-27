# Chrome Web Store — Kit de Publicação (v1.5.0)

Textos, justificativas de permissão, declarações de privacidade e assets prontos para copiar e colar no **Chrome Web Store Developer Dashboard**.

> **URL pública da Política de Privacidade (já no GitHub):**
> `https://github.com/IgorFZ/dual-subs-youtube/blob/main/docs/PRIVACY.md`

---

## 1. Informações da Loja (Store Listing)

- **Nome (igual ao `_locales/en/messages.json`):** `Dual Subs for YouTube`
  *(Nota: se um revisor pedir remoção da marca "YouTube" do título, uma alternativa segura pronta é `CC2 Dual Subtitles`.)*
- **Description no `manifest.json` (`_locales/en/messages.json`, usada automaticamente pela CWS como resumo — 119 chars ≤ 132):**
  `Show any two YouTube subtitles simultaneously—native or translated—with clean in-player controls and full text styling.`
- **Resumo PT-BR (`_locales/pt_BR/messages.json` — 115 chars ≤ 132):**
  `Exiba duas legendas simultâneas no YouTube (nativas ou traduzidas) com controles no player e estilo personalizável.`
- **Categoria:** `Productivity` → `Tools` (ou `Education`)
- **Idioma padrão da loja:** **`English`** *(a extensão agora suporta `en` por padrão e `pt_BR` automaticamente via `_locales/`!)*
- **Homepage URL:** `https://github.com/IgorFZ/dual-subs-youtube`
- **Support URL:** `https://github.com/IgorFZ/dual-subs-youtube/issues`

### Descrição detalhada (EN — pronta para colar)

```text
Dual Subs for YouTube is a lightweight, open-source extension that displays any two YouTube subtitle tracks at the same time—stacked cleanly inside the desktop video player—without accounts, ads, paywalls, or distracting sidebars.

KEY FEATURES
• Combine any two subtitles: native + native, native + translated, or two auto-translated languages simultaneously (for example, Albanian + Portuguese or English + Spanish).
• Native-feeling in-player controls: click the CC² button next to YouTube's built-in CC icon to pick languages and customize the look.
• Resilient translation: uses YouTube's caption tracks first, with a toggleable Google Translate fallback (External translation fallback) if YouTube's auto-translation track fails or hits HTTP 429 rate limits.
• Full text styling (2-column panel, no scrolling): font family, weight, independent sizes (12px–60px, default 30px), independent colors with named swatches, background opacity (0%–95%, default 75%), black text outline, line spacing, and height (20px–260px, default 100px).
• Live preview inside the Style tab—adjust typography even while paused.
• Smart persistence: remembers your languages and gracefully matches manual or auto-generated tracks across videos.
• Bilingual UI: automatically displays in English or Portuguese (Brazil) matching your browser language.
• Keyboard friendly: Alt+D toggles dual subtitles on/off, Esc closes the panel, and ArrowLeft/ArrowRight navigate tabs with visible focus rings.

LIMITATIONS
• Works on desktop https://www.youtube.com/ watch pages (and standalone /embed/... tabs). Third-party iframe embeds, YouTube Shorts, mobile web (m.youtube.com), live streams, and videos without existing YouTube captions are not currently supported.

PRIVACY & SIMPLICITY
• Zero accounts, zero ads, zero telemetry, zero developer-owned servers.
• Preferences stay local in chrome.storage.local.
• Open-source (MIT License): https://github.com/IgorFZ/dual-subs-youtube

DISCLAIMER
Independent open-source extension. Not affiliated with, endorsed by, or sponsored by YouTube or Google LLC.
```

### Descrição detalhada (PT-BR — opcional para localização PT-BR na loja)

```text
Dual Subs for YouTube é uma extensão leve e open-source que exibe duas legendas simultâneas no player desktop do YouTube — empilhadas de forma limpa — sem conta, sem anúncios, sem assinatura e sem painéis laterais pesados.

RECURSOS PRINCIPAIS
• Qualquer combinação de 2 legendas: nativa + nativa, nativa + traduzida ou dois idiomas traduzidos ao mesmo tempo (ex.: Albanês + Português ou Inglês + Espanhol).
• Controles integrados ao player: clique no botão CC² ao lado do ícone CC padrão do YouTube.
• Tradução resiliente: aproveita as legendas do próprio YouTube primeiro, com fallback opcional do Google Translate (Tradução externa) caso a tradução automática do YouTube falhe ou retorne HTTP 429.
• Estilo completo (painel em 2 colunas, sem rolagem): fonte, peso, tamanho independente (12px–60px, padrão 30px), cores independentes com atalhos nomeados, opacidade do fundo (0%–95%, padrão 75%), contorno preto, espaço entre linhas e altura (20px–260px, padrão 100px).
• Prévia ao vivo na aba Estilo mesmo com o vídeo pausado.
• Interface bilíngue automática (Inglês ou Português do Brasil conforme o idioma do navegador).
• Atalhos e acessibilidade: Alt+D liga/desliga, Esc fecha o painel e foco de teclado visível.

LIMITAÇÕES
• Funciona nas páginas desktop de https://www.youtube.com/ (e abas diretas /embed/...). Iframes em sites de terceiros, Shorts, mobile web (m.youtube.com), transmissões ao vivo e vídeos sem legenda no YouTube não são suportados atualmente.

PRIVACIDADE
• Sem conta, sem anúncios, sem telemetria e sem servidor próprio.
• Preferências salvas localmente em chrome.storage.local.
• Código aberto (MIT): https://github.com/IgorFZ/dual-subs-youtube

AVISO
Extensão independente e open-source. Não afiliada, endossada ou patrocinada pelo YouTube ou pelo Google LLC.
```

---

## 2. Aba "Privacy Practices" (Declarações e Justificativas)

- **Single purpose description:**
  `Display two simultaneous subtitle tracks inside the desktop YouTube video player with customizable typography, colors, and positioning.`

- **Permission justifications:**
  - **`storage`**:
    `Stores user preferences (selected subtitle languages, font, sizes, colors, background opacity, outline, spacing, height, external fallback toggle, and enabled state) locally on the user's device.`
  - **`https://translate.googleapis.com/translate_a/*`**:
    `Used solely for the toggleable external translation fallback ("External translation fallback" in the CC² panel) to translate short batches of subtitle text when YouTube's built-in auto-translation track fails to load. Sent with credentials omitted and no referrer.`
  - **Host match (`https://www.youtube.com/*`)**:
    `Reads caption track metadata from the active desktop YouTube player and renders the dual subtitle overlay and CC² settings panel on desktop YouTube pages.`

- **Remote code (`Are you using remote code?`):** **`No`** (todo JS/CSS está no pacote local).

- **Data usage checkboxes (transparência fiel ao código!):**
  - **Marque `Website content`** *(conteúdo do site — apenas se mantiver o fallback externo ativo)* e explique no uso limitado:
    `Short subtitle text cues from the active YouTube video are sent transiently to translate.googleapis.com solely to render requested translations when YouTube's native auto-translation fails. Never stored, sold, or used for ads. Users can disable this in the CC² panel.`
  - Todas as demais categorias (identificação, saúde, financeiro, autenticação, comunicações, localização, histórico, atividade do usuário): **NÃO coletado**.
  - Marque as **3 certificações obrigatórias** no rodapé.

- **Aviso sobre revisão:** `translate.googleapis.com` (`client=gtx`) é um endpoint não-oficial. Como ele está **explicitamente documentado e desativável pelo usuário**, a transparência aumenta muito; se um revisor pedir remoção dele no futuro, a evolução natural é a **Translator API nativa do Chrome** (on-device) ou chave própria do usuário.

---

## 3. Assets em `docs/store/` (RGB PNG sem canal alfa)

| Arquivo | Dimensão | Uso na Chrome Web Store |
|---|---|---|
| `icons/icon128.png` | `128×128` | Ícone da loja (pelo `manifest.json`) |
| `docs/store/cws-1-dual-subtitles.png` | `1280×800` | Screenshot 1 — Duas legendas ativas |
| `docs/store/cws-2-languages-panel.png` | `1280×800` | Screenshot 2 — Aba Legendas + botão `CC²` |
| `docs/store/cws-3-style-panel.png` | `1280×800` | Screenshot 3 — Aba Estilo em 2 colunas sem scroll |
| `docs/store/cws-4-popup.png` | `1280×800` | Screenshot 4 — Popup rápido |
| `docs/store/promo-small-440x280.png` | `440×280` | Small Promo Tile |
| `docs/store/promo-marquee-1400x560.png` | `1400×560` | Marquee Promo Tile (opcional) |
| `docs/assets/demo.gif` | `860×484` | GIF animado (`281 KB`) para README/GitHub |

*(Nota: se publicar com idioma padrão **English**, recomendamos opcionalmente subir também capturas do painel em inglês na aba padrão e usar `cws-2/3/4` na localização PT-BR.)*

---

## 4. Pacote pronto para upload

- `release/dual-subs-youtube-v1.5.0.zip` (gerado por `python3 scripts/build.py` e anexado na Release **`v1.5.0`** no GitHub)
- `manifest.json` com `description` de **119 caracteres** (dentro do limite de 132!), `default_locale: "en"`, `_locales/en` + `_locales/pt_BR`, `minimum_chrome_version: "111"` e permissões mínimas!
