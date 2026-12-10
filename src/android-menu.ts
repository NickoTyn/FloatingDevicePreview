import {clipboard, WebContentsView, type IpcMainInvokeEvent, type WebContents} from 'electron';
import {Device, localPrefs, lockLocal, ui} from './device';
import {geometry, profiles} from './profiles';
import type {SettingsStore} from './settings';
import {trusted} from './ipc';

const openingPages = new Map([
  ['android-menu', 'menu'], ['android-bookmark', 'bookmark'], ['android-bookmarks', 'bookmarks'],
  ['android-site', 'site'], ['browser-windows', 'tabs']
]);

interface Panel {
  device: Device;
  view: WebContentsView;
  store: SettingsStore;
  page: string;
  publish: () => void;
  deviceMenu: () => void;
  devices: () => Device[];
  cleanup: () => void;
}

const byDevice = new Map<Device, Panel>();
const bySender = new Map<WebContents, Panel>();

export function dismissAndroidMenu(device: Device) {
  const panel = byDevice.get(device);
  if (!panel) return;
  byDevice.delete(device);
  bySender.delete(panel.view.webContents);
  panel.cleanup();
  if (!device.win.isDestroyed()) device.win.contentView.removeChildView(panel.view);
  if (!panel.view.webContents.isDestroyed()) panel.view.webContents.close();
}

export function handleAndroidMenu(device: Device, command: string, store: SettingsStore, publish: () => void,
    deviceMenu: () => void, devices: () => Device[]) {
  const existing = byDevice.get(device);
  const page = openingPages.get(command);
  if (existing && (command === 'back' || page === existing.page)) {
    dismissAndroidMenu(device);
    return true;
  }
  if (!page) return false;
  dismissAndroidMenu(device);
  const view = new WebContentsView({webPreferences: localPrefs});
  const contents = view.webContents;
  lockLocal(contents);
  device.bindControlKeys?.(contents);
  view.setBackgroundColor('#00000000');
  const g = geometry(device.config);
  const px = (value: number) => Math.round(value * device.config.scale);
  // A sibling native view sits above the guest surface. Leave the system bars and camera accessible.
  const left = px(g.landscapeSafe), top = px(g.statusBarInset);
  view.setBounds({x: g.screen.x + left, y: g.screen.y + top,
    width: g.screen.width - left - px(g.navigationRight), height: g.screen.height - top - px(g.navigationInset)});
  const close = () => dismissAndroidMenu(device);
  const onNavigation = (_: unknown, _url: string, sameDocument: boolean, mainFrame: boolean) => {
    if (mainFrame && !sameDocument) close();
  };
  const pageContents = device.page.webContents;
  pageContents.on('did-start-navigation', onNavigation);
  device.win.on('closed', close);
  device.win.on('blur', close);
  contents.on('context-menu', event => {event.preventDefault(); close(); deviceMenu();});
  contents.once('render-process-gone', close);
  const panel: Panel = {device, view, page, store, publish, deviceMenu, devices, cleanup: () => {
    device.win.removeListener('closed', close);
    device.win.removeListener('blur', close);
    pageContents.removeListener('did-start-navigation', onNavigation);
    contents.removeListener('render-process-gone', close);
  }};
  byDevice.set(device, panel);
  bySender.set(contents, panel);
  view.setVisible(false);
  device.win.contentView.addChildView(view);
  void contents.loadFile(ui('android-menu.html')).then(() => {
    if (byDevice.get(device) !== panel) return;
    view.setVisible(true);
    contents.focus();
  }).catch(() => {if (byDevice.get(device) === panel) close();});
  return true;
}

export function androidMenuSender(event: IpcMainInvokeEvent) {
  return bySender.has(event.sender) && trusted(event, 'android-menu.html');
}

