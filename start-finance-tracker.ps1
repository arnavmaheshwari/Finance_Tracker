$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repo

if (-not (Test-Path (Join-Path $repo '.env'))) {
    Write-Error "Missing .env in $repo. Complete the first-time setup in README.md."
    return
}

$databaseLine = Get-Content (Join-Path $repo '.env') |
    Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
    Select-Object -First 1
if (-not $databaseLine) {
    Write-Error "DATABASE_URL is missing from $repo\.env."
    return
}

$databaseUrl = ($databaseLine -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
if ($databaseUrl -notmatch '^sqlserver://(?<host>[^:;/]+)(?::(?<port>\d+))?') {
    Write-Error 'Could not determine the SQL Server host and port from DATABASE_URL.'
    return
}
$databaseHost = $Matches.host
$databasePort = if ($Matches.port) { [int]$Matches.port } else { 1433 }
$databaseDeadline = (Get-Date).AddSeconds(120)
$databaseReady = $false
$databaseError = ''

Write-Output "Waiting for SQL Server at ${databaseHost}:$databasePort..."
while ((Get-Date) -lt $databaseDeadline -and -not $databaseReady) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $connect = $client.BeginConnect($databaseHost, $databasePort, $null, $null)
        if ($connect.AsyncWaitHandle.WaitOne(1500, $false)) {
            $client.EndConnect($connect)
            $databaseReady = $true
        } else {
            $databaseError = 'Connection timed out.'
        }
    } catch {
        $databaseError = $_.Exception.Message
    } finally {
        $client.Dispose()
    }

    if (-not $databaseReady) {
        Start-Sleep -Seconds 2
    }
}

if (-not $databaseReady) {
    Write-Error "SQL Server at ${databaseHost}:$databasePort did not become reachable within 120 seconds. Check that the SQL Server service is running. Last connection error: $databaseError"
    return
}

Write-Output 'SQL Server is ready.'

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
