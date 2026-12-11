const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeUrl,parseConfig,parseSavedConfig,startScale,automaticScale,validAutoMinHeight,geometry,defaults,profiles,userAgent}=require('../dist/profiles');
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
  assert.equal(new Set(profiles.map(p=>p.id)).size,profiles.length);
  for(const p of profiles)for(const scale of [.2,.5,.72,1.5])for(const rotated of [false,true]){
    const c=parseConfig({...defaults,profile:p.id,scale,rotated});const g=geometry(c);
    assert.deepEqual([g.w,g.h],rotated?[p.height,p.width]:[p.width,p.height]);
    const inset=p.family==='phone'&&!rotated?(p.android?.statusHeight??62):0;
    assert.equal(g.statusBarInset,inset);
    assert.equal(g.contentHeight,g.h-inset-g.navigationInset);
    assert.equal(g.content.y,Math.round(inset*scale));
    assert.equal(g.content.y+g.content.height,Math.round((g.h-g.navigationInset)*scale));
    const bare=geometry({...c,framed:false});assert.equal(bare.statusBarInset,0);assert.equal(bare.systemBounds,undefined);
    assert.equal(g.screen.width,Math.round(g.w*scale));assert.ok(g.screen.x+g.screen.width<=g.windowWidth);
  }
  for(const patch of [{scale:NaN},{width:1},{color:'__proto__'},{profile:'x'},{top:0}])assert.throws(()=>parseConfig({...defaults,...patch}));
});
test('each Android profile uses its supported browsers, logical display density and CLI ID',()=>{
  const models=[
    {id:'pixel-9',width:412,height:923,dpr:2.625,browser:'chrome',modes:['full','chrome']},
    {id:'galaxy-s24-ultra',width:384,height:832,dpr:2.8125,browser:'samsung',modes:['full','samsung','chrome']},
  ];
  for(const reference of models){
    const c=parseConfig({profile:reference.id}),g=geometry(c),p=profiles.find(p=>p.id===c.profile);
    assert.deepEqual([g.w,g.h,g.dpr],[reference.width,reference.height,reference.dpr]);
    assert.deepEqual([p.platform,c.browserMode],['android',reference.browser]);
    assert.deepEqual(p.browserModes,reference.modes);
    assert.equal(parseConfig({profile:p.id,browserMode:'safari'}).browserMode,reference.browser);
    assert.deepEqual(parseLaunch(['--device',p.id,'localhost:3000']).ids,[p.id]);
    for(const mode of reference.modes){
      assert.equal(parseSavedConfig({...c,browserMode:mode}).browserMode,mode);
      const ua=userAgent(p,'154.1.2.3',mode);
      assert.match(ua,/Linux; Android 10; K/);
      assert.match(ua,/Chrome\/\d+\.0\.0\.0 Mobile Safari/);
      assert.equal(ua.includes('SamsungBrowser/'),mode==='samsung');
    }
  }
  assert.equal(parseConfig({profile:'pixel-9',browserMode:'samsung'}).browserMode,'chrome');
  assert.equal(parseConfig({profile:'iphone',browserMode:'samsung'}).browserMode,'full');
  assert.equal(parseConfig({profile:'ipad',browserMode:'chrome'}).browserMode,'full');
});

test('Galaxy gesture navigation keeps its bottom inset in either orientation and survives session restore',()=>{
  const base=parseSavedConfig({profile:'galaxy-s24-ultra'});
  assert.equal(base.galaxyGestures,false);
  for(const rotated of [false,true])for(const browserMode of ['full','samsung','chrome']){
    const c=parseSavedConfig({...base,rotated,browserMode,galaxyGestures:true});
    const g=geometry(c);
    assert.equal(g.navigationStyle,'gesture');
    assert.equal(g.navigationInset,24);assert.equal(g.navigationRight,0);
    assert.equal(g.browserBottom,browserMode==='samsung'?52:0);
    assert.equal(geometry(c,true).navigationReserved,browserMode==='chrome'?0:24);
  }
  assert.equal(geometry({...base,galaxyGestures:true,framed:false,browserMode:'full'}).navigationInset,0);
});

test('Android browser chrome, OS bars and camera leave the expected native content rectangle',()=>{
  for(const id of ['pixel-9','galaxy-s24-ultra']){
    const p=profiles.find(p=>p.id===id);
    for(const mode of p.browserModes)for(const rotated of [false,true])for(const framed of [false,true])for(const scale of [.45,1.25]){
      const c=parseConfig({profile:id,browserMode:mode,rotated,framed,scale});
      const g=geometry(c),compact=geometry(c,true),cover=geometry(c,false,true);
      assert.equal(g.contentWidth,g.w-g.contentLeft-g.contentRight);
      assert.equal(g.contentHeight,g.h-g.statusBarInset-g.browserTop-g.browserBottom-g.navigationInset);
      assert.equal(g.content.x+g.content.width,Math.round((g.w-g.contentRight)*scale));
      assert.equal(g.content.y+g.content.height,Math.round((g.h-g.browserBottom-g.navigationInset)*scale));
      const system=mode!=='full'||framed;
      const rightNav=system && rotated && p.android.navigation==='buttons';
      assert.equal(g.navigationInset,system&&!rightNav?p.android.navigationHeight:0);
      assert.equal(g.navigationRight,rightNav?p.android.navigationHeight:0);
      assert.equal(compact.contentHeight-g.contentHeight,g.browserTop+g.browserBottom+g.navigationReserved-compact.navigationReserved);
      if(mode==='chrome' && p.android.navigation==='gesture'){
        const partial=geometry(c,false,false,.5);
        assert.equal(partial.browserTop,g.browserFullTop/2);
        assert.equal(partial.safeArea.bottom,g.navigationInset/2);
        assert.equal(cover.navigationReserved,0);
        assert.equal(cover.safeArea.bottomMax,g.navigationInset);
        assert.equal(compact.gestureOverlay,true);
      }
      assert.equal(g.browserBottom,mode==='samsung'?52:0);
      assert.equal(g.browserTop,mode==='full'?0:rotated?48:56);
      assert.equal(g.safeArea.left,0);
      assert.equal(cover.contentWidth,g.w-g.navigationRight);
      assert.equal(cover.safeArea.right,0);
      assert.equal(!!g.systemBounds,system);
      if(system && rotated){
        assert.ok(g.contentLeft>=g.cutout.height+g.cutout.top);
        assert.equal(g.contentRight,g.navigationRight);
        assert.equal(g.systemBounds.width,Math.round(g.cutout.height*scale));
        assert.equal(cover.safeArea.left,g.contentLeft);
      }
    }
  }
});
