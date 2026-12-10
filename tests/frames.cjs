const {app,BrowserWindow,screen,ipcMain}=require('electron');
const {Device}=require('../dist/device'),{parseConfig,geometry}=require('../dist/profiles');
const {join}=require('node:path');
const fs=require('node:fs'),{tmpdir}=require('node:os'),{execFileSync}=require('node:child_process');
const url=process.env.FDP_TEST_URL;
if(!url)throw Error('Use npm run test:frames.');
app.setPath('userData',fs.mkdtempSync(join(tmpdir(),'fdp-frames-')));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
  try{
    ipcMain.handle('studio',()=>{});
    const area=screen.getPrimaryDisplay().workArea,out=join(__dirname,'..','test-output');
    fs.mkdirSync(out,{recursive:true});
    const backdrop=new BrowserWindow({frame:false,show:false,alwaysOnTop:true,webPreferences:{sandbox:true}});
    await backdrop.loadURL('data:text/html,<body style="background:%23cfd7ce">');
    for(const [profile,scale] of [['desktop',.44],['macbook-air',.56],['ipad',.4],['iphone',.64],['pixel-9',.85],['galaxy-s24-ultra',.85]]){
      const c=parseConfig({profile,scale,url});
      const g=geometry(c);c.x=area.x+Math.max(0,Math.floor((area.width-g.windowWidth)/2));c.y=area.y+Math.max(0,Math.floor((area.height-g.windowHeight)/2));
      backdrop.setBounds({x:c.x-12,y:c.y-12,width:g.windowWidth+24,height:g.windowHeight+24});backdrop.showInactive();
      const d=new Device(c,()=>{},()=>{},()=>{});await d.ready;
      for(let n=0;n<80&&d.status!=='Live';n++)await pause(100);
      if(d.status!=='Live')throw Error('Demo did not load for '+profile);
      d.win.moveTop();await pause(350);
      const b=screen.dipToScreenRect(d.win,d.win.getBounds()),path=join(out,'frame-'+profile+'.png');
      execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'capture.ps1'),String(b.x),String(b.y),String(b.width),String(b.height),path],{windowsHide:true});
      const {PNG}=require('pngjs'),img=PNG.sync.read(fs.readFileSync(path));
      if(img.data[0]!==207||img.data[1]!==215||img.data[2]!==206)throw Error('Frame capture was obscured.');
      console.log('Captured '+profile+' from its native window');d.win.destroy();
    }
    app.exit(0);
  }catch(e){console.error(e);app.exit(1);}
});