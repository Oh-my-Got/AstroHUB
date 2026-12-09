param([string]$MachineConfig = "$PSScriptRoot/../../.deployment-local/demo-machine.json",[switch]$Build)
. "$PSScriptRoot/Common.ps1"
Read-DemoConfig $MachineConfig
New-Item -ItemType Directory -Force $m.runDirectory | Out-Null
$stateFile=Join-Path $m.runDirectory 'state.json'
if(Test-Path $stateFile){throw 'Deployment state exists; stop/recover that run first'}
foreach($port in @($d.backendPort,$d.frontendPort,$d.proxyPort,$m.databasePort)){Assert-FreePort $port}
& "$($m.postgresBin)/pg_ctl.exe" -D $m.postgresData status *> $null
if($LASTEXITCODE -eq 0){throw 'Dedicated cluster is already running; launcher will not adopt it'}
$state=@{postgresData=$m.postgresData;databaseStarted=$false;processes=@()}
function Save-State { $state | ConvertTo-Json -Depth 5 | Set-Content $stateFile }
function Check([string]$Name,[string]$Command,[string[]]$Arguments) {
 # Windows PowerShell wraps redirected native stderr as error records.
 $ErrorActionPreference = 'Continue'
 $PSNativeCommandUseErrorActionPreference = $false
 & $Command @Arguments *> "$($m.runDirectory)/$Name.log"
 if($LASTEXITCODE -ne 0){throw "$Name failed; inspect private log"}
 Write-Host "PASS $Name"
}
function Start-App([string]$Kind) {
 $stop=Join-Path $m.runDirectory "$Kind.stop"
 if(Test-Path $stop){Remove-Item -LiteralPath $stop}
 $args=@("$PSScriptRoot/service.mjs",$Kind,$m.applicationRoot,"$($m.runDirectory)/machine.resolved.json",$manifestPath,$stop)
 $p=Start-Process $m.node -ArgumentList ($args | ForEach-Object {'"'+$_+'"'}) -WindowStyle Hidden -PassThru -RedirectStandardOutput "$($m.runDirectory)/$Kind.log" -RedirectStandardError "$($m.runDirectory)/$Kind-error.log"
 $state.processes+=Record-Process $p $Kind;Save-State;return $p
}
$old=@{};foreach($k in @('NODE_OPTIONS','NODE_ENV','DATABASE_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','YOUTUBE_API_KEY','TWITCH_CLIENT_ID','TWITCH_CLIENT_SECRET','NGROK_AUTHTOKEN','SITE_URL','FRONTEND_ORIGIN','BACKEND_URL','ASTRO_TELEMETRY_DISABLED','PATH')){$old[$k]=[Environment]::GetEnvironmentVariable($k)}
$ownsState=$false
try {
 $reservation=[IO.File]::Open($stateFile,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 $reservation.Dispose();$ownsState=$true;Save-State
 foreach($k in @('NODE_OPTIONS','DATABASE_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','YOUTUBE_API_KEY','TWITCH_CLIENT_ID','TWITCH_CLIENT_SECRET','NGROK_AUTHTOKEN')){[Environment]::SetEnvironmentVariable($k,$null)}
 $env:PATH="$(Split-Path $m.node);$env:PATH";$env:NODE_ENV='production';$env:ASTRO_TELEMETRY_DISABLED='1'
 $env:SITE_URL=$env:FRONTEND_ORIGIN='https://'+$d.hostname;$env:BACKEND_URL='http://127.0.0.1:'+$d.backendPort
 $m | ConvertTo-Json | Set-Content "$($m.runDirectory)/machine.resolved.json"
 Check 'caddy-validate' $m.caddy @('validate','--config',"$PSScriptRoot/../../deployment/Caddyfile",'--adapter','caddyfile')
 if($Build){
  $npm=Join-Path (Split-Path $m.node) 'node_modules/npm/bin/npm-cli.js'
  foreach($part in @('backend','frontend')){Check "$part-ci" $m.node @($npm,'--prefix',"$($m.applicationRoot)/$part",'ci','--include=dev')}
  Check 'backend-check' $m.node @($npm,'--prefix',"$($m.applicationRoot)/backend",'run','check')
  Check 'backend-build' $m.node @($npm,'--prefix',"$($m.applicationRoot)/backend",'run','build')
 }elseif(!(Test-Path "$($m.runDirectory)/build.json")){throw 'Run once with -Build after preparation'}
 Save-State
 $pgArgs=@('-D',$m.postgresData,'-l',"$($m.runDirectory)/postgres.log",'-o',"-h 127.0.0.1 -p $($m.databasePort)",'-w','start')
 $pg=Start-Process "$($m.postgresBin)/pg_ctl.exe" -ArgumentList ($pgArgs | ForEach-Object {'"'+$_+'"'}) -WindowStyle Hidden -PassThru -RedirectStandardOutput "$($m.runDirectory)/database-start.log" -RedirectStandardError "$($m.runDirectory)/database-error.log"
 $null=$pg.Handle
 $state.databaseStarted=$true;Save-State
 if(!$pg.WaitForExit(60000) -or $pg.ExitCode -ne 0){throw 'Dedicated database startup failed'}
 $databaseProcessId=[int](Get-Content "$($m.postgresData)/postmaster.pid" -TotalCount 1)
 $state.databaseProcess=Record-Process (Get-Process -Id $databaseProcessId) 'postgres';Save-State
 $back=Start-App 'backend'
 Wait-Demo "$env:BACKEND_URL/health" $back
 Wait-Demo "$env:BACKEND_URL/api/observatories" $back
 $catalogue=Invoke-RestMethod "$env:BACKEND_URL/api/observatories" -TimeoutSec 5
 if(@($catalogue).Count -lt 1){throw 'Catalogue is empty; complete first-time preparation'}
 if($Build){
  Check 'frontend-check' $m.node @($npm,'--prefix',"$($m.applicationRoot)/frontend",'run','check')
  Push-Location "$($m.applicationRoot)/frontend"
  try{Check 'frontend-tsc' $m.node @('node_modules/typescript/bin/tsc','--noEmit','--incremental','false')}finally{Pop-Location}
  Check 'frontend-build' $m.node @($npm,'--prefix',"$($m.applicationRoot)/frontend",'run','build')
  @{hostname=$d.hostname;applicationRoot=$m.applicationRoot;node=$d.nodeVersion} | ConvertTo-Json | Set-Content "$($m.runDirectory)/build.json"
 }
 $buildInfo=Get-Content -Raw "$($m.runDirectory)/build.json" | ConvertFrom-Json
 if($buildInfo.hostname -ne $d.hostname -or $buildInfo.applicationRoot -ne $m.applicationRoot -or $buildInfo.node -ne $d.nodeVersion){throw 'Build configuration changed; rebuild'}
 $front=Start-App 'frontend'
 Wait-Demo "http://127.0.0.1:$($d.frontendPort)/account/" $front @{'X-Forwarded-Host'=$d.hostname;'X-Forwarded-Proto'='https'}
 # Dedicated hidden console allows Ctrl-C graceful shutdown with Caddy admin API off.
 $caddy=Start-Process $m.caddy -ArgumentList @('run','--config',('"'+[IO.Path]::GetFullPath("$PSScriptRoot/../../deployment/Caddyfile")+'"'),'--adapter','caddyfile') -WindowStyle Hidden -PassThru
 $state.processes+=Record-Process $caddy 'caddy';Save-State
 Wait-Demo "http://127.0.0.1:$($d.proxyPort)/account/" $caddy @{Host=$d.hostname}
 Write-Output 'Local production services ready. Public tunnel NOT started.'
}catch{
 if($ownsState -and (Test-Path $stateFile)){& "$PSScriptRoot/Stop.ps1" -MachineConfig $machinePath}
 throw
}finally{foreach($k in $old.Keys){[Environment]::SetEnvironmentVariable($k,$old[$k])}}
