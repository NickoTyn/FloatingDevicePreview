import {accent} from './theme.js';
function paint(color){document.documentElement.style.setProperty('--accent',color);}
paint(accent);
if(import.meta.hot)import.meta.hot.accept('./theme.js',m=>{if(m)paint(m.accent);});
const metrics=document.querySelector('#metrics');
function measure(){metrics.textContent=innerWidth+' × '+innerHeight+' CSS px   /   DPR '+Number(devicePixelRatio.toFixed(2))+'   /   '+(matchMedia('(min-width:800px)').matches?'Desktop layout':'Mobile layout');}
measure();addEventListener('resize',measure);
document.querySelector('#save').onclick=()=>{document.cookie='field_session=active; SameSite=Lax; path=/';document.querySelector('#result').textContent='Saved: '+document.querySelector('#note').value;};