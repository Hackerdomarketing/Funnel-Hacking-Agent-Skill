#!/bin/bash
# ============================================================
# download-vsl.sh — Captura de VSL bloqueada para Funnel Hacking
# Suporta: Vturb, ConvertAI, Bunny.net, HLS/M3U8, players customizados
# ============================================================
#
# USO:
#   ./download-vsl.sh <URL_DA_PAGINA> [nome-do-arquivo]
#   ./download-vsl.sh <URL_M3U8_DIRETA> [nome-do-arquivo]
#
# EXEMPLOS:
#   ./download-vsl.sh https://example.com/vsl               # Detecta automaticamente
#   ./download-vsl.sh https://example.com/vsl minha-vsl     # Nome customizado
#   ./download-vsl.sh "https://cdn.vturb.com.br/.../index.m3u8" vsl-concorrente
#
# METODOS (em ordem de tentativa):
#   1. yt-dlp direto na URL da pagina (detecta Vturb, Bunny, Wistia, Vimeo, etc.)
#   2. yt-dlp com cookies do Chrome (para conteudo autenticado)
#   3. yt-dlp com user-agent de browser
#   4. ffmpeg direta em URL m3u8 (se URL passada for m3u8)
#   5. Instrucoes para extracao manual via DevTools
# ============================================================

set -e

# ─── Cores ───────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ─── Argumentos ──────────────────────────────────────────────
URL="${1}"
NOME="${2:-vsl-$(date +%Y%m%d-%H%M%S)}"
OUTPUT_DIR="./vsls-capturados"
UA_NAVEGADOR="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36"

if [ -z "$URL" ]; then
    echo -e "${RED}ERRO: URL nao fornecida.${NC}"
    echo ""
    echo "Uso: $0 <URL_DA_PAGINA_OU_M3U8> [nome-do-arquivo]"
    echo ""
    echo "Exemplos:"
    echo "  $0 https://example.com/vsl"
    echo "  $0 https://cdn.vturb.com.br/videos/abc123/index.m3u8 concorrente-x"
    exit 1
fi

# ─── Pasta temporaria privada (Mac, Linux e Git Bash) ────────
TMPDIR_DL="$(mktemp -d 2>/dev/null || mktemp -d -t dlvsl)"
trap 'rm -rf "$TMPDIR_DL"' EXIT

# ─── Helpers ─────────────────────────────────────────────────
log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_ok()      { echo -e "${GREEN}[OK]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[AVISO]${NC} $1"; }
log_error()   { echo -e "${RED}[ERRO]${NC} $1"; }
log_section() { echo -e "\n${BOLD}${CYAN}══ $1 ══${NC}\n"; }

# ─── Verificar dependencias ───────────────────────────────────
check_deps() {
    local missing=0

    if ! command -v yt-dlp &>/dev/null; then
        log_error "yt-dlp nao encontrado. Instale com: brew install yt-dlp"
        missing=1
    fi

    if ! command -v ffmpeg &>/dev/null; then
        log_error "ffmpeg nao encontrado. Instale com: brew install ffmpeg"
        missing=1
    fi

    if ! command -v ffprobe &>/dev/null; then
        log_warn "ffprobe nao encontrado (vem junto com o ffmpeg) — a validacao de duracao pos-download sera pulada."
    fi

    [ $missing -eq 1 ] && exit 1
    log_ok "Dependencias OK (yt-dlp $(yt-dlp --version), ffmpeg disponivel)"
}

# ─── Criar pasta de output ────────────────────────────────────
setup_output() {
    mkdir -p "$OUTPUT_DIR"
    log_info "Output: $OUTPUT_DIR/"
}

# ─── Detectar se URL e M3U8 direto ───────────────────────────
is_m3u8_url() {
    echo "$1" | grep -qiE "\.(m3u8|m3u)(\?|$)"
}

# ─── Auxiliares do Metodo 0 (testados em tests/quadro/download-vsl.test.js) ──
# Pega o primeiro m3u8 do ConvertAI dentro de um player.js. A faixa de
# caracteres e fechada (letras, numeros, / _ . -) para nao engolir codigo
# minificado que venha colado depois da URL.
extrair_m3u8_de_js() {
    grep -oE 'cdn\.converteai\.net/[A-Za-z0-9/_.-]+main\.m3u8' "$1" | head -1 || true
}

