param([int]$Left,[int]$Top,[int]$Width,[int]$Height,[string]$Destination)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type 'using System.Runtime.InteropServices; public class CaptureDpi { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }'
[CaptureDpi]::SetProcessDPIAware() | Out-Null
$bitmap=[Drawing.Bitmap]::new($Width,$Height)
$graphics=[Drawing.Graphics]::FromImage($bitmap)
try {
  $graphics.CopyFromScreen($Left,$Top,0,0,$bitmap.Size)
  $bitmap.Save($Destination,[Drawing.Imaging.ImageFormat]::Png)
} finally { $graphics.Dispose(); $bitmap.Dispose() }