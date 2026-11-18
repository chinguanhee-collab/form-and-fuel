param(
  [ValidatePattern('^[0-9a-f-]{36}$')][string]$BuildId = '18184cd9-0bfd-447d-a354-e0cb3565848b',
  [ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version = '0.1.1',
  [int]$VersionCode = 2
)
$ErrorActionPreference = 'Stop'
$statusFile = if ($Version -eq '0.1.1') { '.qa/phone-preview/apk-status.json' } else { ".qa/phone-preview/apk-$Version-status.json" }
$apkFile = ".artifacts/Form-Fuel-Preview-$Version.apk"
function Publish-Status($phase, $url = $null, $bytes = $null) {
  @{ status=$phase; version=$Version; versionCode=$VersionCode; url=$url; bytes=$bytes; checkedAt=[DateTime]::UtcNow.ToString('o') } | ConvertTo-Json | Set-Content -LiteralPath $statusFile
}
while ($true) {
  try {
    $raw = npx --yes eas-cli@latest build:view $buildId --json
    if ($LASTEXITCODE -ne 0) { throw 'Build status unavailable' }
    $build = $raw | ConvertFrom-Json
    if ($build.appVersion -ne $Version -or $build.appBuildVersion -ne [string]$VersionCode -or $build.appIdentifier -ne 'com.formandfuel.preview') { throw 'Unexpected app build metadata' }
    $build | ConvertTo-Json -Depth 15 | Set-Content ".artifacts/build-status-$Version.json"
    if ($build.status -eq 'FINISHED') {
      Publish-Status 'CHECKING'
      node scripts/download-apk.cjs $Version
      if ($LASTEXITCODE -ne 0) { throw 'APK download check failed' }
      $certificate = python scripts/apk-certificate.py $apkFile
      if ($LASTEXITCODE -ne 0 -or $certificate -notcontains 'SHA-1: 54:43:27:6E:C9:F8:93:A4:4B:9C:58:11:68:67:9E:08:87:7F:8D:3F') {
        Publish-Status 'CHECK_FAILED'
        throw 'Signing certificate did not match the installed preview'
      }
      python -c "import sys, zipfile; z=zipfile.ZipFile(sys.argv[1]); n=z.namelist(); assert 'AndroidManifest.xml' in n; assert 'assets/index.android.bundle' in n; assert any(p.startswith('lib/arm64-v8a/') for p in n); print('APK archive checks passed')" $apkFile
      if ($LASTEXITCODE -ne 0) { Publish-Status 'CHECK_FAILED'; throw 'APK archive check failed' }
      $verified = Get-Content ".artifacts/apk-verification-$Version.json" -Raw | ConvertFrom-Json
      $certificate | Set-Content ".artifacts/apk-certificate-$Version.txt"
      Publish-Status 'FINISHED' $verified.url $verified.bytes
      break
    }
    Publish-Status $build.status
    if ($build.status -in @('ERRORED','CANCELED')) { break }
  } catch {
    Write-Warning $_.Exception.Message
    if ((Test-Path $statusFile) -and ((Get-Content $statusFile -Raw | ConvertFrom-Json).status -eq 'CHECK_FAILED')) { break }
  }
  Start-Sleep -Seconds 40
}
