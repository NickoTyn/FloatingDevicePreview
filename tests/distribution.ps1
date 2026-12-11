param([Parameter(Mandatory)][ValidateSet('Portable','Install','Installed')][string]$Mode,[string]$Url='http://127.0.0.1:4173/')
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$version=(Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class PreviewWindows {
  delegate bool EnumCallback(IntPtr hwnd,IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumCallback callback,IntPtr data);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder title,int size);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
  public static string[] Titles(uint target){
    var titles=new List<string>();
    EnumWindows(delegate(IntPtr w,IntPtr unused){uint p;GetWindowThreadProcessId(w,out p);
      if(p==target&&IsWindowVisible(w)){var t=new StringBuilder(512);GetWindowText(w,t,t.Capacity);if(t.Length>0)titles.Add(t.ToString());}
      return true;},IntPtr.Zero);return titles.ToArray();
  }
}
"@
function Assert-PackagedDocumentation([string]$Directory) {
  $files=@('README.md', 'docs\guide.md')
  $files+=Get-ChildItem -LiteralPath (Join-Path $root 'docs\screenshots') -Filter '*.png' -File | ForEach-Object {Join-Path 'docs\screenshots' $_.Name}
  foreach ($file in $files) {
    $expected=Get-FileHash -LiteralPath (Join-Path $root $file)
    $actual=Get-FileHash -LiteralPath (Join-Path $Directory $file)
    if ($actual.Hash -ne $expected.Hash) {throw "Packaged documentation differs from the source: $file"}
  }
}
function Await-Result([scriptblock]$Check,[string]$Description,[int]$Seconds=55){
  $limit=[DateTime]::UtcNow.AddSeconds($Seconds)
  do { $value=& $Check; if ($value) {return $value};Start-Sleep -Milliseconds 350 }while([DateTime]::UtcNow -lt $limit)
  throw "Timed out waiting for $Description"
}
if ($Mode -eq 'Portable'){
  $exe=Join-Path $root "release\Floating-Device-Preview-Portable-$version-x64.exe"
  $portableDir=Join-Path $env:TEMP ('fdp-portable-'+[guid]::NewGuid().ToString('N'))
  [void][IO.Directory]::CreateDirectory($portableDir)
  $testProfile=Join-Path $portableDir 'Floating Device Preview Data'
  $copy=Join-Path $portableDir ([IO.Path]::GetFileName($exe))
  Copy-Item -LiteralPath $exe -Destination $copy
  Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
  $launcher=Start-Process -FilePath $copy -ArgumentList @('--fdp-open','--device','iphone',$Url) -PassThru
  $child=$null
  try {
    $child=Await-Result {Get-CimInstance Win32_Process -Filter "name='Floating Device Preview.exe'" | Where-Object {$_.ParentProcessId -eq $launcher.Id -and $_.CommandLine -notmatch '--type='} | Select-Object -First 1} 'portable application'
    Assert-PackagedDocumentation (Split-Path -Parent $child.ExecutablePath)
    $title=Await-Result {[PreviewWindows]::Titles($child.ProcessId) | Where-Object {$_ -like 'iPhone 17*'}} 'visible portable phone'
    $session=Join-Path $testProfile 'studio.json'
    $null=Await-Result {if(Test-Path -LiteralPath $session){try {(Get-Content -Raw -Encoding UTF8 $session | ConvertFrom-Json).history -contains $Url}catch{}}} 'page loaded in isolated portable session'
    [ordered]@{portable=$exe;visible=$title;url=$Url} | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $root 'test-output\portable.json')
    Write-Output "Portable started its own native window and loaded $Url"
  }finally{
    if($child){
      $current=Get-CimInstance Win32_Process -Filter ("ProcessId="+$child.ProcessId)
      if($current -and $current.ExecutablePath -eq $child.ExecutablePath -and $current.ParentProcessId -eq $launcher.Id){Stop-Process -Id $child.ProcessId}
    }
    if($child){[void]$launcher.WaitForExit(15000)}
  }
  return
}
$setup=Join-Path $root "release\Floating-Device-Preview-Setup-$version-x64.exe"
if($Mode -eq 'Install'){
  $installer=Start-Process -FilePath $setup -ArgumentList '/S' -Wait -PassThru
  if($installer.ExitCode -ne 0){throw "Installer exit $($installer.ExitCode)"}
}
$userPath=[Environment]::GetEnvironmentVariable('Path','User')
$machinePath=[Environment]::GetEnvironmentVariable('Path','Machine')
$env:Path=$machinePath+';'+$userPath
$cli=(Get-Command floating-preview.exe -CommandType Application).Source
$installDir=Split-Path -Parent (Split-Path -Parent $cli)
$installed=Join-Path $installDir 'Floating Device Preview.exe'
if(-not (Test-Path -LiteralPath $installed) -or $userPath.Split(';') -notcontains (Split-Path -Parent $cli)){throw 'Installer did not register the CLI.'}
Assert-PackagedDocumentation $installDir
$desktop=Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Floating Device Preview.lnk'
$start=Join-Path ([Environment]::GetFolderPath('Programs')) 'Floating Device Preview.lnk'
$shell=New-Object -ComObject WScript.Shell
foreach($shortcut in @($desktop,$start)){
  if(-not (Test-Path -LiteralPath $shortcut) -or $shell.CreateShortcut($shortcut).TargetPath -ine $installed){throw "Invalid shortcut: $shortcut"}
}
$unrelated=Join-Path $env:TEMP ('fdp-cli-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($unrelated)
Push-Location -LiteralPath $unrelated
try{
  $null=& floating-preview --help
  if($LASTEXITCODE -ne 0){throw 'PowerShell CLI could not start.'}
  & floating-preview
  if($LASTEXITCODE -ne 0){throw 'Control Center launch failed.'}
  $owner=Await-Result {Get-CimInstance Win32_Process -Filter "name='Floating Device Preview.exe'" | Where-Object {$_.ExecutablePath -eq $installed -and $_.CommandLine -notmatch '--type='} | Select-Object -First 1} 'installed application'
  $null=Await-Result {[PreviewWindows]::Titles($owner.ProcessId) -contains 'Floating Device Preview'} 'installed Control Center'
  $baseline=@([PreviewWindows]::Titles($owner.ProcessId))
  & $env:ComSpec /d /c floating-preview $Url --both
  if($LASTEXITCODE -ne 0){throw 'CMD CLI launch failed.'}
  $names=Await-Result {$titles=[PreviewWindows]::Titles($owner.ProcessId);if(@($titles -like 'iPhone 17*').Count -gt @($baseline -like 'iPhone 17*').Count -and @($titles -like 'Desktop Monitor*').Count -gt @($baseline -like 'Desktop Monitor*').Count){return $titles}} 'both previews in the original application instance'
  $ipadBefore=@([PreviewWindows]::Titles($owner.ProcessId) -like 'iPad Pro*').Count
  & floating-preview $Url --device ipad
  if($LASTEXITCODE -ne 0){throw 'Explicit profile CLI launch failed.'}
  $null=Await-Result {@([PreviewWindows]::Titles($owner.ProcessId) -like 'iPad Pro*').Count -gt $ipadBefore} 'explicit iPad in the existing instance'
  $report=[ordered]@{installer=$setup;installed=$installed;cli=$cli;desktopShortcut=$desktop;startMenuShortcut=$start;workingDirectory=$unrelated;processId=$owner.ProcessId;explicitProfileVerified=$true;windows=@($names);url=$Url}
  $report | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $root 'test-output\installed.json')
  $report | ConvertTo-Json
} finally {Pop-Location}
