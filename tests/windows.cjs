const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
(async()=>{
  const {createServer}=await import('vite');
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'floating-preview-qa-'));
  const demo=path.join(root,'demo');
  await fs.cp(path.join(__dirname,'..','demo'),demo,{recursive:true});
  const vite=await createServer({root:demo,configFile:false,server:{host:'127.0.0.1',port:0},logLevel:'error'});
  try{
    await vite.listen();const port=vite.httpServer.address().port;
    const unused=require('node:net').createServer();await new Promise(r=>unused.listen(0,'127.0.0.1',r));const offline='http://127.0.0.1:'+unused.address().port+'/';await new Promise(r=>unused.close(r));
    const env={FDP_OFFLINE_URL:offline,...process.env,FDP_TEST_ROOT:root,FDP_TEST_URL:'http://127.0.0.1:'+port+'/'};delete env.ELECTRON_RUN_AS_NODE;
    const p=spawn(require('electron'),[path.join(__dirname,process.argv.includes('--live-reload')?'live-reload.cjs':process.argv.includes('--android')?'android.cjs':process.argv.includes('--frames')?'frames.cjs':process.argv.includes('--browsers')?'browsers.cjs':'acceptance.cjs')],{env,stdio:'inherit'});
    process.exitCode=await new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',c=>resolve(c??1));});
  }finally{await vite.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});