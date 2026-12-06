param(
 [Parameter(Mandatory=$true)][string]$NodeDirectory,
 [string]$PostgresBin='C:/Program Files/PostgreSQL/18/bin',
 [string]$RunName=('release-'+(Get-Date -Format 'yyyyMMdd-HHmmss'))
)
$ErrorActionPreference='Stop'
$repo=(Resolve-Path "$PSScriptRoot/../..").Path
if($RunName -notmatch '^[a-zA-Z0-9-]+$'){throw 'Use a simple new run name'}
$run=Join-Path $repo "test-results/$RunName"
if(Test-Path $run){throw 'Evidence directory already exists; choose a fresh name'}
$node=(Resolve-Path "$NodeDirectory/node.exe").Path
$env:PATH="$(Split-Path $node);$env:PATH"
if((& $node --version) -ne 'v22.23.5'){throw 'Qualification requires documented Node 22.23.5'}
foreach($port in @(55440,55441,3001,4321,4322)){
 $listener=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$port)
 try{$listener.Start()}finally{$listener.Stop()}
}
New-Item -ItemType Directory $run | Out-Null
$started=@()
function Check([string]$name,[string]$command,[string[]]$arguments){
 & $command @arguments *> "$run/$name.log"
 if($LASTEXITCODE -ne 0){throw "$name failed; see retained log"}
 Write-Output "PASS $name"
}
try{
 Set-Location $repo
 Check 'archive' 'git' @('archive','--format=zip',"--output=$run/source.zip",'HEAD')
 Expand-Archive "$run/source.zip" "$run/source"
 Copy-Item "$run/source/scripts/release/*.mjs" $run
 git rev-parse HEAD | Set-Content "$run/revision.txt"
 $env:ASTRO_TELEMETRY_DISABLED='1';$env:PLAYWRIGHT_BROWSERS_PATH="$run/browsers"
 Remove-Item Env:NODE_ENV,Env:SITE_URL,Env:NODE_OPTIONS -ErrorAction SilentlyContinue
 $env:GOOGLE_CLIENT_ID='';$env:GOOGLE_CLIENT_SECRET='';$env:YOUTUBE_API_KEY=''
 $env:FRONTEND_ORIGIN='http://127.0.0.1:4321';$env:CONDITIONS_REFRESH='disabled';$env:STREAM_REFRESH='disabled'
 foreach($part in @('backend','frontend')){Set-Location "$run/source/$part";Check "$part-ci" 'npm.cmd' @('ci')}
 Check 'browsers' $node @('node_modules/playwright/cli.js','install','chromium')
 foreach($cluster in @(@('main','55440','phase_e'),@('redirect','55441','redirect_test'))){
  $data="$run/postgres-$($cluster[0])"
  Check "init-$($cluster[0])" "$PostgresBin/initdb.exe" @('-D',$data,'-U',$cluster[2],'--auth=trust','--encoding=UTF8','--locale=C')
  $started+=$data
  # PostgreSQL inherits native output handles on Windows. Do not pipe its
  # launcher through PowerShell or wait for the persistent descendant server.
  $startArguments=@('-D',$data,'-l',"$run/postgres-$($cluster[0]).log",'-o',"-h 127.0.0.1 -p $($cluster[1])",'-w','start')
  $launcher=Start-Process -FilePath "$PostgresBin/pg_ctl.exe" -ArgumentList ($startArguments | ForEach-Object {'"'+$_+'"'}) -WindowStyle Hidden -PassThru -RedirectStandardOutput "$run/start-$($cluster[0]).log" -RedirectStandardError "$run/start-$($cluster[0])-error.log"
  if(!$launcher.WaitForExit(60000)){throw 'Disposable database launcher timed out'}
  if($launcher.ExitCode -ne 0){throw 'Disposable database startup failed'}
  Write-Output "PASS start-$($cluster[0])"
 }
 Set-Location "$run/source/backend"
 foreach($db in @('phase_hr','phase_c','phase_e','phase_hr_restore','redirect_regression')){
  $port=if($db -eq 'redirect_regression'){'55441'}else{'55440'}
  $role=if($db -eq 'redirect_regression'){'redirect_test'}else{'phase_e'}
  Check "create-$db" "$PostgresBin/createdb.exe" @('-h','127.0.0.1','-p',$port,'-U',$role,$db)
  if($db -eq 'phase_hr_restore'){continue}
  $env:DATABASE_URL="postgresql://${role}@127.0.0.1:${port}/$db"
  Check "migrate-$db" 'npm.cmd' @('run','db:migrate')
 }
 $env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_hr'
 "DATABASE_URL=$env:DATABASE_URL`nFRONTEND_ORIGIN=$env:FRONTEND_ORIGIN`nCONDITIONS_REFRESH=disabled`nSTREAM_REFRESH=disabled" | Set-Content .env
 Check 'backend-check' 'npm.cmd' @('run','check');Check 'backend-build' 'npm.cmd' @('run','build')
 Check 'seed' 'npm.cmd' @('run','db:seed');Check 'seed-repeat' 'npm.cmd' @('run','db:seed')
 Check 'catalogue-plan' $node @('src/catalogue-command.ts')
 Check 'schema-diff' $node @('node_modules/prisma/build/index.js','migrate','diff','--from-config-datasource','--to-schema','prisma/schema.prisma','--exit-code')
 Check 'migration-integrity' $node @("$run/migration-integrity.mjs")
 Check 'backup-prepare' $node @("$run/database-evidence.mjs",'prepare')
 Check 'backup' "$PostgresBin/pg_dump.exe" @('-Fc','-f',"$run/disposable.dump",$env:DATABASE_URL)
 Check 'restore' "$PostgresBin/pg_restore.exe" @('-d','postgresql://phase_e@127.0.0.1:55440/phase_hr_restore',"$run/disposable.dump")
 $env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_hr_restore'
 Check 'restore-verify' $node @("$run/database-evidence.mjs",'restore')
 $env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_hr'
 $env:NODE_OPTIONS='--import='+([uri]"$run/offline-fetch.mjs").AbsoluteUri
 $backend=@('api','auth-return','auth-google','auth-http','auth','catalogue-expansion','catalogue-providers','catalogue-starlapland','catalogue','conditions','favorites','production','streams','youtube-recurring','favorites-identity','session-cleanup')
 $frontend=@('catalogue','map-data','card-presentation','editorial','conditions','request-body','production','player-source','recurring-player','weather-refresh','map-resilience','home-build','twitch-player','request-body-http','editorial-integration','favorites-identity','auth-redirects')
 foreach($part in @('backend','frontend')){
  Set-Location "$run/source/$part"
  if($part -eq 'frontend'){
   Check 'frontend-check' 'npm.cmd' @('run','check')
   Check 'frontend-tsc' $node @('node_modules/typescript/bin/tsc','--noEmit','--incremental','false')
  }
  $names=if($part -eq 'backend'){$backend}else{$frontend}
  foreach($name in $names){
   $env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_hr'
   if($name -eq 'favorites-identity'){$env:PHASE_C_DISPOSABLE='1';$env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_c'}
   if($name -eq 'session-cleanup'){$env:PHASE_E_DISPOSABLE='1';$env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_e'}
   if($name -eq 'auth-redirects'){$env:REDIRECT_DISPOSABLE='1';$env:DATABASE_URL='postgresql://redirect_test@127.0.0.1:55441/redirect_regression'}
   if($part -eq 'frontend' -and $name -eq 'favorites-identity'){
    foreach($iteration in 1..5){Check "$part-$name-$iteration" $node @('--test',"test/$name.test.mjs")}
   }else{Check "$part-$name" $node @('--test',"test/$name.test.mjs")}
  }
 }
 $env:DATABASE_URL='postgresql://phase_e@127.0.0.1:55440/phase_hr'
 Check 'integrated' $node @("$run/integrated.mjs")
 Check 'public-acceptance' $node @("$run/public-acceptance.mjs")
 Check 'zoom' $node @("$run/zoom.mjs")
 Check 'seo' $node @('scripts/verify-seo.mjs','https://observatory.example')
 Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
 Check 'advisories' $node @("$run/advisories.mjs")
 Write-Output "Qualification checks passed. Evidence: $run. Operational/privacy acceptance remains separate."
}finally{
 foreach($data in $started){& "$PostgresBin/pg_ctl.exe" -D $data -m fast -w stop *> "$data-stop.log"}
 Set-Location $repo
}
