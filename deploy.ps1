$ErrorActionPreference = 'Stop'

$nodeDir = "$env:ProgramFiles\nodejs"
if (Test-Path $nodeDir) {
  $env:PATH = "$nodeDir;$env:PATH"
}

Write-Host "1/3 Building production bundle..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/3 Preparing gh-pages branch..." -ForegroundColor Cyan
$remoteUrl = git remote get-url origin
$tempDir = Join-Path $env:TEMP ("ff-ghpages-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tempDir | Out-Null

try {
  Copy-Item -Path ".\dist\*" -Destination $tempDir -Recurse -Force
  New-Item -ItemType File -Path (Join-Path $tempDir ".nojekyll") -Force | Out-Null

  Push-Location $tempDir
  git init -b gh-pages | Out-Null
  git add -A | Out-Null
  git commit -m "Deploy FluentForge PWA" | Out-Null
  git remote add origin $remoteUrl
  Write-Host "3/3 Pushing to GitHub Pages..." -ForegroundColor Cyan
  git push --force origin gh-pages
  Pop-Location
  Write-Host "Done! Live at: https://yahyaemreunal.github.io/fluent-forge/" -ForegroundColor Green
} finally {
  if (Test-Path $tempDir) {
    Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
