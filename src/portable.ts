import {app,dialog} from 'electron';
import {isAbsolute,join} from 'node:path';
import {mkdirSync} from 'node:fs';
const directory=process.env.PORTABLE_EXECUTABLE_DIR;
try {
  if(directory){
    if(!isAbsolute(directory))throw Error('Invalid portable directory.');
    const profile=join(directory,'Floating Device Preview Data');
    mkdirSync(profile,{recursive:true});
    app.setPath('userData',profile);
    app.setPath('sessionData',profile);
  }
  require('./main');
}catch(e){
  dialog.showErrorBox('Floating Device Preview Portable','Choose a writable folder for the portable executable.\n\n'+String(e));
  app.exit(1);
}