# Pega a duracao (campo finish:N) do player.js. Vazio vira 0 (desconhecida).
extrair_duracao_de_js() {
    local DUR
    DUR=$(grep -oE 'finish:[0-9]+' "$1" | head -1 | grep -oE '[0-9]+' || true)
    echo "${DUR:-0}"
}

# Escolhe a melhor variante. BEST_DUR comeca em -1: se nenhuma variante
# informar duracao, a primeira com m3u8 ganha (em vez de descartar tudo).
considerar_variante() {
    local DUR="${1:-0}" M3U8="$2"
    if [ -n "$M3U8" ] && [ "$DUR" -gt "${BEST_DUR:--1}" ]; then
        BEST_DUR=$DUR
        BEST_M3U8="https://$M3U8"
    fi
}

# ─── Metodo 0: Detectar A/B test do Vturb moderno ────────────
# Roda ANTES de qualquer outro metodo. Quando detecta A/B test ativo,
# escolhe a variante de maior duracao como m3u8 alvo. Salva URL em $AB_M3U8_URL.
# Se nao detectar A/B test, retorna 1 e os outros metodos seguem normalmente.
metodo_zero_detectar_abtest() {
    log_section "Metodo 0: Detectar A/B test do Vturb"
    AB_M3U8_URL=""

    # So faz sentido em URL de pagina, nao em URL m3u8 direta
    if is_m3u8_url "$URL"; then
        log_info "URL ja e m3u8 direto — pulando deteccao de A/B test"
        return 1
    fi

    local TMP_HTML="$TMPDIR_DL/pagina.html"
    local TMP_LAZY="$TMPDIR_DL/lazy.js"
    local TMP_AB="$TMPDIR_DL/abtest.js"

    log_info "Salvando HTML da pagina para analise..."
    curl -sL -A "$UA_NAVEGADOR" "$URL" -o "$TMP_HTML" || {
        log_warn "Falha ao baixar HTML — Metodo 0 abortado"
        return 1
    }

    # Sinal 1: prefixo 'ab-' no ID do player Vturb
    local HASH_AB
    HASH_AB=$(grep -oE 'vturb-smartplayer[^>]*id="ab-[a-f0-9]+"' "$TMP_HTML" \
              | grep -oE 'ab-[a-f0-9]+' | head -1 | sed 's/ab-//')

    if [ -z "$HASH_AB" ]; then
        log_info "Player Vturb sem prefixo 'ab-' (nao ha A/B test detectavel) — prosseguindo aos metodos seguintes"
        rm -f "$TMP_HTML"
        return 1
    fi

    log_warn "Detectado prefixo 'ab-' no player Vturb: hash=$HASH_AB"
    log_info "Provavelmente ha A/B test ativo — o m3u8 do HTML estatico pode ser apenas fallback"

    # Sinal 2: URL do JS lazy do LiteSpeed (comum em WordPress + Elementor + Vturb)
    local LAZY_JS
    LAZY_JS=$(grep -oE 'https://[A-Za-z0-9/_.:-]+/litespeed/js/[a-f0-9]+\.js\?ver=[A-Za-z0-9._-]*' "$TMP_HTML" | head -1)

    if [ -z "$LAZY_JS" ]; then
        log_warn "JS lazy do LiteSpeed nao encontrado — A/B test pode existir mas nao e acessivel por este caminho"
        rm -f "$TMP_HTML"
        return 1
    fi

    log_info "Baixando JS lazy: $LAZY_JS"
    curl -sL -A "$UA_NAVEGADOR" "$LAZY_JS" -o "$TMP_LAZY" || {
        log_warn "Falha ao baixar JS lazy"
        rm -f "$TMP_HTML"
        return 1
    }

    # Buscar URL do dispatcher A/B no JS lazy
    local DISPATCHER_URL
    DISPATCHER_URL=$(grep -oE 'scripts\.converteai\.net/[a-f0-9-]+/ab-test/[a-f0-9]+/player\.js' "$TMP_LAZY" | head -1)

    if [ -z "$DISPATCHER_URL" ]; then
        log_warn "URL do dispatcher A/B nao encontrada no JS lazy"
        rm -f "$TMP_HTML" "$TMP_LAZY"
        return 1
    fi

    DISPATCHER_URL="https://${DISPATCHER_URL}"
    log_ok "Dispatcher A/B encontrado: $DISPATCHER_URL"

    curl -sL -A "$UA_NAVEGADOR" "$DISPATCHER_URL" -o "$TMP_AB" || {
        log_warn "Falha ao baixar dispatcher A/B"
        rm -f "$TMP_HTML" "$TMP_LAZY"
        return 1
    }

    local ORG_ID
    ORG_ID=$(echo "$DISPATCHER_URL" | grep -oE '[a-f0-9-]{36}' | head -1)

    # Listar variantes (cada variante tem proprio player.js)
    local VARIANTES
    VARIANTES=$(grep -oE 'players/[a-f0-9]{24}' "$TMP_AB" | sort -u | grep -oE '[a-f0-9]{24}' || true)

    if [ -z "$VARIANTES" ]; then
        log_warn "Dispatcher nao revelou IDs de variantes — abortando Metodo 0"
        rm -f "$TMP_HTML" "$TMP_LAZY" "$TMP_AB"
        return 1
    fi

    log_info "Variantes A/B encontradas:"
    BEST_M3U8=""
    BEST_DUR=-1

    for VAR_ID in $VARIANTES; do
        local VAR_PLAYER_URL="https://scripts.converteai.net/${ORG_ID}/players/${VAR_ID}/v4/player.js"
        local VAR_JS="$TMPDIR_DL/var-${VAR_ID}.js"
        curl -sL -A "$UA_NAVEGADOR" "$VAR_PLAYER_URL" -o "$VAR_JS"

        local VAR_M3U8
        VAR_M3U8=$(extrair_m3u8_de_js "$VAR_JS")
        local VAR_DUR
        VAR_DUR=$(extrair_duracao_de_js "$VAR_JS")

        echo -e "  ${CYAN}Variante $VAR_ID${NC} — duracao=${VAR_DUR}s m3u8=$VAR_M3U8"

        considerar_variante "$VAR_DUR" "$VAR_M3U8"

        rm -f "$VAR_JS"
    done

    rm -f "$TMP_HTML" "$TMP_LAZY" "$TMP_AB"

    if [ -n "$BEST_M3U8" ]; then
        AB_M3U8_URL="$BEST_M3U8"
        if [ "$BEST_DUR" -gt 0 ]; then
            log_ok "Variante de maior duracao escolhida (${BEST_DUR}s): $AB_M3U8_URL"
        else
            log_warn "Nenhuma variante informou a duracao — escolhida a primeira com m3u8: $AB_M3U8_URL"
        fi
        return 0
    fi

    log_warn "Nenhuma variante teve m3u8 extraivel"
    return 1
}

