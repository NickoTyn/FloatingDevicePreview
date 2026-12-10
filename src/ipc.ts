import {type IpcMainInvokeEvent} from 'electron';
import {pathToFileURL} from 'node:url';
import {ui} from './device';

export function trusted(event:IpcMainInvokeEvent,file:string){
  return event.senderFrame===event.sender.mainFrame && event.senderFrame.url===pathToFileURL(ui(file)).href;
}