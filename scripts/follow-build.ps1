param([string]$BuildId)
$ErrorActionPreference = 'Stop'
$previous = ''
while ($true) {
  $raw = npx --yes eas-cli@latest build:view $BuildId --json
  if ($LASTEXITCODE -ne 0) { throw 'Could not read build status.' }
  $build = $raw | ConvertFrom-Json
  $build | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath '.artifacts/build-status-0.1.1.json'
  if ($build.status -ne $previous) {
    $build | Select-Object id,status,error,artifacts | ConvertTo-Json -Depth 6
    $previous = $build.status
  }
  if ($build.status -in @('FINISHED','ERRORED','CANCELED')) { break }
  Start-Sleep -Seconds 40
}