# ─── Validacao pos-download de duracao ───────────────────────
# Avisa quando o video baixado tem duracao suspeita (curta).
# Nao bloqueia — apenas informa o usuario.
validar_duracao_pos_download() {
    local ARQUIVO="$1"
    [ -f "$ARQUIVO" ] || return 0

    local DUR
    DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$ARQUIVO" 2>/dev/null) || DUR=""
    DUR=${DUR%%$'\n'*}
    DUR=${DUR//[[:space:]]/}
    # Arredonda decimais (ex.: 1523.48 -> 1523)
    if [[ "$DUR" =~ ^[0-9]+\.[0-9]+$ ]]; then
        DUR=$(awk -v d="$DUR" 'BEGIN { printf "%d", d + 0.5 }')
    fi

    log_section "Validacao pos-download"

    if [[ ! "$DUR" =~ ^[0-9]+$ ]]; then
        log_warn "⚪ duração desconhecida — conferir à mão (ffprobe ausente ou sem leitura de duracao em: $ARQUIVO)"
        return 0
    fi

    log_info "Duracao do video: ${DUR}s"

    if [ "$DUR" -lt 180 ]; then
        log_warn "🔴 RISCO ALTO: video tem menos de 3 minutos."
        log_warn "VSLs de captura no mercado BR geralmente tem 15-50 min."
        log_warn "PROVAVELMENTE este e um teaser/upsell/fallback — NAO necessariamente, mas suspeito."
        log_warn "AÇÃO RECOMENDADA: rodar Metodo 0 (detectar A/B test) ou investigar players secundarios."
    elif [ "$DUR" -lt 600 ]; then
        log_warn "🟡 RISCO MEDIO: video entre 3-10 min."
        log_warn "Pode ser upsell pos-checkout ou VSL real de produto de baixo ticket."
        log_warn "AÇÃO RECOMENDADA: ler primeiras linhas da transcricao. Sinais de upsell:"
        log_warn "  - 'novos alunos que estao entrando hoje'"
        log_warn "  - 'antes que essa pagina expire'"
        log_warn "  - 'adicionar ao seu pedido'"
        log_warn "  - '12 vezes de R\$'"
    else
        log_ok "🟢 RISCO BAIXO: duracao (${DUR}s) consistente com VSL de captura padrao BR."
    fi
}

# ─── Achar o arquivo que o yt-dlp/ffmpeg realmente salvou ────
# O yt-dlp pode salvar em .mkv/.webm em vez de .mp4. Recebe o caminho SEM
# extensao e devolve o arquivo mais novo que comeca assim (ignora .part/.ytdl).
achar_arquivo_baixado() {
    local BASE="$1" ACHADO
    ACHADO=$(ls -t "$BASE".* 2>/dev/null | grep -v -E '\.(part|ytdl)$' | head -1 || true)
    echo "${ACHADO:-$BASE.mp4}"
}

# ─── Metodo 1: yt-dlp automatico ─────────────────────────────
metodo_ytdlp_auto() {
    log_section "Metodo 1: yt-dlp — Deteccao automatica"
    log_info "Tentando extrair video automaticamente de: $URL"
    log_info "Suporta: Vturb, Bunny.net, Wistia, Vimeo, YouTube, players HLS customizados"

    # Primeiro, listar formatos disponíveis
    log_info "Verificando formatos disponíveis..."
    if yt-dlp --list-formats "$URL" 2>/dev/null | head -20; then
        log_ok "Formatos detectados. Baixando melhor qualidade..."
        if yt-dlp \
            --format "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best" \
            --merge-output-format mp4 \
            --output "$OUTPUT_DIR/${NOME}.%(ext)s" \
            --no-playlist \
            --no-warnings \
            "$URL"; then
            log_ok "Download concluido: $OUTPUT_DIR/${NOME}.mp4"
            return 0
        fi
    fi

    log_warn "Metodo 1 falhou — tentando proximo..."
    return 1
}

# ─── Metodo 2: yt-dlp com User-Agent de browser real ─────────
metodo_ytdlp_browser() {
    log_section "Metodo 2: yt-dlp — User-Agent de browser"
    log_info "Simulando navegador para bypass de deteccao de bot..."

    if yt-dlp \
        --user-agent "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36" \
        --add-header "Referer:$URL" \
        --add-header "Accept-Language:pt-BR,pt;q=0.9,en;q=0.8" \
        --format "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best" \
        --merge-output-format mp4 \
        --output "$OUTPUT_DIR/${NOME}-m2.%(ext)s" \
        --no-playlist \
        "$URL"; then
        log_ok "Download concluido: $OUTPUT_DIR/${NOME}-m2.mp4"
        return 0
    fi

    log_warn "Metodo 2 falhou — tentando proximo..."
    return 1
}

# ─── Metodo 3: yt-dlp com cookies do Chrome ──────────────────
metodo_ytdlp_cookies() {
    log_section "Metodo 3: yt-dlp — Cookies do Chrome"
    log_info "Usando cookies do Chrome para conteudo autenticado..."
    log_warn "Chrome precisa estar FECHADO para este metodo funcionar"

    if yt-dlp \
        --cookies-from-browser chrome \
        --format "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best" \
        --merge-output-format mp4 \
        --output "$OUTPUT_DIR/${NOME}-m3.%(ext)s" \
        --no-playlist \
        "$URL" 2>/dev/null; then
        log_ok "Download concluido: $OUTPUT_DIR/${NOME}-m3.mp4"
        return 0
    fi

    log_warn "Metodo 3 falhou — tentando proximo..."
    return 1
}

# ─── Metodo 4: ffmpeg direto em M3U8 ─────────────────────────
metodo_ffmpeg_m3u8() {
    local M3U8_URL="${1:-$URL}"
    log_section "Metodo 4: ffmpeg — Stream HLS/M3U8 direto"
    log_info "URL M3U8: $M3U8_URL"

    OUTPUT_FILE="$OUTPUT_DIR/${NOME}-m4.mp4"

    # Tenta download normal primeiro
    log_info "Tentativa 4a: Stream HLS padrao..."
    if ffmpeg \
        -protocol_whitelist file,http,https,tcp,tls,crypto \
        -user_agent "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" \
        -i "$M3U8_URL" \
        -c copy \
        -bsf:a aac_adtstoasc \
        "$OUTPUT_FILE" -y 2>/dev/null; then
        log_ok "Download concluido: $OUTPUT_FILE"
        return 0
    fi

    # Tenta com referer
    log_info "Tentativa 4b: Com Referer header..."
    if ffmpeg \
        -protocol_whitelist file,http,https,tcp,tls,crypto \
        -headers "Referer: $URL\r\nUser-Agent: Mozilla/5.0\r\n" \
        -i "$M3U8_URL" \
        -c copy \
        "$OUTPUT_FILE" -y 2>/dev/null; then
        log_ok "Download concluido: $OUTPUT_FILE"
        return 0
    fi

    log_warn "Metodo 4 falhou — tentando proximo..."
    return 1
}

# ─── Instrucoes manuais (fallback final) ─────────────────────
instrucoes_manuais() {
    log_section "Metodo 5: Extracao manual via DevTools (fallback)"
    echo ""
    echo -e "${BOLD}Passo a passo para capturar M3U8 manualmente:${NC}"
    echo ""
    echo -e "${YELLOW}1.${NC} Abra o Chrome/Firefox com DevTools (F12)"
    echo -e "${YELLOW}2.${NC} Va na aba ${BOLD}Network${NC}"
    echo -e "${YELLOW}3.${NC} No campo de filtro, digite: ${BOLD}m3u8${NC}"
    echo -e "${YELLOW}4.${NC} Abra a pagina: ${BOLD}$URL${NC}"
    echo -e "${YELLOW}5.${NC} DE PLAY no video"
    echo -e "${YELLOW}6.${NC} Copie a URL da requisicao m3u8 que aparecer"
    echo ""
    echo -e "${BOLD}Depois execute:${NC}"
    echo -e "  ${GREEN}$0 \"<URL_M3U8_COPIADA>\" $NOME${NC}"
    echo ""
    echo -e "${BOLD}OU use diretamente com ffmpeg:${NC}"
    echo -e "  ${GREEN}ffmpeg -protocol_whitelist file,http,https,tcp,tls,crypto -i \"<URL_M3U8>\" -c copy $OUTPUT_DIR/${NOME}.mp4${NC}"
    echo ""
    echo -e "${BOLD}Extensoes de navegador que capturam M3U8 automaticamente:${NC}"
    echo -e "  ${CYAN}Chrome:${NC} HLS Downloader — https://chromewebstore.google.com/detail/hls-downloader/hkbifmjmkohpemgdkknlbgmnpocooogp"
    echo -e "  ${CYAN}Firefox:${NC} Live Stream Downloader — https://addons.mozilla.org/en-US/firefox/addon/live-stream-downloader/"
    echo -e "  ${CYAN}Chrome:${NC} Stream Recorder — https://www.hlsloader.com/"
    echo ""
    echo -e "${BOLD}Para streams Vturb especificamente:${NC}"
    echo -e "  O Vturb serve via CDN (geralmente Bunny.net ou CloudFront)"
    echo -e "  A URL m3u8 normalmente tem formato:"
    echo -e "  ${CYAN}https://[id].vturb.com.br/videos/[hash]/[qualidade]/index.m3u8${NC}"
    echo -e "  ${CYAN}https://cdn-[id].bunnycdn.com/[path]/index.m3u8${NC}"
    echo ""
    echo -e "${BOLD}Para ConvertAI:${NC}"
    echo -e "  URL m3u8 normalmente: ${CYAN}https://[cdn].convertai.com.br/[hash]/playlist.m3u8${NC}"
}

# ─── Extrair URL M3U8 de pagina via yt-dlp ───────────────────
extrair_url_stream() {
    log_section "Extraindo URL do stream (para uso manual)"
    log_info "Tentando extrair URL direta do video..."

    if STREAM_URL=$(yt-dlp -g "$URL" 2>/dev/null | head -1); then
        if [ -n "$STREAM_URL" ]; then
            log_ok "URL do stream encontrada:"
            echo -e "  ${GREEN}$STREAM_URL${NC}"
            echo ""
            log_info "Voce pode usar esta URL diretamente com ffmpeg ou salvar em outro dispositivo"
            return 0
        fi
    fi

    log_warn "Nao foi possivel extrair URL do stream automaticamente"
    return 1
}

# ─── MAIN ─────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}${CYAN}║        DOWNLOAD-VSL — Funnel Hacking Toolkit        ║${NC}"
echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
log_info "URL alvo: $URL"
log_info "Nome do arquivo: $NOME"
echo ""

check_deps
setup_output

# Se URL ja e M3U8 direto, pular para ffmpeg
if is_m3u8_url "$URL"; then
    log_info "URL M3U8 detectada — usando ffmpeg direto"
    if metodo_ffmpeg_m3u8 "$URL"; then
        validar_duracao_pos_download "$OUTPUT_DIR/${NOME}-m4.mp4"
        exit 0
    fi
    instrucoes_manuais
    exit 1
fi

# Sequencia de metodos para URL de pagina
SUCCESS=0
ARQUIVO_BASE=""
ARQUIVO_FINAL=""

# Metodo 0 — detectar A/B test do Vturb (essencial para Vturb moderno com prefixo 'ab-')
if metodo_zero_detectar_abtest && [ -n "$AB_M3U8_URL" ]; then
    log_info "Metodo 0 detectou A/B test e escolheu variante de maior duracao."
    log_info "Baixando via ffmpeg a partir da URL m3u8 da variante: $AB_M3U8_URL"
    if metodo_ffmpeg_m3u8 "$AB_M3U8_URL"; then
        SUCCESS=1
        ARQUIVO_BASE="$OUTPUT_DIR/${NOME}-m4"
    else
        log_warn "O download da variante escolhida falhou. Existe uma variante melhor, tente na mao:"
        log_warn "  $0 \"$AB_M3U8_URL\" $NOME"
    fi
fi

# Cascata de metodos tradicionais (so executa se Metodo 0 nao resolveu)
if [ $SUCCESS -eq 0 ]; then
    metodo_ytdlp_auto    && { SUCCESS=1; ARQUIVO_BASE="$OUTPUT_DIR/${NOME}"; }
fi
if [ $SUCCESS -eq 0 ]; then
    metodo_ytdlp_browser && { SUCCESS=1; ARQUIVO_BASE="$OUTPUT_DIR/${NOME}-m2"; }
fi
if [ $SUCCESS -eq 0 ]; then
    metodo_ytdlp_cookies && { SUCCESS=1; ARQUIVO_BASE="$OUTPUT_DIR/${NOME}-m3"; }
fi

# Tentar extrair URL do stream como bonus
if [ $SUCCESS -eq 0 ]; then
    extrair_url_stream
    instrucoes_manuais
    exit 1
fi

# Validacao pos-download (sempre rodar) — usa o arquivo real, seja qual for a extensao
ARQUIVO_FINAL="$(achar_arquivo_baixado "$ARQUIVO_BASE")"
validar_duracao_pos_download "$ARQUIVO_FINAL"

echo ""
log_ok "VSL capturada com sucesso em: $OUTPUT_DIR/"
echo -e "${BOLD}Dica:${NC} Use vlc ou QuickTime para assistir o video offline"
