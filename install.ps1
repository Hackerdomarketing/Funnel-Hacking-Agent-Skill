# ============================================================
# Instalador da Skill: Funnel Hacking Agent (Windows)
# Repositório: https://github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill
#
# Detecta e instala automaticamente tudo que for necessário:
# Node.js, Claude Code CLI, e a skill completa.
# ============================================================

$ErrorActionPreference = "Continue"

$REPO_GIT   = "https://github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill.git"
$REPO_ZIP   = "https://codeload.github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/zip/refs/heads/main"
$SKILL_DIR  = "$env:USERPROFILE\.claude\skills\funnel-hacking"
$CLAUDE_MD  = "$env:USERPROFILE\.claude\CLAUDE.md"

Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "   Instalando: Funnel Hacking Agent Skill       " -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Vou verificar tudo que precisa e instalar"
Write-Host "  automaticamente. Pode demorar alguns minutos"
Write-Host "  na primeira vez."
Write-Host ""

# ===============================================================
# FASE 1: VERIFICAR E INSTALAR PRE-REQUISITOS
# ===============================================================

Write-Host "-- FASE 1: Verificando pre-requisitos --" -ForegroundColor Cyan
Write-Host ""

# -- 1.1: Node.js ---------------------------------------------------
Write-Host ">> Verificando Node.js..." -ForegroundColor Yellow

$nodeAvailable = Get-Command node -ErrorAction SilentlyContinue

if ($nodeAvailable) {
    $nodeVersion = node --version
    Write-Host "  OK - Node.js ja esta instalado (versao $nodeVersion)" -ForegroundColor Green
} else {
    Write-Host "  Node.js nao encontrado. Tentando instalar..." -ForegroundColor Yellow

    # Tentar via winget (disponivel no Windows 10/11)
    $wingetAvailable = Get-Command winget -ErrorAction SilentlyContinue

    if ($wingetAvailable) {
        Write-Host "  Instalando Node.js via winget..." -ForegroundColor Yellow
        Write-Host "  (O Windows pode pedir sua confirmacao — clique em Sim)" -ForegroundColor Yellow
        Write-Host ""
        winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements 2>$null

        # Atualizar PATH para a sessao atual
        $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

        $nodeCheck = Get-Command node -ErrorAction SilentlyContinue
        if ($nodeCheck) {
            Write-Host "  OK - Node.js instalado com sucesso" -ForegroundColor Green
        } else {
            Write-Host "  Nao consegui detectar o Node.js apos instalacao." -ForegroundColor Yellow
            Write-Host "  Pode ser necessario fechar e reabrir o PowerShell." -ForegroundColor Yellow
            Write-Host "  A skill vai funcionar normalmente mesmo sem Node.js." -ForegroundColor Yellow
        }
    } else {
        Write-Host "  winget nao disponivel. Pulando instalacao do Node.js." -ForegroundColor Yellow
        Write-Host "  A skill funciona normalmente sem ele." -ForegroundColor Yellow
        Write-Host "  (Apenas funcoes avancadas ficarao desativadas)" -ForegroundColor Yellow
    }
}
Write-Host ""

# -- 1.2: Claude Code CLI -------------------------------------------
Write-Host ">> Verificando Claude Code..." -ForegroundColor Yellow

if (Test-Path "$env:USERPROFILE\.claude") {
    Write-Host "  OK - Claude Code ja esta configurado" -ForegroundColor Green
} else {
    Write-Host "  Pasta do Claude Code nao encontrada." -ForegroundColor Yellow

    $claudeAvailable = Get-Command claude -ErrorAction SilentlyContinue
    $npmAvailable = Get-Command npm -ErrorAction SilentlyContinue

    if ($claudeAvailable) {
        Write-Host "  OK - Claude Code CLI encontrado. Criando pasta..." -ForegroundColor Green
        New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude" | Out-Null
    } elseif ($npmAvailable) {
        Write-Host "  Instalando Claude Code via terminal..." -ForegroundColor Yellow
        npm install -g @anthropic-ai/claude-code 2>$null

        $claudeCheck = Get-Command claude -ErrorAction SilentlyContinue
        if ($claudeCheck) {
            Write-Host "  OK - Claude Code CLI instalado com sucesso" -ForegroundColor Green
        } else {
            Write-Host "  Nao consegui instalar o CLI, mas vou criar a pasta." -ForegroundColor Yellow
            Write-Host "  Voce pode usar o Claude Code pelo app desktop ou VS Code." -ForegroundColor Yellow
        }
        New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude" | Out-Null
    } else {
        Write-Host "  Criando a pasta do Claude Code..." -ForegroundColor Yellow
        Write-Host "  Quando voce abrir o Claude Code pela primeira vez," -ForegroundColor Yellow
        Write-Host "  ele vai reconhecer a skill automaticamente." -ForegroundColor Yellow
        New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.claude" | Out-Null
    }
}
Write-Host ""

