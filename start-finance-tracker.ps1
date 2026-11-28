$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repo

if (-not (Test-Path (Join-Path $repo '.env'))) {
    Write-Error "Missing .env in $repo. Complete the first-time setup in README.md."
    return
}

$browserJob = Start-Job -ArgumentList 'http://localhost:5173/', 'http://127.0.0.1:3000/' -ScriptBlock {
    param($webUrl, $apiUrl)

    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        try {
            $webResponse = Invoke-WebRequest -UseBasicParsing -Uri $webUrl -TimeoutSec 2
            $apiResponse = Invoke-WebRequest -UseBasicParsing -Uri $apiUrl -TimeoutSec 2
            if ($webResponse.StatusCode -eq 200 -and $apiResponse.StatusCode -eq 200) {
                Start-Process $webUrl
                return
            }
            Start-Sleep -Seconds 2
        } catch {
            Start-Sleep -Seconds 2
        }
    }
}

corepack pnpm dev
$devExitCode = $LASTEXITCODE

if ($browserJob.State -eq 'Running') {
    Stop-Job $browserJob
}
Remove-Job $browserJob

if ($devExitCode -ne 0) {
    Write-Error "Finance Tracker stopped with exit code $devExitCode."
}