function state(panel: Panel) {
  const {device, store} = panel;
  const {url, scale, profile, browserMode} = device.config;
  const history = device.page.webContents.navigationHistory;
  const current = new URL(url);
  const g = geometry(device.config);
  return {
    page: panel.page, mode: browserMode === 'full' ? profiles.find(p => p.id === profile)!.defaultBrowser : browserMode,
    scale, url, host: current.host, secure: current.protocol === 'https:', title: device.page.webContents.getTitle() || current.host,
    corner: Math.max(0, g.radius - g.navigationInset), rotated: device.config.rotated,
    back: history.canGoBack(), forward: history.canGoForward(), favorites: store.data.favorites,
    bookmarked: store.data.favorites.some(f => f.url === url),
    tabs: panel.devices().filter(d => !d.win.isDestroyed()).map(d => ({
      id: d.win.id, active: d === device, title: d.page.webContents.getTitle() || new URL(d.config.url).host, url: d.config.url
    })),
    history: history.getAllEntries().map((entry, index) => ({title: entry.title, url: entry.url, index}))
      .filter(entry => /^https?:/.test(entry.url)).slice(-80).reverse()
  };
}

function toggleBookmark(panel: Panel) {
  const {device, store} = panel;
  const url = device.config.url;
  if (store.data.favorites.some(item => item.url === url)) {
    store.data.favorites = store.data.favorites.filter(item => item.url !== url);
  } else {
    const base = (device.page.webContents.getTitle().trim() || new URL(url).host).slice(0, 72);
    let name = base, index = 2;
    while (store.data.favorites.some(item => item.name === name)) name = base + ' (' + index++ + ')';
    store.data.favorites = [{name, url}, ...store.data.favorites].slice(0, 80);
  }
  panel.publish();
}

export async function handleAndroidMenuAction(event: IpcMainInvokeEvent, command: string, payload: unknown) {
  const panel = bySender.get(event.sender);
  if (!panel || !androidMenuSender(event)) throw Error('Unknown browser panel.');
  if (command === 'android-menu-state') return state(panel);
  const {device} = panel;
  if (command === 'android-menu-thumbs') {
    const results = await Promise.all(panel.devices().filter(d => !d.win.isDestroyed()).slice(0, 12).map(async d => {
      try {
        const id = d.win.id;
        const image = await d.page.webContents.capturePage();
        if (!image.isEmpty()) return {id, image: image.resize({width: 240}).toDataURL()};
      } catch { /* The tab can close while its preview is being captured. */ }
    }));
    return results.filter(Boolean);
  }
  if (command !== 'android-menu-action' || !payload || typeof payload !== 'object') throw Error('Unknown browser action.');
  const {action, value} = payload as {action?: unknown; value?: unknown};
  const close = () => dismissAndroidMenu(device);
  const history = device.page.webContents.navigationHistory;
  switch (action) {
    case 'dismiss': close(); break;
    case 'reload': close(); device.reload(); break;
    case 'back': close(); if (history.canGoBack()) history.goBack(); break;
    case 'forward': close(); if (history.canGoForward()) history.goForward(); break;
    case 'new-tab': close(); device.popup(device.config.url); break;
    case 'copy': clipboard.writeText(device.config.url); close(); break;
    case 'bookmark-toggle': toggleBookmark(panel); close(); break;
    case 'device-menu': close(); panel.deviceMenu(); break;
    case 'open-bookmark': {
      const match = panel.store.data.favorites.find(f => f.url === value);
      if (match) {close(); await device.load(match.url);}
      break;
    }
    case 'go-history':
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < history.length()) {
        close(); history.goToIndex(value);
      }
      break;
    case 'focus-tab': {
      const selected = panel.devices().find(d => !d.win.isDestroyed() && d.win.id === value);
      if (selected) {
        close(); if (selected.win.isMinimized()) selected.win.restore();
        selected.win.show(); selected.win.focus(); selected.page.webContents.focus();
      }
      break;
    }
    default: throw Error('Unknown browser action.');
  }
}
