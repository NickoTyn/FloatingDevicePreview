const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'fdp-vscode-')),ext=path.join(root,'extension'),work=path.join(root,'workspace');
fs.mkdirSync(ext);fs.mkdirSync(work);
fs.writeFileSync(path.join(ext,'package.json'),JSON.stringify({name:'floating-preview-terminal-check',displayName:'Terminal check',publisher:'local-qa',version:'1.0.0',engines:{vscode:'^1.90.0'},main:'extension.js',activationEvents:['*']}));
fs.writeFileSync(path.join(ext,'extension.js'),'exports.activate=()=>{};');
const proof=path.join(root,'terminal.txt');
fs.writeFileSync(path.join(ext,'suite.js'),`const vscode=require('vscode'),fs=require('fs');
exports.run=async()=>{
  const terminal=vscode.window.createTerminal({name:'Floating Preview CLI test',shellPath:process.env.SystemRoot+'\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe',shellArgs:['-NoLogo','-NoProfile']});
  terminal.show();
  const file=process.env.FDP_TERMINAL_PROOF;
  try {
    terminal.sendText("floating-preview --help | Out-File -Encoding utf8 -LiteralPath '"+file.replaceAll("'","''")+"'");
    for(let i=0;i<200;i++){if(fs.existsSync(file)&&fs.readFileSync(file,'utf8').includes('--device ID'))return;await new Promise(r=>setTimeout(r,150));}
    throw Error('The integrated terminal did not resolve floating-preview.');
  }finally{terminal.dispose();}
};`);
const exe=path.join(process.env.LOCALAPPDATA,'Programs','Microsoft VS Code','Code.exe');
const env={...process.env,FDP_TERMINAL_PROOF:proof};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(exe,['--new-window','--disable-extensions','--disable-workspace-trust','--disable-updates','--skip-welcome','--skip-release-notes','--user-data-dir='+path.join(root,'user'),'--extensions-dir='+path.join(root,'extensions'),'--extensionDevelopmentPath='+ext,'--extensionTestsPath='+path.join(ext,'suite.js'),work],{env,stdio:'ignore'});
child.on('error',e=>{console.error(e.message);process.exitCode=1;});
child.on('exit',code=>{
  if(code!==0||!fs.existsSync(proof)||!fs.readFileSync(proof,'utf8').includes('--device ID')){console.error('VS Code test failed',code,root);process.exitCode=1;return;}
  fs.copyFileSync(proof,path.join(__dirname,'..','test-output','vscode-terminal.txt'));
  console.log('The global CLI resolved in a new VS Code integrated PowerShell terminal.');
});