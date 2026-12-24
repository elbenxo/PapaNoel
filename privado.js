// Datos familiares cifrados (AES-GCM). La clave va tras # en el enlace: nunca se envía a ningún servidor ni está en el repositorio.
// Los cambios entre dispositivos viajan también cifrados por ntfy.sh, en un canal cuyo nombre sale de la clave.
window.abrirPrivado = async function (on) {
  const LS = 'papanoel-clave', get = k => { try { return localStorage.getItem(k) } catch { return null } }, put = (k, v) => { try { localStorage.setItem(k, v) } catch { } };
  const fromUrl = /^#([\w-]{22})$/.exec(location.hash)?.[1], code = fromUrl || get(LS); if (!code) return null;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s) };
  const raw = bytes(code), key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const open = async u => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12)));
  const file = async n => { const r = await fetch(`privado/${n}.bin`, n === 'datos' ? { cache: 'no-cache' } : {}); if (!r.ok) throw Error(n); return open(new Uint8Array(await r.arrayBuffer())) };
  const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());

  const data = JSON.parse(new TextDecoder().decode(await file('datos')));
  put(LS, code); if (fromUrl) history.replaceState(null, '', location.pathname + location.search);
  on.datos(data);
  // «viaje» en datos.bin cambia la hora desde el repositorio; solo cuenta si es más reciente que el último cambio hecho en el panel
  const LAST = 'papanoel-ultimo', fromRepo = d => { if (d.viaje && d.t > +(get(LAST) || 0)) { put(LAST, d.t); on.hora(d.viaje) } };
  fromRepo(data); setInterval(async () => { try { fromRepo(JSON.parse(new TextDecoder().decode(await file('datos')))) } catch { } }, 60e3);
  (async () => { for (const id of Object.keys(data.clips)) try { on.voz(id, URL.createObjectURL(new Blob([await file(id)], { type: 'audio/mpeg' }))) } catch { } })();

  const seed = new Uint8Array([...raw, ...new TextEncoder().encode('canal')]), topic = 'pn' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', seed))].slice(0, 20).map(b => b.toString(16).padStart(2, '0')).join('');
  const url = 'https://ntfy.sh/' + topic;
  let online = false;
  const state = v => { online = v; on.estado(v) };
  const receive = async e => {
    try {
      const m = JSON.parse(e.data); if (m.event !== 'message') return;
      const d = JSON.parse(new TextDecoder().decode(await pipe(await open(bytes(m.message)), new DecompressionStream('deflate-raw'))));
      if (d.k === 'viaje') { if (d.t >= +(get(LAST) || 0)) { put(LAST, d.t); on.viaje(d.d) } } else if (d.k === 'mensaje') on.mensaje(d.d);
    } catch { }
  };
  let es, queue = Promise.resolve(); const connect = () => { es?.close(); es = new EventSource(url + '/sse?since=all'); es.onopen = () => state(true); es.onerror = () => { state(false); if (es.readyState === 2) setTimeout(connect, 8000) }; es.onmessage = e => { queue = queue.then(() => receive(e)) } };
  connect(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !online) connect() }); addEventListener('online', connect);
  // Si no hay conexión, el cambio se queda en este móvil y el panel lo dice
  const send = async (k, d) => {
    const t = Date.now(); if (k === 'viaje') put(LAST, t);
    try {
      const u = await pipe(new TextEncoder().encode(JSON.stringify({ k, t, d })), new CompressionStream('deflate-raw')), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, u)), a = new Uint8Array(12 + c.length); a.set(iv); a.set(c, 12);
      const body = b64(a); if (body.length > 4000) throw Error('Demasiado largo'); const r = await fetch(url, { method: 'POST', body, signal: AbortSignal.timeout(8000) }); state(r.ok);
    } catch { state(false) }
  };
  return { viaje: d => send('viaje', d), mensaje: d => send('mensaje', d) };
};
