param(
  [string]$ApiUrl = ""
)

$ErrorActionPreference = "Stop"

Write-Host "=== NaRoda-App — Gerador de APK Android (Expo EAS Cloud Free) ===" -ForegroundColor Cyan

if ($ApiUrl) {
  $env:EXPO_PUBLIC_API_URL = $ApiUrl
  Write-Host "API configurada para o build: $ApiUrl" -ForegroundColor Green
} else {
  Write-Host "Dica: para multiplayer no 4G/churrasco, passe -ApiUrl 'https://seu-backend.onrender.com'" -ForegroundColor Yellow
}

Write-Host "`n[1/3] Compilando @naroda/shared..." -ForegroundColor Cyan
pnpm --filter @naroda/shared build
if ($LASTEXITCODE -ne 0) {
  throw "Falha ao compilar @naroda/shared."
}

Write-Host "`n[2/3] Verificando login gratuito na Expo..." -ForegroundColor Cyan
$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$whoami = & npx --yes eas-cli@latest whoami 2>&1
$whoamiCode = $LASTEXITCODE
$ErrorActionPreference = $prevErrorAction

if ($whoamiCode -ne 0 -or ($whoami -match "Not logged in")) {
  Write-Host "Voce ainda nao esta logado na Expo. Vamos abrir o login agora (conta 100% gratis)..." -ForegroundColor Yellow
  npx --yes eas-cli@latest login
  if ($LASTEXITCODE -ne 0) {
    throw "Login na Expo cancelado ou falhou."
  }
} else {
  Write-Host "Logado como: $whoami" -ForegroundColor Green
}

Write-Host "`n[3/3] Disparando build gratuito do APK na nuvem (perfil preview)..." -ForegroundColor Cyan
Push-Location (Join-Path $PSScriptRoot "..\apps\mobile")
try {
  npx --yes eas-cli@latest build --platform android --profile preview
  if ($LASTEXITCODE -ne 0) {
    throw "O build do APK na Expo falhou. Verifique as mensagens acima."
  }
  Write-Host "`nPronto! Use o link ou QR Code exibido acima para baixar o APK no seu Android." -ForegroundColor Green
} finally {
  Pop-Location
}
