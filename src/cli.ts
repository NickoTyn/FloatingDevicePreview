import {normalizeUrl,profiles} from './profiles';
export interface LaunchRequest{url:string;ids:string[]}
export function parseLaunch(args:string[]):LaunchRequest|undefined{
  if(!args.length)return;
  let url:string|undefined,id:string|undefined,both=false;
  for(let i=0;i<args.length;i++){
    const arg=args[i];
    if(arg==='--both'&&!both)both=true;
    else if(arg==='--device'&&!id){id=args[++i];if(!profiles.some(p=>p.id===id))throw Error('Unknown device.');}
    else if(!arg.startsWith('-')&&!url)url=normalizeUrl(arg);
    else throw Error('Usage: floating-preview URL [--device ID | --both]');
  }
  if(!url||(both&&id))throw Error('Supply one URL and one device option.');
  return {url,ids:both?['iphone','desktop']:[id??'iphone']};
}