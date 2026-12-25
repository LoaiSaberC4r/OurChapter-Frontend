param([Parameter(Mandatory)][string]$BackendCheckout)
$ErrorActionPreference = 'Stop'
Remove-Item Env:Platform -ErrorAction SilentlyContinue
$root = (Resolve-Path "$PSScriptRoot/..").Path
$backend = (Resolve-Path $BackendCheckout).Path
if ((git -C $backend rev-parse HEAD) -ne '17991c3192276b26a006a90cf02048cd43e83631' -or (git -C $backend status --porcelain)) { throw 'Use the clean reviewed disposable checkout.' }
if (Get-NetTCPConnection -LocalPort 5188 -State Listen -ErrorAction SilentlyContinue) { throw 'Fixture API port already in use.' }
$fixture = Join-Path $root '.tmp/live-harness'
New-Item -ItemType Directory -Path $fixture -Force | Out-Null
Copy-Item "$root/tests/fixtures/backend/*" -Destination $fixture -Force
dotnet build "$fixture/Fixture.csproj" -c Release "-p:BackendRoot=$backend" -m:1
if ($LASTEXITCODE) { exit $LASTEXITCODE }
dotnet "$fixture/bin/Release/net10.0/Fixture.dll" "$backend" "$root"
exit $LASTEXITCODE
