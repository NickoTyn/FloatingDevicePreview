const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeUrl,parseConfig,parseSavedConfig,startScale,automaticScale,validAutoMinHeight,geometry,defaults,profiles}=require('../dist/profiles');
const {parseLaunch}=require('../dist/cli');
test('URLs and arbitrary working directories',()=>{
  for(const url of ['localhost:4200','127.0.0.1:8080/a','192.168.1.20:5173','[::1]:4200'])assert.match(normalizeUrl(url),/^http:/);
  for(const bad of ['file:///C:/Windows','javascript:alert(1)','data:text/plain,x','ftp://localhost','https://a:b@host',''])assert.throws(()=>normalizeUrl(bad));
  assert.deepEqual(parseLaunch(['http://localhost:3000','--both']).ids,['iphone','desktop']);
  assert.deepEqual(parseLaunch(['--device','ipad','localhost:3000']).ids,['ipad']);
  assert.throws(()=>parseLaunch(['localhost:3000','--both','--device','desktop']));
});
test('legacy saved devices use Full and iPhone modes reserve browser space',()=>{
  const legacy={...defaults};delete legacy.browserMode;
  assert.equal(parseConfig(legacy).browserMode,'full');
  assert.throws(()=>parseConfig({...legacy,browserMode:'unknown'}));
  for(const [browserMode,expanded,compact] of [['safari',812,812],['chrome',680,792],['full',812,812]]){
    const c=parseConfig({...legacy,browserMode});
    assert.equal(geometry(c).contentHeight,expanded);
    assert.equal(geometry(c,true).contentHeight,compact);
    for(const scale of [.2,.55,.72,1.5]){
      const g=geometry({...c,scale});
      assert.equal(g.content.y+g.content.height,Math.round((g.h-(browserMode==='safari'?0:g.browserBottom))*scale));
    }
  }
});
test('with no height floor, DPI compensation preserves the physical footprint',()=>{
  for(const p of profiles)for(const factor of [1,1.25,1.5,2,3,5]){
    const c=parseConfig({profile:p.id,scaleMode:'auto'});
    c.scale=automaticScale(c,{scaleFactor:factor,workArea:{width:4096,height:2160}},0);
    const g=geometry(c),baseline=geometry({...c,scale:startScale(p.id)});
    for(const k of ['windowWidth','windowHeight'])assert.ok(Math.abs(g[k]*factor-baseline[k])<=(factor+1)/2);
  }
  assert.equal(parseConfig({}).scaleMode,'auto');
  assert.equal(parseConfig({scale:.72}).scaleMode,'manual');
  assert.equal(parseSavedConfig({profile:'desktop',scale:.46}).scaleMode,'auto');
  assert.equal(parseSavedConfig({profile:'iphone',scale:.65}).scaleMode,'manual');
  assert.equal(parseSavedConfig({scale:.72,scaleMode:'manual'}).scaleMode,'manual');
  assert.throws(()=>parseConfig({scale:.15,scaleMode:'manual'}));
});
test('automatic window height uses logical screen units and fits both work-area dimensions',()=>{
  const large={scaleFactor:2,workArea:{width:1440,height:850}};
  for(const p of profiles)for(const framed of [false,true])for(const rotated of [false,true]){
    const c=parseConfig({...defaults,profile:p.id,framed,rotated});
    const natural=geometry({...c,scale:1});
    const scale=automaticScale(c,large,640),g=geometry({...c,scale});
    assert.ok(g.windowWidth<=1440 && g.windowHeight<=850);
    if(640*natural.windowWidth/natural.windowHeight<=1440)assert.ok(g.windowHeight>=640);
    else assert.equal(g.windowWidth,1440);
  }
  assert.equal(geometry({...defaults,scale:automaticScale(defaults,large,640)}).windowHeight,640);
  assert.equal(geometry({...defaults,scale:automaticScale(defaults,{...large,workArea:{width:600,height:400}},640)}).windowHeight,400);
  const tiny=parseConfig({profile:'custom',width:240,height:240,framed:false});
  assert.equal(parseSavedConfig({...tiny,scale:automaticScale(tiny,large,640)}).scale,640/240);
  for(const v of [-1,640.5,NaN,'640',4321])assert.equal(validAutoMinHeight(v),false);
  for(const v of [0,640,4320])assert.equal(validAutoMinHeight(v),true);
});
test('all profiles keep their layout at every display scale',()=>{
  assert.equal(profiles.length,9);
  for(const p of profiles)for(const scale of [.2,.5,.72,1.5])for(const rotated of [false,true]){
    const c=parseConfig({...defaults,profile:p.id,scale,rotated});const g=geometry(c);
    assert.deepEqual([g.w,g.h],rotated?[p.height,p.width]:[p.width,p.height]);
    const inset=p.family==='phone'&&!rotated?62:0;
    assert.equal(g.statusBarInset,inset);
    assert.equal(g.contentHeight,g.h-inset);
    assert.equal(g.content.y,Math.round(inset*scale));
    assert.equal(g.content.y+g.content.height,g.screen.height);
    const bare=geometry({...c,framed:false});assert.equal(bare.statusBarInset,0);assert.equal(bare.systemBounds,undefined);
    assert.equal(g.screen.width,Math.round(g.w*scale));assert.ok(g.screen.x+g.screen.width<=g.windowWidth);
  }
  for(const patch of [{scale:NaN},{width:1},{color:'__proto__'},{profile:'x'},{top:0}])assert.throws(()=>parseConfig({...defaults,...patch}));
});