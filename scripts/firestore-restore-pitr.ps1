[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectId,

  [Parameter(Mandatory = $true)]
  [string]$SnapshotTime,

  [Parameter(Mandatory = $true)]
  [string]$DestinationDatabase
)

$ErrorActionPreference = "Stop"

if ($ProjectId -notmatch "^[a-z][a-z0-9-]{4,28}[a-z0-9]$") {
  throw "ProjectId must be a valid Google Cloud project ID."
}
if ($DestinationDatabase -notmatch "^[a-z][a-z0-9-]{3,62}$" -or $DestinationDatabase -eq "(default)") {
  throw "Use a new, non-default destination database ID."
}

$parsedTime = [DateTimeOffset]::MinValue
if (-not [DateTimeOffset]::TryParse(
  $SnapshotTime,
  [Globalization.CultureInfo]::InvariantCulture,
  [Globalization.DateTimeStyles]::AssumeUniversal,
  [ref]$parsedTime
)) {
  throw "SnapshotTime must be a valid RFC 3339 timestamp."
}
if ($parsedTime.UtcDateTime.Second -ne 0 -or $parsedTime.UtcDateTime.Millisecond -ne 0) {
  throw "PITR snapshots must be rounded to a whole minute."
}

$confirmation = Read-Host "Type CLONE $ProjectId/$DestinationDatabase to create a recovery database"
if ($confirmation -cne "CLONE $ProjectId/$DestinationDatabase") {
  throw "Restore cancelled; no database was created."
}

$sourceDatabase = "projects/$ProjectId/databases/(default)"
& gcloud firestore databases clone `
  "--source-database=$sourceDatabase" `
  "--snapshot-time=$SnapshotTime" `
  "--destination-database=$DestinationDatabase" `
  "--project=$ProjectId"
if ($LASTEXITCODE -ne 0) {
  throw "PITR clone failed with exit code $LASTEXITCODE."
}

Write-Output "Recovery database created: $ProjectId/$DestinationDatabase. Do not switch production traffic before validation."
