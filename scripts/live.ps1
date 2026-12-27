param([Parameter(Mandatory)][string]$BackendCheckout)
$ErrorActionPreference = 'Stop'
Remove-Item Env:Platform -ErrorAction SilentlyContinue
$root = (Resolve-Path "$PSScriptRoot/..").Path
$backend = (Resolve-Path $BackendCheckout).Path
$expectedCommit = (Get-Content "$root/contracts/baseline.json" -Raw | ConvertFrom-Json).commit
if ((git -C $backend rev-parse HEAD) -ne $expectedCommit -or (git -C $backend status --porcelain)) { throw "Use the clean reviewed disposable checkout ($expectedCommit)." }
$listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
if ($listeners.Port -contains 5188 -or $listeners.Port -contains 5189) { throw 'Fixture API or helper port already in use.' }
$fixture = Join-Path $root '.tmp/live-harness'
New-Item -ItemType Directory -Path $fixture -Force | Out-Null
Copy-Item "$root/tests/fixtures/backend/*" -Destination $fixture -Force
dotnet build "$fixture/Fixture.csproj" -c Release "-p:BackendRoot=$backend" -m:1
if ($LASTEXITCODE) { exit $LASTEXITCODE }
dotnet "$fixture/bin/Release/net10.0/Fixture.dll" "$backend" "$root"
exit $LASTEXITCODE
