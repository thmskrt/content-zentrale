// The only door between the page and the Mac. Everything here is a plain question or a plain message.
const { contextBridge, ipcRenderer: ipc } = require('electron');
const ask = (name, ...a) => ipc.invoke(name, ...a).then(r => { if (r.ok) return r.v; throw Object.assign(new Error(r.message), { kind: r.kind }); });
contextBridge.exposeInMainWorld('zentrale', {
  load: () => ask('load'),
  save: (kind, id, entry) => ask('save', kind, id, entry),
  saveMany: list => ask('saveMany', list),
  picture: bytes => ask('picture', bytes),
  sync: p => ask('sync', p),
  radar: () => ask('radar'),
  connect: (p, input) => ask('connect', p, input),
  disconnect: p => ask('disconnect', p),
  copy: text => ask('copy', text),
  client: text => ask('client', text),
  signIn: () => ask('signIn'),
  signOut: () => ask('signOut'),
  retention: vid => ask('retention', vid),
  detail: (vid, days) => ask('detail', vid, days),
  images: (what, x) => ask('images', what, x),
  phone: (what, x) => ask('phone', what, x),
  engine: (part, what, ...a) => ask('engine', part, what, ...a),
  update: () => ask('update'),
  restart: () => ask('restart'),
  open: url => ask('open', url),
  station: (what, x) => ask('station', what, x),
  werkstatt: (what, x) => ask('werkstatt', what, x),
  on: (name, f) => { if (['yt', 'radar', 'menu', 'full', 'update', 'adopt', 'phone', 'picture', 'images', 'engine', 'jobs', 'work', 'live', 'style', 'studio', 'agent', 'werkstatt'].includes(name)) ipc.on(name, (_, x) => f(x)); },
});
