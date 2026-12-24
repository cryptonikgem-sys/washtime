@echo off
setlocal
cd /d "%~dp0"
title WashTime
powershell.exe -NoProfile -Command "$runtime = (Get-Command node.exe -ErrorAction SilentlyContinue).Source; if (-not $runtime) { $runtime = Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | ForEach-Object { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1 }; if (-not $runtime) { Write-Host 'Install Node.js 24.2 or newer.'; exit 1 }; & $runtime --env-file-if-exists=.env server.mjs; exit $LASTEXITCODE"
if errorlevel 1 pause
