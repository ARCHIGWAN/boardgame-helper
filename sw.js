// 서비스 워커: 인터넷이 되면 새 파일을 받고, 안 되면 폰에 저장해 둔 파일을 보여 준다.
// 게임을 추가하거나 내용을 고칠 때 이 파일은 고치지 않아도 된다.
const CACHE = 'boardgame-helper';
const BASIC = [
  './', 'games.json', 'manifest.json', 'app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
const FONTS = ['fonts/Bookk_Gothic_Bold.ttf', 'fonts/Bookk_Gothic_Light.ttf', 'fonts/ONE_Mobile_Title.otf'];
const WAIT = 3000; // 인터넷이 느리면 이 시간(밀리초)까지만 기다리고 저장해 둔 것을 먼저 보여 준다.

const full = path => new URL(path, self.registration.scope).href;

// no-cache: 브라우저가 기억해 둔 옛 파일 대신, 바뀌었는지 서버에 꼭 물어본다.
async function download(request) {
  const response = await fetch(request, { cache: 'no-cache' });
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

async function save(path) {
  const response = await download(full(path));
  if (!response.ok) throw new Error(`${path} 파일을 받지 못함 (${response.status})`);
}

// 목록에 있는 게임을 모두 저장해서, 한 번도 안 열어 본 게임도 인터넷 없이 열리게 한다.
async function saveGames(response) {
  const games = await response.json();
  await Promise.all(games.flatMap(({ folder, ready }) =>
    [`games/${folder}/icon.svg`, ...(ready ? [`games/${folder}/`] : [])]).map(save));
}

self.addEventListener('install', event => event.waitUntil((async () => {
  await Promise.all([...BASIC, ...FONTS].map(save));
  await saveGames(await (await caches.open(CACHE)).match(full('games.json')));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  const saved = caches.open(CACHE).then(cache => cache.match(request, { ignoreSearch: true }));

  // 글꼴은 크고 바뀌지 않으니 저장해 둔 것을 바로 쓴다.
  if (FONTS.some(path => request.url === full(path))) {
    event.respondWith(saved.then(hit => hit || download(request)));
    return;
  }

  const fresh = download(request);
  event.waitUntil(fresh.then(response =>
    response.ok && request.url === full('games.json') ? saveGames(response.clone()) : undefined).catch(() => {}));
  event.respondWith((async () => {
    const hit = await saved;
    if (!hit) return fresh;
    const slow = new Promise(done => setTimeout(done, WAIT, hit));
    return Promise.race([fresh.then(response => response.status >= 400 ? hit : response, () => hit), slow]);
  })());
});
