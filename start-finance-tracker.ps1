$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repo

Start-Process PowerShell.exe -ArgumentList @(
    '-NoExit',
    '-Command',
    "Set-Location '$repo'; corepack pnpm dev"
)

Start-Sleep -Seconds 6
Start-Process 'http://localhost:5173/'
