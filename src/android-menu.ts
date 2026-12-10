import {clipboard,Menu,type MenuItemConstructorOptions} from 'electron';
import type {Device} from './device';
import type {SettingsStore} from './settings';

const menuCommands=new Set(['android-menu','android-bookmark','android-bookmarks','android-site']);
const escaped=(label:string)=>label.replaceAll('&','&&');

export function handleAndroidMenu(device:Device,command:string,store:SettingsStore,publish:()=>void,deviceMenu:()=>void){
  if(!menuCommands.has(command))return false;
  const url=device.config.url;
  const wc=device.page.webContents;
  const favorites=store.data.favorites;
  const saved=favorites.some(item=>item.url===url);
  const favorite:MenuItemConstructorOptions={
    label:saved?'Remove bookmark':'Add bookmark',
    click:()=>{
      if(saved)store.data.favorites=store.data.favorites.filter(item=>item.url!==url);
      else{
        const base=(wc.getTitle().trim() || new URL(url).host).slice(0,72);
        let name=base,index=2;
        while(store.data.favorites.some(item=>item.name===name)){
          name=base+' ('+index+')';index++;
        }
        store.data.favorites=[{name,url},...store.data.favorites.filter(item=>item.url!==url)].slice(0,80);
      }
      publish();
    }
  };
  const bookmarks:MenuItemConstructorOptions[]=favorites.map(item=>({
    label:escaped(item.name),click:()=>void device.load(item.url)
  }));
  if(!bookmarks.length)bookmarks.push({label:'No bookmarks',enabled:false});
  let items:MenuItemConstructorOptions[];
  if(command==='android-bookmark')items=[favorite];
  else if(command==='android-bookmarks')items=bookmarks;
  else if(command==='android-site'){
    const site=new URL(url);
    items=[{label:escaped(site.host),enabled:false},{label:site.protocol==='https:'?'HTTPS connection':'HTTP connection',enabled:false},
      {type:'separator'},{label:'Copy address',click:()=>clipboard.writeText(url)}];
  }else{
    const history=wc.navigationHistory;
    items=[
      {label:'New tab',click:()=>device.popup(url)},
      {label:'Back',enabled:history.canGoBack(),click:()=>history.goBack()},
      {label:'Forward',enabled:history.canGoForward(),click:()=>history.goForward()},
      {label:'Reload',click:()=>device.reload()},
      {type:'separator'},favorite,{label:'Bookmarks',submenu:bookmarks},
      {label:'Copy address',click:()=>clipboard.writeText(url)},
      {type:'separator'},{label:'Device menu',click:deviceMenu}
    ];
  }
  Menu.buildFromTemplate(items).popup({window:device.win});
  return true;
}
