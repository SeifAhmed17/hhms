# Builds the frontend and the API into one site and publishes it to MonsterASP with Web Deploy.
# Needs, next to this script (both stay out of git):
#   api-settings.json  - the database connection string, and N8nWebhookUrl (the n8n booking
#                        webhook; booking WhatsApp messages are sent only when it is set)
#   *.publishsettings  - the Web Deploy profile downloaded from the MonsterASP panel
# -BuildOnly stops after the build, to try the site locally.
param([switch]$BuildOnly)
$ErrorActionPreference = 'Stop'

# Runs a tool; its warnings on stderr are not failures, its exit code is.
function Invoke-Step([scriptblock]$Command, [string]$Failure) {
  $ErrorActionPreference = 'Continue'
  & $Command
  if ($LASTEXITCODE) { throw $Failure }
}
$here = $PSScriptRoot
$repo = Split-Path $here
$out = Join-Path $env:TEMP 'hhms-site'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }

Invoke-Step { dotnet publish (Join-Path $repo 'backend\HHMS.Api') -c Release -o $out } 'dotnet publish failed.'

# The app calls the API on its own address, so no CORS setup is needed.
Push-Location (Join-Path $repo 'frontend')
try {
  if (-not (Test-Path node_modules)) { Invoke-Step { npm ci } 'npm ci failed.' }
  $env:VITE_API_BASE_URL = '/api/v1'
  $env:VITE_USE_MOCKS = 'false'
  Invoke-Step { npm run build } 'Frontend build failed.'
} finally {
  Remove-Item Env:VITE_API_BASE_URL, Env:VITE_USE_MOCKS -ErrorAction SilentlyContinue
  Pop-Location
}
New-Item -ItemType Directory (Join-Path $out 'wwwroot') -Force | Out-Null
Copy-Item (Join-Path $repo 'frontend\dist\*') (Join-Path $out 'wwwroot') -Recurse
if ($BuildOnly) { Write-Host "Built in $out"; return }

$settingsPath = Join-Path $here 'api-settings.json'
$settings = Get-Content $settingsPath -Raw | ConvertFrom-Json
if (-not $settings.ConnectionString -or $settings.ConnectionString -like '*PASTE*') {
  throw "Paste the MonsterASP database connection string into $settingsPath first."
}

# The token signing key is made once and kept in api-settings.json, so logins survive a redeploy.
if (-not $settings.JwtKey) {
  $bytes = New-Object byte[] 48
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $settings.JwtKey = [Convert]::ToBase64String($bytes)
  $settings | ConvertTo-Json | Set-Content $settingsPath -Encoding UTF8
}

$profileFile = Get-ChildItem $here -Filter *.publishsettings | Select-Object -First 1
if (-not $profileFile) { throw "Put the .publishsettings file from MonsterASP in $here first." }
$publish = ([xml](Get-Content $profileFile.FullName)).publishData.publishProfile |
  Where-Object { $_.publishMethod -eq 'MSDeploy' } | Select-Object -First 1

# Server-only settings: migrate and load demo data on start (both skip work already done).
$serverSettings = @{
  ConnectionStrings        = @{ DefaultConnection = $settings.ConnectionString }
  Jwt                      = @{ Key = $settings.JwtKey }
  MigrateDatabaseOnStartup = $true
  SeedDemoData             = $true
}
if ($settings.N8nWebhookUrl) { $serverSettings.N8n = @{ AppointmentWebhookUrl = $settings.N8nWebhookUrl } }
else { Write-Warning 'N8nWebhookUrl is empty in api-settings.json: no booking messages will be sent.' }
$serverSettings | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $out 'appsettings.Production.json') -Encoding UTF8

$msdeploy = 'C:\Program Files\IIS\Microsoft Web Deploy V3\msdeploy.exe'
$site = $publish.msdeploySite
# The profile's address may leave out the Web Deploy port.
$server = if ($publish.publishUrl -match ':\d+$') { $publish.publishUrl } else { "$($publish.publishUrl):8172" }
Invoke-Step {
  & $msdeploy -verb:sync "-source:contentPath=$out" `
    "-dest:contentPath=$site,computerName=https://$server/msdeploy.axd?site=$site,userName=$($publish.userName),password=$($publish.userPWD),authType=Basic" `
    -allowUntrusted -enableRule:AppOffline
} 'Web Deploy failed.'
Write-Host "Deployed to $($publish.destinationAppUrl)"
