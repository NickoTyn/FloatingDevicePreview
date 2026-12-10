import {app, nativeImage, net} from 'electron';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {join} from 'node:path';

const source='https://images.samsung.com/kdp/goods/2023/12/27/bfde187f-c694-40c1-9af0-184757092e23.png';
const digest='c25f95bbf9dc5fccbed04671714a368441851e81512410bbe89a3da709f1ddc9';
const valid=(data:Buffer)=>data.length===681653 && createHash('sha256').update(data).digest('hex')===digest;

async function readFront(){
  const directory=join(app.getPath('userData'),'hardware-art');
  const path=join(directory,'sm-s928-titanium-gray.png');
  let photo=await readFile(path).catch(()=>Buffer.alloc(0));
  if(!valid(photo)){
    const response=await net.fetch(source,{credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('Samsung product photo unavailable.');
    photo=Buffer.from(await response.arrayBuffer());
    if(!valid(photo))throw Error('Samsung product photo differs from the calibrated reference.');
    await mkdir(directory,{recursive:true});
    const temporary=path+'.'+process.pid+'.tmp';
    await writeFile(temporary,photo);
    await rename(temporary,path);
  }
  const width=524,height=1073,screen={x:22,y:18,width:477,height:1033};
  const original=nativeImage.createFromBuffer(photo);
  const cameraUrl=original.crop({x:947,y:134,width:23,height:23}).toDataURL();
  const crop=original.crop({x:698,y:105,width,height});
  const pixels=crop.toBitmap();
  // Remove the product wallpaper, preserving every pixel of the surrounding rail and side keys.
  for(let y=screen.y;y<screen.y+screen.height;y++){
    pixels.fill(0,4*(width*y+screen.x),4*(width*y+screen.x+screen.width));
  }
  // Preserve the black glass outside the rounded opening after removing the wallpaper.
  const radius=3;
  for(let dy=0;dy<radius;dy++){
    for(let dx=0;dx<radius;dx++){
      const distance=Math.hypot(radius-dx-.5,radius-dy-.5);
      const alpha=Math.round(255*Math.max(0,Math.min(1,distance-radius+.5)));
      for(const row of [screen.y+dy,screen.y+screen.height-1-dy]){
        for(const column of [screen.x+dx,screen.x+screen.width-1-dx]){
          pixels[4*(row*width+column)+3]=alpha;
        }
      }
    }
  }
  const url=nativeImage.createFromBitmap(pixels,{width,height}).toDataURL();
  return {url,width,height,screen,cameraUrl};
}
let cached:ReturnType<typeof readFront>|undefined;
export function samsungFront(){
  cached??=readFront().catch((error:unknown)=>{cached=undefined;throw error;});
  return cached;
}
