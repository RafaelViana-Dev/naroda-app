$ErrorActionPreference = "Stop"

Write-Host "=== NaRoda-App — Jogar no Celular pelo Wi-Fi de Casa ===" -ForegroundColor Cyan

# Detecta o IPv4 local (prioriza 192.168.* ou 10.* evitando vEthernet/loopback)
$lanCandidates = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object {
    $_.IPAddress -notlike '127.*' -and
    $_.IPAddress -notlike '169.254.*' -and
    $_.InterfaceAlias -notlike '*vEthernet*'
  } |
  Select-Object -ExpandProperty IPAddress

$lanIp = ($lanCandidates | Where-Object { $_ -like '192.168.*' } | Select-Object -First 1)
if (-not $lanIp) {
  $lanIp = ($lanCandidates | Select-Object -First 1)
}
if (-not $lanIp) {
  $lanIp = "localhost"
}

$apiUrl = "http://${lanIp}:3333"
$webUrl = "http://${lanIp}:8081"
$env:EXPO_PUBLIC_API_URL = $apiUrl

Write-Host "IP detectado na sua rede: $lanIp" -ForegroundColor Green
Write-Host "API Backend:              $apiUrl" -ForegroundColor Green
Write-Host "Abrir no celular (Web):   $webUrl" -ForegroundColor Yellow
Write-Host "(Certifique-se de que o celular e o PC estao no MESMO Wi-Fi!)" -ForegroundColor Gray

Write-Host "`n[1/3] Compilando @naroda/shared..." -ForegroundColor Cyan
pnpm --filter @naroda/shared build
if ($LASTEXITCODE -ne 0) {
  throw "Falha ao compilar @naroda/shared."
}

$rootDir = Resolve-Path (Join-Path $PSScriptRoot "..")
Write-Host "`n[2/3] Abrindo janela da API NestJS + Socket.IO..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$rootDir'; pnpm --filter @naroda/api dev"

Write-Host "`n[3/3] Iniciando Expo Web/LAN (pressione 'w' ou leia o QR Code no Expo Go)..." -ForegroundColor Cyan
Write-Host "Se o Firewall do Windows perguntar, clique em 'Permitir acesso' em Redes Privadas.`n" -ForegroundColor Yellow
pnpm --filter @naroda/mobile exec expo start --host lan --web
