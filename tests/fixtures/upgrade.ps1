# Exercise the reviewed idempotent package on a unique local SQL Express database only.
param([Parameter(Mandatory)][string]$MigrationFile)
$ErrorActionPreference = 'Stop'
$sql = Get-Content -Raw -LiteralPath $MigrationFile
$migration = $sql.IndexOf("N'20261226153841_MemoryCollaboration'")
if ($migration -lt 0) { throw "Missing collaboration migration" }
$point = $sql.LastIndexOf('BEGIN TRANSACTION;', $migration)
if ($point -le 0) { throw "No previous migration" }
$database = 'OC_Upgrade_' + [Guid]::NewGuid().ToString('N')
$local = @('-S','.\SQLEXPRESS','-E','-I','-b','-f','65001')
$old = [IO.Path]::GetTempFileName()
$owned = $false
try {
    [IO.File]::WriteAllText($old, $sql.Substring(0, $point))
    sqlcmd @local -d master -Q "CREATE DATABASE [$database]"
    if ($LASTEXITCODE) { throw "Create failed" }
    $owned = $true
    sqlcmd @local -d $database -i $old
    if ($LASTEXITCODE) { throw "Baseline failed" }
    $seed = @'
DECLARE @s uniqueidentifier=NEWID(), @a uniqueidentifier=NEWID(), @b uniqueidentifier=NEWID(), @m uniqueidentifier=NEWID();
INSERT INTO collaboration.Interactions(Id,SpaceId,UserId,Target,Resource,Kind,Body,[At])
VALUES (NEWID(),@s,@a,@m,'memory','reaction',N'👏','2026-01-01'),
       (NEWID(),@s,@a,@m,'memory','reaction',N'👍','2026-02-01'),
       (NEWID(),@s,@b,@m,'memory','reaction',N'👍','2026-01-01'),
       (NEWID(),@s,@b,@m,'memory','comment',N'Fixture','2026-02-02');
'@
    sqlcmd @local -d $database -Q $seed
    if ($LASTEXITCODE) { throw "Seed failed" }
    foreach ($pass in 1,2) {
        sqlcmd @local -d $database -i $MigrationFile
        if ($LASTEXITCODE) { throw "Upgrade failed on pass $pass" }
        $check = @'
IF (SELECT COUNT(*) FROM collaboration.Interactions) <> 3 OR
   (SELECT COUNT(*) FROM collaboration.Interactions WHERE Kind='reaction' AND Owner=UserId AND Body=N'👍' AND Version=1) <> 2 OR
   (SELECT COUNT(*) FROM collaboration.Interactions WHERE Kind='comment' AND Body=N'Fixture' AND Edited IS NULL AND Version=1) <> 1 OR
   COL_LENGTH('memories.Memories','Latitude') IS NULL OR COL_LENGTH('memories.Memories','Longitude') IS NULL
   THROW 50001, 'Upgrade invariant failed', 1;
'@
        sqlcmd @local -d $database -Q $check
        if ($LASTEXITCODE) { throw "Upgrade data mismatch" }
    }
    Write-Output 'Previous schema upgraded, latest reactions and comment preserved, idempotent replay verified.'
} finally {
    if ($owned -and $database -match '^OC_Upgrade_[0-9a-f]{32}$') {
        sqlcmd @local -d master -Q "DROP DATABASE [$database]"
        if ($LASTEXITCODE) { throw "Fixture cleanup failed" }
    }
    Remove-Item -LiteralPath $old
}
