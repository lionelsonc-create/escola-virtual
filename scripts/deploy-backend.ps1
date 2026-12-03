# ============================================================
# Script de deploy do backend Escola Virtual no Fly.io
# Uso: execute no PowerShell dentro da pasta do projeto
# ============================================================

Write-Host "1/5 - Login no Fly.io..."
fly auth login

Write-Host "2/5 - Gerar token de deploy..."
fly auth token

Write-Host "3/5 - Criar PostgreSQL no Fly (regiao: Sao Paulo)..."
fly postgres create -n escola-virtual-db -r gru

Write-Host "4/5 - Configurar secrets do backend..."
# O DATABASE_URL vem da criacao do Postgres do passo 3, ex:
# postgresql://escola_virtual:senha@fly.io:5432/escola_virtual
fly secrets set DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME" JWT_SECRET="<SUA_SENHA_JWT>" BNCC_API_KEY="<SUA_CHAVE_BNCC>" FRONTEND_URL="https://lionelsonc-create.github.io" -a escola-virtual-backend

Write-Host "5/5 - Deploy do backend no Fly.io..."
fly deploy -a escola-virtual-backend

Write-Host ""
Write-Host "============================================"
Write-Host "DEPLOY FINALIZADO!"
Write-Host "============================================"
Write-Host "Backend: https://escola-virtual-backend.fly.dev/health"
Write-Host "Frontend: https://lionelsonc-create.github.io/escola-virtual/"
Write-Host ""
Write-Host "Login Master: master@escolavirtual.com / Master@123"
Write-Host "Login Admin: admin@escolamodelo.edu.br / Admin@123"
Write-Host "============================================"
