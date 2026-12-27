# Privacy Policy — Dual Subs for YouTube

*Last updated: December 27, 2026*

**Dual Subs for YouTube** is an independent, open-source browser extension designed solely to display two subtitle tracks simultaneously inside the desktop YouTube video player. It is **not affiliated with, endorsed by, or sponsored by YouTube or Google LLC**.

## 1. Data Collection & Tracking
- **We do not operate any backend server, analytics, telemetry, user accounts, or advertising.**
- We do not sell, rent, or transfer user data for advertising, profiling, or creditworthiness purposes.

## 2. Local Storage
Your extension preferences (selected languages, font family, font sizes, colors, background opacity, outline, spacing, height, external translation fallback toggle, and enabled state) are stored **exclusively on your device** via `chrome.storage.local`.

## 3. Network Requests & Third-Party Services
1. **YouTube (`https://www.youtube.com`)**: reads caption track metadata and fetches subtitle text for the video you are currently watching, using same-origin requests within your existing YouTube player session. YouTube cookies stay strictly on `https://www.youtube.com`.
2. **Google Translate (`https://translate.googleapis.com/translate_a/*`)**: when the user keeps **External translation fallback** enabled (default: on, toggleable inside the `CC²` panel) and YouTube's built-in auto-translation track fails to load (e.g., `HTTP 429`, empty response, timeout, or error), the extension sends short batches of subtitle cue text via internal extension messaging (`src/background/service-worker.js`) with `credentials: "omit"` and `referrerPolicy: "no-referrer"` solely to display the requested translation. Standard HTTP metadata (IP address, User-Agent, source/target language codes) and the subtitle text itself reach Google servers under Google's Privacy Policy.

## 4. Permissions Explained
- **`storage`**: saves your subtitle and style preferences locally on your device.
- **`https://translate.googleapis.com/translate_a/*`**: used for the toggleable external translation fallback when YouTube's own auto-translation track fails to load.
- **Content script (`https://www.youtube.com/*`)**: injects the subtitle overlay and `CC²` controls on desktop YouTube pages.

## 5. Contact & Source Code
Full source code is publicly auditable under the MIT License:
https://github.com/IgorFZ/dual-subs-youtube

For privacy questions, open an issue in the repository above.

---

# Política de Privacidade — Dual Subs for YouTube (PT-BR)

*Última atualização: 27 de dezembro de 2026*

O **Dual Subs for YouTube** é uma extensão independente e open-source criada exclusivamente para exibir duas legendas simultâneas no player desktop do YouTube. **Não é afiliada, endossada ou patrocinada pelo YouTube ou pelo Google LLC.**

## 1. Coleta de dados e rastreamento
- **Não operamos servidor próprio, analytics, telemetria, login ou anúncios.**
- Não vendemos, alugamos nem transferimos dados pessoais para publicidade ou criação de perfil.

## 2. Armazenamento local
Suas preferências (idiomas escolhidos, fonte, tamanhos, cores, opacidade do fundo, contorno, espaçamento, altura, opção de tradução externa de fallback e estado ativo/desativado) ficam salvas **apenas no seu navegador**, via `chrome.storage.local`.

## 3. Requisições de rede e terceiros
1. **YouTube (`https://www.youtube.com`)**: lê os metadados das faixas de legenda e busca os textos do vídeo atual em requisições `same-origin` na sua própria sessão do YouTube (cookies permanecem apenas em `https://www.youtube.com`).
2. **Google Translate (`https://translate.googleapis.com/translate_a/*`)**: enquanto a opção **Tradução externa (fallback)** estiver ativa (pode ser desativada no painel `CC²`) e a tradução automática nativa do YouTube falhar (ex.: `HTTP 429`, resposta vazia, timeout ou erro), pequenos lotes do texto das falas próximas ao ponto de reprodução são enviados via `src/background/service-worker.js` com `credentials: "omit"` e `referrerPolicy: "no-referrer"`, apenas para exibir a tradução. Metadados HTTP padrão (IP, User-Agent, par de idiomas) e o texto enviado chegam aos servidores do Google sob a Política de Privacidade do Google.

## 4. Permissões
- **`storage`**: salva suas configurações localmente.
- **`https://translate.googleapis.com/translate_a/*`**: usada apenas pelo fallback opcional de tradução externa.
- **Content script (`https://www.youtube.com/*`)**: exibe as duas legendas e o botão **`CC²`** nas páginas desktop do YouTube.

## 5. Contato e código-fonte
Código público e auditável sob licença MIT:
https://github.com/IgorFZ/dual-subs-youtube

Em caso de dúvidas, abra uma issue no repositório.
