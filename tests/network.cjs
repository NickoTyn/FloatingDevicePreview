const {app,ipcMain}=require('electron'),{Device}=require('../dist/device'),{defaults}=require('../dist/profiles');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const evidence=path.join(__dirname,'..','test-output','network.json');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'fdp-network-'));app.setPath('userData',profile);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
  let server;
  try {
    ipcMain.handle('studio',()=>{});
    const addr=Object.values(os.networkInterfaces()).flat().find(i=>i&&i.family==='IPv4'&&!i.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address));
    const host=addr?.address??'127.0.0.1';
    server=http.createServer((req,res)=>{
      res.setHeader('content-type','text/html');
      if(req.method==='POST'&&req.url==='/login'){res.writeHead(303,{'set-cookie':'fdp_session=qa; HttpOnly; SameSite=Strict; Path=/','location':'/private'});res.end();return;}
      if(req.url==='/private'){const valid=(req.headers.cookie??'').includes('fdp_session=qa');res.writeHead(valid?200:401);res.end(valid?'<title>Signed in</title>':'Unauthorized');return;}
      res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><form method="post" action="/login"><button>Test sign-in</button></form>');
    });
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,host,ok);});
    const local='http://'+host+':'+server.address().port+'/';
    const d=new Device({...defaults,url:local,scale:.4},()=>{},()=>{},()=>{});await d.ready;
    for(let i=0;i<60&&d.status!=='Live';i++)await pause(100);
    assert.equal(d.status,'Live');
    await d.page.webContents.executeJavaScript("document.querySelector('button').click()");
    for(let i=0;i<60&&d.page.webContents.getTitle()!=='Signed in';i++)await pause(100);
    assert.equal(d.page.webContents.getTitle(),'Signed in');
    await d.load('https://example.com/');
    assert.equal(d.status,'Live');assert.match(await d.page.webContents.executeJavaScript('document.title'),/Example Domain/i);
    const result={privateAddress:!!addr,httpFormLogin:true,httpOnlySessionCookie:true,trustedHttps:'https://example.com/'};
    fs.writeFileSync(evidence,JSON.stringify(result,null,2));console.log(result);app.exit(0);
  }catch(e){console.error(e);app.exit(1);}finally{server?.close();}
});