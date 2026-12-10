const {BrowserWindow}=require('electron');

function deviceMenu(owner){
  return BrowserWindow.getAllWindows().find(w=>w.isVisible() && w.title==='Device menu' && w.getParentWindow()?.id===owner.id);
}
function key(w,keyCode){
  w.webContents.sendInputEvent({type:'keyDown',keyCode});w.webContents.sendInputEvent({type:'keyUp',keyCode});
}
async function checkHover(menu,until){
  const assert=require('node:assert/strict');
  const js=code=>menu.webContents.executeJavaScript(code);
  const bounds=selector=>js('document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect().toJSON()');
  const move=(x,y)=>menu.webContents.sendInputEvent({type:'mouseMove',x:Math.round(x),y:Math.round(y)});
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const expanded=id=>js('document.getElementById('+JSON.stringify(id)+').getAttribute("aria-expanded")==="true" && !document.getElementById("choices").hidden');
  const root=await bounds('#panel'),native=menu.getBounds();
  async function hover(id){
    const row=await bounds('#'+id);
    move(row.x+row.width/2,row.y+row.height/2);
    await until(()=>expanded(id),'hover '+id);
    const child=await bounds('#choices');
    assert.deepEqual(await bounds('#panel'),root);
    assert.deepEqual(menu.getBounds(),native);
    assert.ok(child.left>=root.right || child.right<=root.left,'Flyout must appear beside the main menu');
    return {row,child};
  }
  await hover('profile');
  const {row,child}=await hover('browser');
  const last=await bounds('#options button:last-child');
  const right=child.left>=root.right;
  const from={x:row.x+row.width/2,y:row.y+row.height/2};
  const to={x:right?last.left+12:last.right-12,y:last.y+last.height/2};
  for(let step=1;step<=20;step++){
    move(from.x+(to.x-from.x)*step/20,from.y+(to.y-from.y)*step/20);
    await pause(22);
  }
  await pause(350);
  assert.ok(await expanded('browser'),'Diagonal travel across nearby rows must preserve the open flyout');
  await hover('scale');
  key(menu,'Escape');
  await until(()=>js("document.getElementById('choices').hidden && document.activeElement.id==='scale'"),'Escape returns to the parent');
  assert.ok(menu.isVisible());
  await hover('browser');
  const ordinary=await bounds('[data-command="rotate"]');
  move(ordinary.x+ordinary.width/2,ordinary.y+ordinary.height/2);
  await until(()=>js("document.getElementById('choices').hidden"),'ordinary menu item closes flyout');
}
module.exports={deviceMenu,key,checkHover};
