$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
$bat = Join-Path $repo 'start-finance-tracker.bat'
$action = New-ScheduledTaskAction -Execute $bat
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -Hidden -AllowStartIfOnBatteries

Register-ScheduledTask `
    -TaskName 'Finance Tracker' `
    -Description 'Starts the local Finance Tracker API and web app at sign-in.' `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -User $env:USERNAME `
    -Force

Write-Output 'Created a Windows Task Scheduler entry named "Finance Tracker".'