Write-Host "-- Pre-requisitos prontos! --" -ForegroundColor Green
Write-Host ""

# ===============================================================
# FASE 2: INSTALAR A SKILL
# ===============================================================

Write-Host "-- FASE 2: Instalando a skill --" -ForegroundColor Cyan
Write-Host ""

# -- 2.1: Baixar a skill inteira de uma vez ---------------------------
# Um arquivo .zip do repositorio (tudo junto) em vez de arquivo por arquivo:
# assim vem todas as pecas do painel (assets\quadro-infinito, scripts\quadro, references).
Write-Host ">> Baixando a skill completa..." -ForegroundColor Yellow

# nome curto de proposito: o Windows limita o caminho inteiro a 260 letras
$PASTA_TEMPORARIA = Join-Path $env:TEMP ("fh" + [guid]::NewGuid().ToString("N").Substring(0,6))
New-Item -ItemType Directory -Force -Path $PASTA_TEMPORARIA | Out-Null
$PASTA_BAIXADA = $null

try {
    $ARQUIVO_ZIP = Join-Path $PASTA_TEMPORARIA "skill.zip"
    Invoke-WebRequest -Uri $REPO_ZIP -OutFile $ARQUIVO_ZIP -UseBasicParsing
    Expand-Archive -Path $ARQUIVO_ZIP -DestinationPath $PASTA_TEMPORARIA -Force
    $PASTA_BAIXADA = (Get-ChildItem -Path $PASTA_TEMPORARIA -Directory | Where-Object { $_.Name -like "Funnel-Hacking-Agent-Skill-*" } | Select-Object -First 1).FullName
} catch {
    $PASTA_BAIXADA = $null
}
if (-not $PASTA_BAIXADA -and (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "  Arquivo .zip indisponivel. Tentando com git..." -ForegroundColor Yellow
    $DESTINO_GIT = Join-Path $PASTA_TEMPORARIA "repositorio"
    git clone --depth 1 $REPO_GIT $DESTINO_GIT 2>$null
    if (Test-Path (Join-Path $DESTINO_GIT "SKILL.md")) { $PASTA_BAIXADA = $DESTINO_GIT }
}
if (-not $PASTA_BAIXADA -or -not (Test-Path (Join-Path $PASTA_BAIXADA "SKILL.md"))) {
    Write-Host "  ERRO - Nao consegui baixar a skill. Verifique a internet e rode o instalador de novo." -ForegroundColor Red
    Remove-Item -Recurse -Force $PASTA_TEMPORARIA -ErrorAction SilentlyContinue
    Write-Host "  A instalacao parou aqui. Nada foi alterado na pasta da skill." -ForegroundColor Red
    # "return" (e nao "exit"): quem rodou com irm | iex continua com a janela do PowerShell aberta
    return
}
Write-Host "  OK - Skill baixada" -ForegroundColor Green
# ferramentas de desenvolvimento do painel (scripts\quadro\dev\) nao vao para o computador de quem usa a skill
$PASTA_DEV = Join-Path $PASTA_BAIXADA "scripts\quadro\dev"
if (Test-Path $PASTA_DEV) { Remove-Item -Recurse -Force $PASTA_DEV }

# -- 2.2: Copiar para a pasta da skill --------------------------------
Write-Host ">> Copiando arquivos da skill..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "$SKILL_DIR\scripts"    | Out-Null
New-Item -ItemType Directory -Force -Path "$SKILL_DIR\references" | Out-Null
New-Item -ItemType Directory -Force -Path "$SKILL_DIR\assets"     | Out-Null

foreach ($ARQUIVO in @("SKILL.md", "README.md", "package.json", "package-lock.json", "VERSAO")) {
    $ORIGEM = Join-Path $PASTA_BAIXADA $ARQUIVO
    if (Test-Path $ORIGEM) { Copy-Item -Path $ORIGEM -Destination (Join-Path $SKILL_DIR $ARQUIVO) -Force }
}
# Pastas do painel: trocadas inteiras (nada velho sobra misturado com o novo)
foreach ($PASTA in @("assets\quadro-infinito", "scripts\quadro")) {
    $ORIGEM = Join-Path $PASTA_BAIXADA $PASTA
    $DESTINO = Join-Path $SKILL_DIR $PASTA
    if (Test-Path $ORIGEM) {
        if (Test-Path $DESTINO) { Remove-Item -Recurse -Force $DESTINO }
        New-Item -ItemType Directory -Force -Path $DESTINO | Out-Null
        Copy-Item -Path (Join-Path $ORIGEM "*") -Destination $DESTINO -Recurse -Force
    }
}
# Demais arquivos (scripts de pesquisa, references e o resto de assets): copiados por cima, sem apagar nada
foreach ($PASTA in @("scripts", "references", "assets")) {
    $ORIGEM = Join-Path $PASTA_BAIXADA $PASTA
    if (Test-Path $ORIGEM) { Copy-Item -Path (Join-Path $ORIGEM "*") -Destination (Join-Path $SKILL_DIR $PASTA) -Recurse -Force }
}
# instalacao nova: a atualizacao automatica (scripts\atualizar-skill.js) volta a conferir do zero
Remove-Item -Force (Join-Path $SKILL_DIR ".ultima-checagem-de-atualizacao") -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force $PASTA_TEMPORARIA -ErrorAction SilentlyContinue

Write-Host "  OK - SKILL.md, references\, scripts\ (com scripts\quadro\) e assets\quadro-infinito\ instalados" -ForegroundColor Green

# -- 2.3: Instalar dependencias npm ------------------------------------
Write-Host ">> Instalando dependencias da skill..." -ForegroundColor Yellow

$npmAvailable = Get-Command npm -ErrorAction SilentlyContinue

if ($npmAvailable) {
    Set-Location $SKILL_DIR
    $PLAYWRIGHT_OK = $false
    npm install --silent 2>$null
    if ($LASTEXITCODE -eq 0) {
        # navegador do Playwright: so serve para as miniaturas do painel (sem ele o painel usa as imagens originais)
        Write-Host "  Baixando o navegador do Playwright (para as miniaturas do painel) - pode demorar alguns minutos..." -ForegroundColor Yellow
        npx --yes playwright install chromium 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { $PLAYWRIGHT_OK = $true }
    }
    if ($PLAYWRIGHT_OK) {
        Write-Host "  OK - Dependencias instaladas (Playwright disponivel)" -ForegroundColor Green
    } else {
        Write-Host "  AVISO - As miniaturas por imagem ficam sem Playwright - o painel funciona mesmo assim (usa as imagens originais)." -ForegroundColor Yellow
    }
} else {
    Write-Host "  npm nao disponivel — pulando. A skill funciona normalmente."
    Write-Host "  (Apenas funcoes avancadas ficarao desativadas)"
}
Write-Host ""

# ===============================================================
# FASE 3: CONFIGURAR TRIGGERS
# ===============================================================

Write-Host "-- FASE 3: Configurando ativacao automatica --" -ForegroundColor Cyan
Write-Host ""

Write-Host ">> Configurando triggers no Claude Code..." -ForegroundColor Yellow

# Criar CLAUDE.md se nao existir
if (-not (Test-Path $CLAUDE_MD)) {
    New-Item -ItemType File -Force -Path $CLAUDE_MD | Out-Null
}

# Adicionar secao de triggers apenas se ainda nao existir
$claudeContent = Get-Content $CLAUDE_MD -Raw -ErrorAction SilentlyContinue

if (-not ($claudeContent -match "funnel-hacking")) {
    $triggerBlock = @"


## FUNNEL HACKING

Quando o usuario usar qualquer uma destas frases, ative a skill ``funnel-hacking``:

**Triggers de ativacao:**
- "funnel hacking", "ative o funnel hacking", "hacking de funil"
- "concorrentes", "descobrir concorrentes", "mapear concorrentes"
- "ofertas escaladas", "quem esta escalado"
- "mapear funil", "funil completo", "infiltrar funil"
- "baixar VSL", "capturar VSL", "VSL bloqueada"
- "buscar material", "buscar PDF", "baixar PDF", "encontrar livro"

**REGRA CRITICA:** SEMPRE usar a skill ``funnel-hacking`` quando o usuario pedir.
"@
    Add-Content -Path $CLAUDE_MD -Value $triggerBlock
    Write-Host "  OK - Triggers configurados" -ForegroundColor Green
} else {
    Write-Host "  OK - Triggers ja estavam configurados" -ForegroundColor Green
}
Write-Host ""

# ===============================================================
# CONCLUIDO
# ===============================================================

Write-Host "================================================" -ForegroundColor Green
Write-Host "                                                " -ForegroundColor Green
Write-Host "   Funnel Hacking instalado com sucesso!        " -ForegroundColor Green
Write-Host "                                                " -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Como usar:"
Write-Host ""
Write-Host "  1. Abra o Claude Code (VS Code, terminal, ou app desktop)"
Write-Host "  2. Digite: /funnel-hacking"
Write-Host "  3. Ou escreva naturalmente, ex: ""descobrir concorrentes"""
Write-Host ""
Write-Host "  Duvidas? Fale com quem te enviou este instalador." -ForegroundColor Cyan
Write-Host ""
