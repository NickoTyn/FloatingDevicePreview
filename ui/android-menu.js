'use strict';
(() => {
  const panel = document.getElementById('panel');
  const canvas = document.getElementById('canvas');
  const icons = {
    plus:'M12 4v16M4 12h16', back:'m14.8 4.5-7.5 7.5 7.5 7.5', forward:'m9 4.5 7.5 7.5L9 19.5',
    star:'m12 2.7 2.9 6 6.6.9-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.7 6.6-.9Z',
    reload:'M20 5v5h-5 M20 10a8.3 8.3 0 1 0-.6 6.1', copy:'M8 7h12v14H8z M16 3H4v14',
    info:'M12 2.5a9.5 9.5 0 1 1-.01 0 M12 11v6 M12 7h.01',
    history:'M3 5v5h5 M3.7 9a8.6 8.6 0 1 1-.1 6 M12 6.5v5.7l3.9 2.2',
    bookmarks:'M5 3.5h11.5v17L10.8 17 5 20.5z M20 4v15',
    tabs:'M5 3.5h14q1.5 0 1.5 1.5v14q0 1.5-1.5 1.5H5q-1.5 0-1.5-1.5V5q0-1.5 1.5-1.5z M9 12h6',
    device:'M7 2.5h10q1.5 0 1.5 1.5v16q0 1.5-1.5 1.5H7q-1.5 0-1.5-1.5V4q0-1.5 1.5-1.5z M10 18.5h4',
    lock:'M7.5 10V7a4.5 4.5 0 0 1 9 0v3 M5 10h14v11H5z',
    globe:'M12 2.5a9.5 9.5 0 1 1-.01 0 M2.5 12h19 M12 2.5a17.5 17.5 0 0 1 0 19 17.5 17.5 0 0 1 0-19'
  };
  let state;
  function element(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  }
  function svg(name, filled) {
    const ns = 'http://www.w3.org/2000/svg';
    const node = document.createElementNS(ns,'svg'), path = document.createElementNS(ns,'path');
    node.setAttribute('viewBox','0 0 24 24');node.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[name]);if(filled)path.setAttribute('fill','currentColor');
    node.append(path);return node;
  }
  function button(action,label,cls='row',graphic,options={}) {
    const node = element('button',cls);
    node.type='button';node.dataset.action=action;node.setAttribute('aria-label',label);
    if (options.value !== undefined) node.dataset.value=String(options.value);
    node.disabled=Boolean(options.disabled);
    if (graphic) node.append(svg(graphic,options.filled));
    if (options.filled) node.classList.add('saved');
    if (cls !== 'iconbtn') node.append(element('span','',label));
    return node;
  }
  function divider(){return element('hr');}
  function bookmarkLabel(){return state.bookmarked?'Remove bookmark':'Add bookmark';}
  function renderMenu() {
    if(state.mode==='samsung'){
      panel.append(button('new-tab','New tab','row','plus'),button('tabs','Tabs','row','tabs'),divider(),
        button('history','History','row','history'),button('bookmarks','Bookmarks','row','bookmarks'),
        button('bookmark-toggle',bookmarkLabel(),'row','star',{filled:state.bookmarked}),divider(),
        button('copy','Copy address','row','copy'),button('site','Page information','row','info'),
        button('reload','Reload','row','reload'),divider(),button('device-menu','Device menu','row','device'));
      return;
    }
    const quick=element('div','quick');
    quick.append(button('forward','Forward','iconbtn','forward',{disabled:!state.forward}),
      button('bookmark-toggle',bookmarkLabel(),'iconbtn','star',{filled:state.bookmarked}),
      button('copy','Copy link','iconbtn','copy'),button('site','Page info','iconbtn','info'),
      button('reload','Reload','iconbtn','reload'));
    panel.append(quick,divider(),button('new-tab','New tab','row','plus'),
      button('tabs','Tabs','row','tabs'),divider(),button('history','History','row','history'),
      button('bookmarks','Bookmarks','row','bookmarks'),button('back','Back','row','back',{disabled:!state.back}),
      divider(),button('device-menu','Device menu','row','device'));
  }
  function heading(title) {
    const bar=element('header');
    bar.append(button('dismiss','Close','iconbtn','back'),element('h1','',title));
    panel.append(bar);return bar;
  }
  function location(url) {try{return new URL(url).host;}catch{return '';}}
  function badge(url,cls) {return element('span',cls,(location(url).replace(/^www\./,'')[0]||'•').toUpperCase());}
  function renderList(page) {
    const bookmarks=page==='bookmarks';
    const title=bookmarks?'Bookmarks':'History';
    heading(title);
    const list=element('div','section');panel.append(list);
    const items=bookmarks?state.favorites:state.history;
    if(!items.length){list.append(element('p','empty',bookmarks?'No bookmarks':'No history'));return;}
    for(const entry of items){
      const label=entry.name||entry.title||location(entry.url);
      const item=button(bookmarks?'open-bookmark':'go-history',label,'entry',null,{value:bookmarks?entry.url:entry.index});
      const details=element('span');details.append(element('b','',label),element('small','',location(entry.url)));
      item.replaceChildren(badge(entry.url,'badge'),details);list.append(item);
    }
  }
  async function renderTabs() {
    const bar=heading('Tabs');bar.append(button('new-tab','New tab','new','plus'));
    const cards=element('div','cards');panel.append(cards);
    const previews=new Map();
    for(const tab of state.tabs){
      const item=button('focus-tab',tab.title,'card',null,{value:tab.id});
      const title=element('div','card-title');title.append(badge(tab.url,'favicon'),element('b','',tab.title));
      const image=element('div','thumb');image.append(badge(tab.url,'favicon'));
      if(tab.active){item.classList.add('active');item.setAttribute('aria-current','page');}
      item.replaceChildren(title,image);cards.append(item);previews.set(tab.id,image);
    }
    const results=await studio.call('android-menu-thumbs');
    if(!cards.isConnected)return;
    for(const item of results){
      const target=previews.get(item.id);if(!target)continue;
      const image=element('img');image.alt='';image.src=item.image;target.replaceChildren(image);
    }
  }
  function renderInfo(page) {
    const summary=element('div','summary');
    summary.append(element('strong','',page==='bookmark'?state.title:state.host),
      element('small','',page==='bookmark'?state.host:(state.secure?'HTTPS connection':'HTTP connection')));
    panel.append(summary,divider());
    if(page==='bookmark')panel.append(button('bookmark-toggle',bookmarkLabel(),'row','star',{filled:state.bookmarked}));
    else panel.append(button('copy','Copy address','row','copy'));
  }
  function draw(page) {
    panel.dataset.page=page;
    panel.classList.toggle('full',['tabs','history','bookmarks'].includes(page));
    panel.setAttribute('aria-label',page==='menu'?'Browser menu':page);
    panel.replaceChildren();
    if(page==='menu')renderMenu();
    else if(page==='tabs')void renderTabs().catch(()=>{});
    else if(page==='bookmarks'||page==='history')renderList(page);
    else renderInfo(page);
    panel.scrollTop=0;panel.focus({preventScroll:true});
  }
  function invoke(action,value){return studio.call('android-menu-action',{action,value});}
  document.getElementById('backdrop').addEventListener('click',()=>void invoke('dismiss'));
  panel.addEventListener('click',event=>{
    const item=event.target.closest('button[data-action]');
    if(!item||item.disabled)return;
    const {action,value}=item.dataset;
    if(['site','bookmarks','tabs','history'].includes(action)){draw(action);return;}
    void invoke(action,['focus-tab','go-history'].includes(action)?Number(value):value);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();void invoke('dismiss');}
    if(event.key==='Tab'){
      const items=[...panel.querySelectorAll('button:not(:disabled)')];if(!items.length)return;
      if(event.shiftKey && (document.activeElement===items[0]||document.activeElement===panel)){
        event.preventDefault();items[items.length-1].focus();
      }else if(!event.shiftKey && document.activeElement===items[items.length-1]){
        event.preventDefault();items[0].focus();
      }
    }
  });
  function size(){
    canvas.style.width=window.innerWidth/state.scale+'px';
    canvas.style.height=window.innerHeight/state.scale+'px';
    canvas.style.transformOrigin='0 0';
    canvas.style.transform='scale('+state.scale+')';
  }
  studio.call('android-menu-state').then(data=>{
    state=data;document.body.dataset.mode=data.mode;
    canvas.style.setProperty('--corner',data.rotated?'0px':data.corner+'px');
    size();window.addEventListener('resize',size);draw(data.page);
  });
})();
