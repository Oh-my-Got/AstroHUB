$ErrorActionPreference='Stop'
function Read-DemoConfig([string]$MachineConfig) {
 $script:machinePath=(Resolve-Path -LiteralPath $MachineConfig).Path
 $script:m=Get-Content -Raw -LiteralPath $machinePath | ConvertFrom-Json
 $script:manifestPath=(Resolve-Path "$PSScriptRoot/../../deployment/deployment.json").Path
 $script:d=Get-Content -Raw $manifestPath | ConvertFrom-Json
 foreach($key in @('applicationRoot','node','caddy','postgresBin','postgresData','secretsFile','runDirectory')) {
  $m.$key=[IO.Path]::GetFullPath([IO.Path]::Combine((Split-Path $machinePath),$m.$key))
 }
 if($m.databaseName -notmatch '^astrohub_demo(?:_[a-z0-9]+)*$' -or $m.databasePort -lt 1024 -or $m.databasePort -gt 65535){throw 'Use a dedicated astrohub_demo database and unprivileged port'}
 if($d.hostname -notmatch '^[a-z0-9-]+\.ngrok-free\.(dev|app)$'){throw 'Invalid assigned hostname'}
 if(!(Test-Path "$($m.postgresData)/.astrohub-demo") -or (Get-Content -Raw "$($m.postgresData)/.astrohub-demo").Trim() -ne $m.databaseName){throw 'Dedicated cluster ownership marker missing'}
 foreach($part in @('backend','frontend')){if(Test-Path "$($m.applicationRoot)/$part/.env"){throw 'Use a clean application export without package .env files'}}
 if((& $m.node --version) -ne $d.nodeVersion){throw 'Node version differs from qualified runtime'}
 if((& $m.caddy version) -notlike "$($d.caddyVersion) *"){throw 'Caddy version differs from pinned deployment binary'}
 $env:DEMO_HOSTNAME=$d.hostname;$env:DEMO_PROXY_PORT=[string]$d.proxyPort;$env:DEMO_FRONTEND_PORT=[string]$d.frontendPort
}
function Assert-FreePort([int]$Port) {
 $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Port)
 try{$listener.Start()}finally{$listener.Stop()}
}
function Owned-Process($record) {
 $p=Get-Process -Id $record.id -ErrorAction SilentlyContinue
 if($p -and $p.StartTime.ToUniversalTime().Ticks.ToString() -eq $record.started){return $p}
}
function Record-Process($p,[string]$Name) {
 @{name=$Name;id=$p.Id;started=$p.StartTime.ToUniversalTime().Ticks.ToString()}
}
function Wait-Demo([string]$Url,$Process,[hashtable]$Headers=@{}) {
 $until=[DateTime]::UtcNow.AddSeconds(60)
 do {
  if($Process.HasExited){throw 'Owned service exited before readiness'}
  try { $r=Invoke-WebRequest -Uri $Url -Headers $Headers -TimeoutSec 3 -UseBasicParsing; if($r.StatusCode -eq 200){return} } catch {}
  Start-Sleep -Milliseconds 250
 } while([DateTime]::UtcNow -lt $until)
 throw 'Readiness deadline exceeded'
}
