param([Parameter(Mandatory=$true)][string]$NodeDirectory,[Parameter(Mandatory=$true)][string]$Caddy,[string]$PostgresBin='C:/Program Files/PostgreSQL/18/bin',[string]$RunName=('i3a-'+(Get-Date -Format 'yyyyMMdd-HHmmss')))
$ErrorActionPreference='Stop'
$repo=(Resolve-Path "$PSScriptRoot/../..").Path
if($RunName -notmatch '^i3a-[a-zA-Z0-9-]+$'){throw 'Use a new i3a run name'}
$run=Join-Path $repo "test-results/$RunName"
if(Test-Path $run){throw 'Evidence already exists'}
$NodeDirectory=(Resolve-Path $NodeDirectory).Path
$node=(Resolve-Path "$NodeDirectory/node.exe").Path;$Caddy=(Resolve-Path $Caddy).Path
New-Item -ItemType Directory $run | Out-Null
$env:PATH="$NodeDirectory;$env:PATH"
$env:DEMO_TEST_CADDY=$Caddy
$env:DEMO_TEST_DISPOSABLE='1'
function Check([string]$Name,[string]$Exe,[string[]]$Arguments){& $Exe @Arguments *> "$run/$Name.log";if($LASTEXITCODE -ne 0){throw "$Name failed"};Write-Output "PASS $Name"}
Check 'proxy' $node @('--test',"$PSScriptRoot/proxy.test.mjs")
Check 'archive' 'git' @('-C',$repo,'archive','--format=zip',"--output=$run/source.zip",'HEAD')
Expand-Archive "$run/source.zip" "$run/source"
$database='astrohub_demo_i3a';$port=55450
$listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port);try{$listener.Start()}finally{$listener.Stop()}
Check 'initdb' "$PostgresBin/initdb.exe" @('-D',"$run/postgres",'-U','demo_test','--auth=trust','--encoding=UTF8','--locale=C')
$database | Set-Content "$run/postgres/.astrohub-demo"
$m=@{applicationRoot="$run/source";node=$node;caddy=$Caddy;postgresBin=$PostgresBin;postgresData="$run/postgres";databaseName=$database;databasePort=$port;secretsFile="$run/backend.env";runDirectory="$run/run"}
$m | ConvertTo-Json | Set-Content "$run/machine.json"
# Only this disposable cluster uses trust authentication. No application .env is loaded.
$url="postgresql://demo_test@127.0.0.1:$port/$database"
"DATABASE_URL=$url`nCONDITIONS_REFRESH=disabled`nSTREAM_REFRESH=disabled" | Set-Content "$run/backend.env"
try{
 $pg=Start-Process "$PostgresBin/pg_ctl.exe" -ArgumentList @('-D',('"'+"$run/postgres"+'"'),'-l',('"'+"$run/postgres.log"+'"'),'-o',('"'+'-h 127.0.0.1 -p '+$port+'"'),'-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$run/pg-start.log" -RedirectStandardError "$run/pg-error.log"
 if(!$pg.WaitForExit(60000) -or $pg.ExitCode -ne 0){throw 'Disposable database start failed'}
 Check 'createdb' "$PostgresBin/createdb.exe" @('-h','127.0.0.1','-p',"$port",'-U','demo_test',$database)
 $env:DATABASE_URL=$url;$env:ASTRO_TELEMETRY_DISABLED='1'
 Push-Location "$run/source/backend"
 try{
  Check 'ci' "$NodeDirectory/npm.cmd" @('ci','--no-audit','--no-fund')
  Check 'generate' "$NodeDirectory/npm.cmd" @('run','db:generate')
  Check 'migrate' "$NodeDirectory/npm.cmd" @('run','db:migrate')
  Check 'seed' $node @('src/seed.ts')
  Check 'schema-diff' $node @('node_modules/prisma/build/index.js','migrate','diff','--from-config-datasource','--to-schema','prisma/schema.prisma','--exit-code')
 }finally{Pop-Location}
 Check 'database-stop-preparation' "$PostgresBin/pg_ctl.exe" @('-D',"$run/postgres",'-m','fast','-w','stop')
 & "$PSScriptRoot/Start.ps1" -MachineConfig "$run/machine.json" -Build
 Check 'acceptance' $node @("$PSScriptRoot/acceptance.mjs")
 $listeners=Get-NetTCPConnection -State Listen | Where-Object LocalPort -in @(3001,4321,8080,55450)
 $listeners | Select-Object LocalAddress,LocalPort | ConvertTo-Json | Set-Content "$run/bindings.json"
 if(@($listeners).Count -ne 4 -or @($listeners | Where-Object LocalAddress -ne '127.0.0.1').Count){throw 'Unexpected listener bindings'}
 Check 'dump' "$PostgresBin/pg_dump.exe" @('-Fc','-f',"$run/demo.dump",$url)
 Check 'restore-create' "$PostgresBin/createdb.exe" @('-h','127.0.0.1','-p',"$port",'-U','demo_test','astrohub_demo_restore')
 Check 'restore' "$PostgresBin/pg_restore.exe" @('--exit-on-error','-d',"postgresql://demo_test@127.0.0.1:$port/astrohub_demo_restore","$run/demo.dump")
 $counts='SELECT (SELECT count(*) FROM observatories), (SELECT count(*) FROM feeds), (SELECT count(*) FROM users), (SELECT count(*) FROM session_lineages), (SELECT count(*) FROM session_tokens), (SELECT count(*) FROM favorites);'
 Check 'source-counts' "$PostgresBin/psql.exe" @('-X','-A','-t','-v','ON_ERROR_STOP=1','-d',$url,'-c',$counts)
 Check 'restore-counts' "$PostgresBin/psql.exe" @('-X','-A','-t','-v','ON_ERROR_STOP=1','-d',"postgresql://demo_test@127.0.0.1:$port/astrohub_demo_restore",'-c',$counts)
 if((Get-Content -Raw "$run/source-counts.log") -ne (Get-Content -Raw "$run/restore-counts.log")){throw 'Restored row counts differ'}
 & "$PSScriptRoot/Stop.ps1" -MachineConfig "$run/machine.json"
 & "$PSScriptRoot/Start.ps1" -MachineConfig "$run/machine.json"
 Check 'acceptance-restart' $node @("$PSScriptRoot/acceptance.mjs")
 & "$PSScriptRoot/Stop.ps1" -MachineConfig "$run/machine.json"
 & "$PSScriptRoot/Stop.ps1" -MachineConfig "$run/machine.json"
 foreach($checkPort in @(3001,4321,8080,55450)){
  $s=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$checkPort);try{$s.Start()}finally{$s.Stop()}
 }
 # A malformed connection must fail before importing Prisma or contacting a database.
 'DATABASE_URL=postgresql://not-a-real-credential@127.0.0.1:5432/forbidden' | Set-Content "$run/invalid.env"
 $bad=$m.Clone();$bad.secretsFile="$run/invalid.env";$bad | ConvertTo-Json | Set-Content "$run/invalid-machine.json"
 $rejected=$false
 try{& "$PSScriptRoot/Start.ps1" -MachineConfig "$run/invalid-machine.json"}catch{$rejected=$true}
 if(!$rejected -or (Test-Path "$run/run/state.json")){throw 'Invalid connection was not rejected/cleaned up'}
 'PASS invalid connection rejected before database import; owned startup cleaned up' | Set-Content "$run/failure-cleanup.log"
 'PASS local startup, restart and shutdown; no tunnel launched'
}finally{
 if(Test-Path "$run/run/state.json"){& "$PSScriptRoot/Stop.ps1" -MachineConfig "$run/machine.json"}
 if(Test-Path "$run/postgres/postmaster.pid"){
  & "$PostgresBin/pg_ctl.exe" -D "$run/postgres" -m fast -w stop *> "$run/final-cleanup.log"
 }else{'Disposable cluster already stopped.' | Set-Content "$run/final-cleanup.log"}
 Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
}
