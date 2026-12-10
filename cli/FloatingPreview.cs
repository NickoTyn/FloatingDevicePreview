using System;
using System.IO;
using System.Diagnostics;
using System.Linq;
using System.Text;
using System.Collections.Generic;
internal static class FloatingPreview {
    static readonly string[] Devices = {"iphone","iphone-17-pro","iphone-17-pro-max","iphone-16-pro","pixel-9","galaxy-s24-ultra","ipad","macbook-air","macbook-pro","desktop","custom"};
    static void Help() {
        Console.WriteLine("floating-preview URL [--device ID | --both]");
        Console.WriteLine("Devices: " + string.Join(", ", Devices));
        Console.WriteLine("Without arguments, open Control Center.");
    }
    static string Quote(string value) {
        var result = new StringBuilder("\""); int slashes=0;
        foreach(char c in value) {
            if(c=='\\') { slashes++; continue; }
            if(c=='"') { result.Append('\\',slashes*2+1); result.Append(c); }
            else {result.Append('\\',slashes);result.Append(c);}
            slashes=0;
        }
        result.Append('\\',slashes*2);return result.Append('"').ToString();
    }
    static bool IsInstalledAppRunning(string exe) {
        foreach(var candidate in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(exe))) {
            using(candidate) {
                try { if(string.Equals(candidate.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return true; }
                catch(InvalidOperationException) {}
                catch(System.ComponentModel.Win32Exception) {}
            }
        }
        return false;
    }
    static int Main(string[] args) {
        if(args.Length==1 && (args[0]=="--help"||args[0]=="-h")) {Help();return 0;}
        try {
            string url=null,id=null;bool both=false;
            for(int i=0;i<args.Length;i++){
                string a=args[i];
                if(a=="--both"&&!both)both=true;
                else if(a=="--device"&&id==null&&i+1<args.Length){id=args[++i];if(!Devices.Contains(id))throw new ArgumentException("Unknown device.");}
                else if(!a.StartsWith("-")&&url==null){
                    Uri parsed; string address=a.Contains("://")?a:"http://"+a;
                    if(a.Length>8192||a.Any(char.IsWhiteSpace)||a.Contains("\\")||!Uri.TryCreate(address,UriKind.Absolute,out parsed)||(parsed.Scheme!="http"&&parsed.Scheme!="https")||parsed.UserInfo!="")
                        throw new ArgumentException("Use an HTTP or HTTPS address without embedded credentials.");
                    url=parsed.AbsoluteUri;
                }else throw new ArgumentException("Invalid argument: "+a);
            }
            if((both&&id!=null)||(args.Length>0&&url==null))throw new ArgumentException("Choose one URL and one device option.");
            string exe=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"..","Floating Device Preview.exe"));
            if(!File.Exists(exe))throw new FileNotFoundException("The installed application could not be located.",exe);
            var forwarded=new List<string>();
            // A handoff process does not render a page or own the running instance's shader cache.
            if(IsInstalledAppRunning(exe))forwarded.Add("--disable-gpu-shader-disk-cache");
            forwarded.Add("--fdp-open");
            if(both)forwarded.Add("--both");if(id!=null){forwarded.Add("--device");forwarded.Add(id);}
            // Electron on Windows requires the URL to be the final positional argument.
            if(url!=null)forwarded.Add(url);
            var start=new ProcessStartInfo(exe,string.Join(" ",forwarded.Select(Quote))){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(exe)};
            start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            using(var child=Process.Start(start)){} return 0;
        }catch(Exception e){Console.Error.WriteLine(e.Message);Help();return 2;}
    }
}