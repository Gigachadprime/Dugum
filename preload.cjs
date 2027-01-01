const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('dugum',{request:data=>ipcRenderer.invoke('dugum:request',data)})
