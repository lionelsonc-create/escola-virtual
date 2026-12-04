# ============================================================
# Script de deploy do backend Escola Virtual no Fly.io
# O PostgreSQL roda dentro do container, com dados no volume.
# Uso: execute no PowerShell dentro da pasta escola-virtual
# ============================================================

$ErrorActionPreference = "Stop"

Write-Host "1/4 - Login no Fly.io..."
flyctl auth login

Write-Host "2/4 - Configurar secrets do backend..."
# JWT_SECRET e a chave usada para assinar os tokens de login.
flyctl secrets set JWT_SECRET="escola-virtual-$(Get-Random)-segredo" -a escola-virtual

Write-Host "3/4 - Deploy do backend no Fly.io..."
flyctl deploy -a escola-virtual --remote-only --ha=false

Write-Host "4/4 - Verificar health check..."
Start-Sleep -Seconds 20
curl.exe -s https://escola-virtual.fly.dev/health

Write-Host ""
Write-Host "============================================"
Write-Host "DEPLOY FINALIZADO!"
Write-Host "============================================"
Write-Host "Backend: https://escola-virtual.fly.dev/health"
Write-Host "Frontend: https://lionelsonc-create.github.io/escola-virtual/"
Write-Host ""
Write-Host "Login Master: master@escolavirtual.com / Master@123"
Write-Host "Login Admin: admin@escolamodelo.edu.br / Admin@123"
Write-Host "============================================"
