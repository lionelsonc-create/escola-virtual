# ============================================================================
# SCRIPT DE PUBLICACAO NO GITHUB - Escola Virtual
# ============================================================================
# COMO USAR:
# 1. Abra o PowerShell na pasta: C:\Users\lione\OneDrive\Desktop\Paginas\escola-virtual
# 2. Execute: .\publicar-github.ps1
# 3. Informe seu usuario do GitHub quando solicitado
# 4. Quando pedir senha, use um Personal Access Token (nao a senha da conta)
# ============================================================================

$repositorioNome = "escola-virtual"
$branchPrincipal = "main"
$caminhoProjeto = $PSScriptRoot

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  PUBLICACAO NO GITHUB - Escola Virtual" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# Verificar se esta na pasta correta
$localAtual = Get-Location
Write-Host "Local atual: $localAtual" -ForegroundColor Yellow

$gitignoreCaminho = Join-Path $caminhoProjeto ".gitignore"
if (-not (Test-Path $gitignoreCaminho)) {
    Write-Host "ERRO: Nao estou na pasta correta do projeto!" -ForegroundColor Red
    Write-Host "Execute este script dentro de: $caminhoProjeto" -ForegroundColor Red
    pause
    exit 1
}

Write-Host "Pasta do projeto confirmada!" -ForegroundColor Green
Write-Host ""

# Perguntar usuario do GitHub
$usuarioGitHub = Read-Host "Informe seu usuario do GitHub"

if ([string]::IsNullOrWhiteSpace($usuarioGitHub)) {
    Write-Host "ERRO: Usuario do GitHub nao pode estar vazio!" -ForegroundColor Red
    pause
    exit 1
}

$urlRemoto = "https://github.com/$usuarioGitHub/$repositorioNome.git"
Write-Host ""
Write-Host "Repositorio alvo: $urlRemoto" -ForegroundColor Yellow
Write-Host ""

# Inicializar git se necessario
$gitPasta = Join-Path $caminhoProjeto ".git"
if (-not (Test-Path $gitPasta)) {
    Write-Host "Inicializando repositorio git..." -ForegroundColor Yellow
    git init
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERRO ao executar git init" -ForegroundColor Red
        pause
        exit 1
    }
    Write-Host "Git inicializado!" -ForegroundColor Green
} else {
    Write-Host "Repositorio git ja existe!" -ForegroundColor Green
}

# Configurar remote
Write-Host ""
Write-Host "Configurando remote do GitHub..." -ForegroundColor Yellow
git remote remove origin 2>$null
git remote add origin $urlRemoto
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO ao adicionar remote!" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "Remote configurado!" -ForegroundColor Green

# Renomear branch para main
Write-Host ""
Write-Host "Renomeando branch para '$branchPrincipal'..." -ForegroundColor Yellow
git branch -M $branchPrincipal
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO ao renomear branch!" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "Branch renomeada!" -ForegroundColor Green

# Adicionar arquivos
Write-Host ""
Write-Host "Adicionando todos os arquivos..." -ForegroundColor Yellow
git add .
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO ao adicionar arquivos!" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "Arquivos adicionados!" -ForegroundColor Green

# Commit
Write-Host ""
Write-Host "Criando commit..." -ForegroundColor Yellow
$mensagemCommit = "feat: escola virtual multi-tenant - versao completa"

git commit -m $mensagemCommit
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO ao criar commit!" -ForegroundColor Red
    pause
    exit 1
}
Write-Host "Commit criado!" -ForegroundColor Green

# Push para o GitHub
Write-Host ""
Write-Host "Enviando para o GitHub..." -ForegroundColor Yellow
Write-Host "Quando pedir usuario: digite '$usuarioGitHub'" -ForegroundColor Yellow
Write-Host "Quando pedir senha: use um Personal Access Token" -ForegroundColor Yellow
Write-Host ""
Write-Host "Para criar um token:" -ForegroundColor Cyan
Write-Host "1. Acesse: https://github.com/settings/tokens" -ForegroundColor Cyan
Write-Host "2. Generate new token (classic)" -ForegroundColor Cyan
Write-Host "3. Selecione permissao: repo" -ForegroundColor Cyan
Write-Host "4. Copie o token gerado" -ForegroundColor Cyan
Write-Host ""

git push -u origin $branchPrincipal
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERRO ao fazer push!" -ForegroundColor Red
    Write-Host "Verifique se o repositorio existe e se voce tem permissao." -ForegroundColor Red
    pause
    exit 1
}

# Sucesso
Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host "  PUBLICACAO CONCLUIDA COM SUCESSO!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Seu repositorio esta disponivel em:" -ForegroundColor Cyan
Write-Host "  https://github.com/$usuarioGitHub/$repositorioNome" -ForegroundColor Cyan
Write-Host ""
Write-Host "Proximos passos:" -ForegroundColor Cyan
Write-Host "  1. Configure GitHub Actions (Settings -> Secrets)" -ForegroundColor Cyan
Write-Host "  2. Adicione DOCKERHUB_USERNAME e DOCKERHUB_TOKEN" -ForegroundColor Cyan
Write-Host "  3. Para futuras atualizacoes, execute novamente este script" -ForegroundColor Cyan
Write-Host ""

pause