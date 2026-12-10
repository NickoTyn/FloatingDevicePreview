import {app} from 'electron';
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {parseSavedConfig,normalizeUrl,defaultAutoMinHeight,validAutoMinHeight,type DeviceConfig} from './profiles';
export type Theme='system'|'light'|'dark';
export interface Settings {autoReload:boolean;autoMinHeight:number;theme:Theme;nav:boolean;scroll:boolean;restore:boolean;history:string[];favorites:{name:string;url:string}[];layouts:{name:string;devices:DeviceConfig[]}[];last:DeviceConfig[]; positions:Record<string,DeviceConfig>}
const blank=():Settings=>({autoReload:true,autoMinHeight:defaultAutoMinHeight,theme:'system',nav:false,scroll:false,restore:true,history:[],favorites:[],layouts:[],last:[],positions:{}});
export function label(value:unknown){if(typeof value!=='string'||!value.trim()||value.trim().length>80)throw Error('Choose a name of 1–80 characters.');return value.trim();}
export class SettingsStore{
  readonly dir=app.getPath('userData');
  readonly file=join(this.dir,'studio.json');
  data=blank();private timer?:NodeJS.Timeout;
  constructor(){
    if(!existsSync(this.file))return;
    try{const r=JSON.parse(readFileSync(this.file,'utf8'));
      const array=(v:unknown)=>Array.isArray(v)?v:[];
      this.data={autoReload:r.autoReload!==false,autoMinHeight:validAutoMinHeight(r.autoMinHeight)?r.autoMinHeight:defaultAutoMinHeight,theme:['light','dark','system'].includes(r.theme)?r.theme:'system',nav:r.nav===true,scroll:r.scroll===true,restore:r.restore!==false,
        history:array(r.history).map(normalizeUrl).slice(0,40),favorites:array(r.favorites).map(v=>({name:label(v.name),url:normalizeUrl(v.url)})),
        layouts:array(r.layouts).map(v=>({name:label(v.name),devices:array(v.devices).map(parseSavedConfig)})),last:array(r.last).map(parseSavedConfig),
        positions:Object.fromEntries(Object.values(r.positions??{}).map(v=>{const c=parseSavedConfig(v);return [c.profile,c];}))};
    }catch(e){console.error('Could not read studio settings',e);}
  }
  remember(url:string){this.data.history=[url,...this.data.history.filter(v=>v!==url)].slice(0,40);this.schedule();}
  schedule(){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),250);}
  flush(){clearTimeout(this.timer);mkdirSync(this.dir,{recursive:true});writeFileSync(this.file+'.tmp',JSON.stringify(this.data,null,2));renameSync(this.file+'.tmp',this.file);}
}