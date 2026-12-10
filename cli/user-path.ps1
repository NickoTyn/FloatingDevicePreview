param([Parameter(Mandatory)][ValidateSet('Add','Remove')][string]$Mode)
$ErrorActionPreference='Stop'
$bin=[IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$key=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment',$true)
try{
  $old=[string]$key.GetValue('Path','',[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
  $parts=@($old.Split(';') | Where-Object { $_ -ne '' })
  $other=@($parts | Where-Object { $_.Trim().Trim('"').TrimEnd('\') -ine $bin })
  if ($Mode -eq 'Add') { if ($other.Count -ne $parts.Count) {return}; $other+=@($bin) }
  elseif ($other.Count -eq $parts.Count) {return}
  $kind=if($key.GetValueNames() -contains 'Path'){$key.GetValueKind('Path')}else{[Microsoft.Win32.RegistryValueKind]::ExpandString}
  $key.SetValue('Path',($other -join ';'),$kind)
}finally{$key.Close()}
Add-Type 'using System; using System.Runtime.InteropServices; public class PreviewEnvironment { [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr w,uint m,IntPtr p,string s,uint f,uint t,out IntPtr r); }'
$result=[IntPtr]::Zero
[void][PreviewEnvironment]::SendMessageTimeout([IntPtr]65535,26,[IntPtr]::Zero,'Environment',2,800,[ref]$result)