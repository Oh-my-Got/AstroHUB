param([string]$MachineConfig = "$PSScriptRoot/../../.deployment-local/demo-machine.json")
. "$PSScriptRoot/Common.ps1"
Read-DemoConfig $MachineConfig
$stateFile=Join-Path $m.runDirectory 'state.json'
if(!(Test-Path $stateFile)){Write-Output 'No owned deployment state; nothing stopped.';return}
$state=Get-Content -Raw $stateFile | ConvertFrom-Json
if($state.postgresData -ne $m.postgresData){throw 'State does not match dedicated cluster'}
foreach($name in @('caddy','frontend','backend')) {
 $record=$state.processes | Where-Object name -eq $name
 if(!$record){continue}
 $p=Owned-Process $record
 if(!$p){continue}
 if($name -eq 'caddy') {
  & (Get-Process -Id $PID).Path -NoProfile -File "$PSScriptRoot/Stop-Console.ps1" -OwnedProcessId $p.Id
  if($LASTEXITCODE -ne 0){throw 'Could not signal owned Caddy console; leave state for manual recovery'}
 }else{New-Item -ItemType File -Force "$($m.runDirectory)/$name.stop" | Out-Null}
 if(!$p.WaitForExit(45000)){throw "Graceful $name shutdown timed out; no force kill performed"}
}
if($state.databaseStarted){
 if(!$state.databaseProcess){throw 'Database start was incomplete; inspect retained state before manual recovery'}
 if(!(Owned-Process $state.databaseProcess)){throw 'Database ownership changed; refusing to stop a different process'}
 if([int](Get-Content "$($m.postgresData)/postmaster.pid" -TotalCount 1) -ne $state.databaseProcess.id){throw 'Database PID changed; refusing shutdown'}
 & "$($m.postgresBin)/pg_ctl.exe" -D $m.postgresData -m fast -w stop *> "$($m.runDirectory)/database-stop.log"
 if($LASTEXITCODE -ne 0){throw 'Owned database shutdown failed'}
}
Move-Item -LiteralPath $stateFile -Destination (Join-Path $m.runDirectory ('stopped-'+(Get-Date -Format 'yyyyMMdd-HHmmssfff')+'.json'))
Write-Output 'Owned local services stopped. No tunnel was managed.'
