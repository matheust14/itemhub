[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectId,

  [Parameter(Mandatory = $true)]
  [string]$BackupBucketUri
)

$ErrorActionPreference = "Stop"

if ($ProjectId -notmatch "^[a-z][a-z0-9-]{4,28}[a-z0-9]$") {
  throw "ProjectId must be a valid Google Cloud project ID."
}
if ($BackupBucketUri -notmatch "^gs://[a-z0-9._-]+(?:/[a-zA-Z0-9._/-]*)?$") {
  throw "BackupBucketUri must be a gs:// URI in a separately administered backup project."
}

$timestamp = [DateTime]::UtcNow.ToString("yyyyMMdd'T'HHmmss'Z'", [Globalization.CultureInfo]::InvariantCulture)
$destination = "$($BackupBucketUri.TrimEnd('/'))/itemhub/$ProjectId/$timestamp"
& gcloud firestore export $destination "--project=$ProjectId" "--database=(default)"
if ($LASTEXITCODE -ne 0) {
  throw "Firestore export failed with exit code $LASTEXITCODE."
}

Write-Output "Firestore export started at $destination"
