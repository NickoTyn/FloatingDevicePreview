import {Menu,Tray,app} from 'electron';
export function createTray(icon:string,open:()=>void){
  const tray=new Tray(icon);tray.setToolTip('Floating Device Preview');
  tray.on('click',open);
  tray.setContextMenu(Menu.buildFromTemplate([{label:'Open Control Center',click:open},{type:'separator'},{label:'Quit Floating Device Preview',click:()=>app.quit()}]));
  return tray;
}