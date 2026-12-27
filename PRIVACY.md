# Privacy Policy — Dual Subs for YouTube

*Last updated: December 27, 2026*

**Dual Subs for YouTube** is an open-source browser extension designed solely to display two subtitle tracks simultaneously inside the YouTube video player.

## 1. Data Collection & Tracking
- **We do not collect, store, sell, or share personal information.**
- **No analytics, no telemetry, no advertising, no user accounts, and no developer-owned backend servers.**

## 2. Local Storage
Your extension preferences (selected languages, font family, font size, colors, background opacity, outline, spacing, height, and enabled state) are stored **exclusively on your device** using `chrome.storage.local`. This data never leaves your browser through our extension.

## 3. Third-Party Network Requests
To provide dual subtitles, the extension makes requests only to:
1. **YouTube (`youtube.com`)**: reads caption track metadata and fetches subtitle text for the video you are currently watching, reusing your browser's existing YouTube player session.
2. **Google Translate (`translate.googleapis.com`)**: **only when** YouTube's built-in auto-translation endpoint is unavailable or rate-limited (e.g., `HTTP 429`), the extension sends short batches of subtitle cue text (without user identifiers, browsing history, or account cookies) to translate them on demand for display.

## 4. Permissions Explained
- **`storage`**: saves your subtitle and style preferences locally.
- **`*://*.youtube.com/*`**: injects the subtitle overlay and in-player `CC²` controls into YouTube video pages.
- **`https://translate.googleapis.com/*`**: used only as a fallback translator when YouTube's own auto-translation endpoint fails or returns `HTTP 429`.

## 5. Contact & Source Code
The full source code is publicly auditable on GitHub:
https://github.com/IgorFZ/dual-subs-youtube

For privacy questions, open an issue in the repository above.

---

# Política de Privacidade — Dual Subs for YouTube (PT-BR)

*Última atualização: 27 de dezembro de 2026*

O **Dual Subs for YouTube** é uma extensão open-source criada exclusivamente para exibir duas legendas simultâneas dentro do player de vídeos do YouTube.

## 1. Coleta de dados e rastreamento
- **Não coletamos, armazenamos, vendemos ou compartilhamos dados pessoais.**
- **Sem analytics, sem telemetria, sem anúncios, sem login e sem servidor próprio.**

## 2. Armazenamento local
Suas preferências (idiomas escolhidos, fonte, tamanho, cores, opacidade do fundo, contorno, espaçamento, altura e estado ativo/desativado) ficam salvas **apenas no seu navegador**, via `chrome.storage.local`.

## 3. Requisições a terceiros
Para exibir as legendas duplas, a extensão se comunica apenas com:
1. **YouTube (`youtube.com`)**: lê as faixas de legenda e baixa os textos do vídeo que você está assistindo, reaproveitando a sessão do próprio player.
2. **Google Translate (`translate.googleapis.com`)**: **somente quando** a tradução automática nativa do YouTube está indisponível ou em limite de requisições (`HTTP 429`), envia pequenos lotes do texto das falas próximas ao ponto de reprodução (sem cookies de conta, histórico ou identificadores pessoais) para exibir a tradução.

## 4. Permissões
- **`storage`**: salva suas configurações localmente.
- **`*://*.youtube.com/*`**: exibe as duas legendas e o botão **`CC²`** dentro do player do YouTube.
- **`https://translate.googleapis.com/*`**: tradução de fallback quando o endpoint nativo do YouTube falha ou retorna `HTTP 429`.

## 5. Contato e código-fonte
Código público e auditável:
https://github.com/IgorFZ/dual-subs-youtube

Em caso de dúvidas, abra uma issue no repositório.
