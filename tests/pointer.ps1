param([long]$Window,[int]$X,[int]$Y,[int]$DeltaX,[int]$DeltaY,[switch]$Trace,[switch]$HitOnly,[switch]$RightClick,[switch]$ClickAtPoint,[switch]$BoundsOnly)
$ErrorActionPreference='Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class PreviewPointer {
  [StructLayout(LayoutKind.Sequential)] public struct Point {public int x;public int y;}
  [StructLayout(LayoutKind.Sequential)] public struct Rect {public int left,top,right,bottom;}
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr w,uint message,IntPtr wp,IntPtr lp);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window,out Rect bounds);
  [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint period);
  [DllImport("winmm.dll")] static extern uint timeEndPeriod(uint period);
  // Sample the window origin eight milliseconds after each physical cursor step.
  public static double[] Track(IntPtr window,int x,int y,int dx,int dy) {
    const int steps=96;
    Rect start,current;
    GetWindowRect(window,out start);
    var errors=new double[steps];
    uint resolution=timeBeginPeriod(1);
    try {
      for(int i=1;i<=steps;i++){
        int offsetX=dx*i/steps,offsetY=dy*i/steps;
        SetCursorPos(x+offsetX,y+offsetY);
        System.Threading.Thread.Sleep(8);
        GetWindowRect(window,out current);
        errors[i-1]=Math.Sqrt(Math.Pow(start.left+offsetX-current.left,2)+Math.Pow(start.top+offsetY-current.top,2));
      }
    } finally { if(resolution==0) timeEndPeriod(1); }
    return errors;
  }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out Point p);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int index);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point p);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr w,uint flags);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags,int x,int y,uint data,UIntPtr extra);
}
"@
[void][PreviewPointer]::SetThreadDpiAwarenessContext([IntPtr](-4))
if ($BoundsOnly) {
  $rect=New-Object PreviewPointer+Rect
  if(-not [PreviewPointer]::GetWindowRect([IntPtr]$Window,[ref]$rect)){throw 'Window bounds unavailable'}
  [pscustomobject]@{width=$rect.right-$rect.left;height=$rect.bottom-$rect.top} | ConvertTo-Json -Compress
  return
}
$original=New-Object PreviewPointer+Point
[void][PreviewPointer]::GetCursorPos([ref]$original)
$point=New-Object PreviewPointer+Point
$point.x=$X
$point.y=$Y
$owner=[PreviewPointer]::GetAncestor([PreviewPointer]::WindowFromPoint($point),2)
if ($owner.ToInt64() -ne $Window) {throw "The test window $Window is obscured at ($X,$Y) by handle $owner."}
$pointParam=[IntPtr](($X -band 65535) -bor (($Y -band 65535) -shl 16))
$hit=[PreviewPointer]::SendMessage($owner,0x84,[IntPtr]::Zero,$pointParam).ToInt32()
if ($HitOnly) {Write-Output $hit;return}
if ($ClickAtPoint) {
  # Put the coordinates and button transition in the same absolute input packet.
  $nx=[int][Math]::Floor(65536*($X-[PreviewPointer]::GetSystemMetrics(76)+0.5)/[PreviewPointer]::GetSystemMetrics(78))
  $ny=[int][Math]::Floor(65536*($Y-[PreviewPointer]::GetSystemMetrics(77)+0.5)/[PreviewPointer]::GetSystemMetrics(79))
  try {
    $downPacket=if($RightClick){0xc009}else{0xc003}
    $upPacket=if($RightClick){0xc011}else{0xc005}
    [PreviewPointer]::mouse_event($downPacket,$nx,$ny,0,[UIntPtr]::Zero)
    [PreviewPointer]::mouse_event($upPacket,$nx,$ny,0,[UIntPtr]::Zero)
    Start-Sleep -Milliseconds 150
  }finally{[void][PreviewPointer]::SetCursorPos($original.x,$original.y)}
  Write-Output $hit
  return
}
$down=if($RightClick){8}else{2}
$up=if($RightClick){16}else{4}
try {
  [void][PreviewPointer]::SetCursorPos($X,$Y)
  [PreviewPointer]::mouse_event($down,0,0,0,[UIntPtr]::Zero)
  try {
    Start-Sleep -Milliseconds 110
    if ($Trace) {
      $errors=[PreviewPointer]::Track([IntPtr]$Window,$X,$Y,$DeltaX,$DeltaY)
      $sorted=@($errors | Sort-Object)
      [pscustomobject]@{hitTest=$hit;samples=$errors.Count;averagePixels=[Math]::Round(($errors | Measure-Object -Average).Average,2);p95Pixels=[Math]::Round($sorted[[Math]::Ceiling($sorted.Count*.95)-1],2)} | ConvertTo-Json -Compress
    } else {
      [void][PreviewPointer]::SetCursorPos(($X+$DeltaX),($Y+$DeltaY))
      Write-Output $hit
    }
    Start-Sleep -Milliseconds 150
  }finally{[PreviewPointer]::mouse_event($up,0,0,0,[UIntPtr]::Zero)}
  Start-Sleep -Milliseconds 200
}finally{[void][PreviewPointer]::SetCursorPos($original.x,$original.y)}