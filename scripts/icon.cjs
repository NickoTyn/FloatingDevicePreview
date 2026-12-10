const {PNG}=require('pngjs');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','assets');fs.mkdirSync(dir,{recursive:true});
function round(x,y,l,t,r,b,rad){const cx=Math.max(l+rad,Math.min(x,r-rad)),cy=Math.max(t+rad,Math.min(y,b-rad));return (x-cx)**2+(y-cy)**2<=rad**2;}
function pixel(x,y){
 if(!round(x,y,1,1,63,63,14))return [0,0,0,0];
 const v=Math.max(0,1-(x+y)/100);let c=[29+28*v,48+38*v,39+30*v,255];
 const band=(l,t,r,b,rad,weight)=>round(x,y,l,t,r,b,rad)&&!round(x,y,l+weight,t+weight,r-weight,b-weight,rad-weight);
 if(band(11,15,48,44,4,2.4)||round(x,y,19,46,37,48,1))c=[171,202,175,255];
 if(round(x,y,34,25,53,54,4))c=[33,54,41,255];
 if(band(34,25,53,54,4,2.5)||round(x,y,40,28,47,30,1))c=[230,242,219,255];
 return c;
}
const entries=[16,24,32,48,64,128,256].map(n=>{const img=new PNG({width:n,height:n});
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const sums=[0,0,0,0];for(let j=0;j<4;j++)for(let i=0;i<4;i++){const c=pixel((x+(i+.5)/4)*64/n,(y+(j+.5)/4)*64/n);for(let k=0;k<4;k++)sums[k]+=c[k];}
 for(let k=0;k<4;k++)img.data[(y*n+x)*4+k]=Math.round(sums[k]/16);}
 return {n,bytes:PNG.sync.write(img)};});
fs.writeFileSync(path.join(dir,'studio.png'),entries.at(-1).bytes);
const header=Buffer.alloc(6+16*entries.length);header.writeUInt16LE(1,2);header.writeUInt16LE(entries.length,4);let off=header.length;
entries.forEach(({n,bytes},i)=>{const a=6+16*i;header[a]=header[a+1]=n===256?0:n;header.writeUInt16LE(1,a+4);header.writeUInt16LE(32,a+6);header.writeUInt32LE(bytes.length,a+8);header.writeUInt32LE(off,a+12);off+=bytes.length;});
fs.writeFileSync(path.join(dir,'studio.ico'),Buffer.concat([header,...entries.map(e=>e.bytes)]));