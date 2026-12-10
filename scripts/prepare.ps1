$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
  node node_modules/electron/install.js
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  node scripts/icon.cjs
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  [IO.Directory]::CreateDirectory((Join-Path $root 'bin')) | Out-Null
  $source=Join-Path $root 'cli\FloatingPreview.cs'
  $output=Join-Path $root 'bin\floating-preview.exe'
  $icon=Join-Path $root 'assets\studio.ico'
  & $compiler /nologo /target:exe /optimize+ "/win32icon:$icon" "/out:$output" $source
  exit $LASTEXITCODE
} finally { Pop-Location }