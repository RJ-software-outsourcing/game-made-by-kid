/* global self, caches, importScripts, RALLY_OFFLINE */
importScripts('./offline-assets.js')
const root = new URL('./', self.location.href)
const prefix = 'robot-rally:' + root.pathname + ':'
const cacheName = prefix + RALLY_OFFLINE.version
const releaseKey = new URL('offline-release-index', root).href
const files = new Map(
  Object.keys(RALLY_OFFLINE.assets).map((path) => {
    const url = new URL(path, root)
    return [url.pathname, url.href]
  })
)

async function previousRelease() {
  for (const key of (await caches.keys()).reverse()) {
    if (!key.startsWith(prefix) || key === cacheName) continue
    const cache = await caches.open(key)
    const index = await cache.match(releaseKey)
    if (index) return { cache, assets: await index.json() }
  }
}

async function installRelease() {
  const previous = await previousRelease()
  const cache = await caches.open(cacheName)
  const queue = Object.entries(RALLY_OFFLINE.assets)[Symbol.iterator]()
  async function copyFiles() {
    for (const [path, digest] of queue) {
      const url = new URL(path, root).href
      let response
      if (previous?.assets[path] === digest) response = await previous.cache.match(url)
      if (!response) {
        response = await fetch(new Request(url, { cache: 'no-cache' }))
        if (!response.ok) throw new Error('Missing game file: ' + path)
        // Reject a mixture of old and new files during a rolling deployment.
        const bytes = await response.clone().arrayBuffer()
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        if (btoa(String.fromCharCode(...hash)) !== digest) throw new Error('Game file changed: ' + path)
      }
      await cache.put(url, response)
    }
  }
  try {
    const results = await Promise.allSettled(Array.from({ length: 4 }, copyFiles))
    const failure = results.find((result) => result.status === 'rejected')
    if (failure) throw failure.reason
    await cache.put(releaseKey, new Response(JSON.stringify(RALLY_OFFLINE.assets)))
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

// Keep an open fight on the release it started with. A freshly navigated tab
// gets the verified new release even if another tab is still in the ring.
const pinsName = 'robot-rally-clients:' + root.pathname
const activeKey = new URL('offline-active-release',root).href
const clientKey = id => new URL('offline-clients/' + encodeURIComponent(id),root).href
const releases = new Map()
const pins = () => caches.open(pinsName)

async function pin(id, name) {
  if (!id) return
  releases.set(id,name)
  await (await pins()).put(clientKey(id),new Response(name))
}
async function releaseFor(id) {
  if (!id) return cacheName
  if (releases.has(id)) return releases.get(id)
  const saved = await (await pins()).match(clientKey(id))
  const name = saved ? await saved.text() : cacheName
  releases.set(id,name)
  return name
}
async function adoptRelease() {
  const store = await pins(), known = await caches.keys()
  const wasActive = await store.match(activeKey)
  // Workers shipped before per-tab tracking kept the active cache first;
  // any later complete cache may have been waiting behind an open window.
  const older = known.slice(0,known.indexOf(cacheName)).filter(name=>name.startsWith(prefix))
  const previous = wasActive ? await wasActive.text() : older[0] || cacheName
  const clients = (await self.clients.matchAll({type:'window',includeUncontrolled:true}))
    .filter(client=>client.url.startsWith(root.href))
  const live = new Set(clients.map(client=>clientKey(client.id)))
  const keep = new Set([cacheName,previous])
  for (const client of clients) {
    if (!await store.match(clientKey(client.id))) await pin(client.id,previous)
    keep.add(await releaseFor(client.id))
  }
  await store.put(activeKey,new Response(cacheName))
  await self.clients.claim()
  for (const req of await store.keys())
    if (req.url !== activeKey && !live.has(req.url)) await store.delete(req)
  for (const name of older) if (!keep.has(name)) await caches.delete(name)
}

self.addEventListener('install', event => {
  event.waitUntil(installRelease().then(()=>self.skipWaiting()))
})
self.addEventListener('activate', event => event.waitUntil(adoptRelease()))
self.addEventListener('fetch', event => {
  const {request} = event, url = new URL(request.url)
  if (request.method !== 'GET' || !url.href.startsWith(root.href)) return
  const document = request.mode==='navigate' &&
    (url.pathname===root.pathname || url.pathname===root.pathname+'index.html')
  // A previous release can still request art that the new one no longer lists.
  const target = url.pathname===root.pathname ? new URL('index.html',root).href :
    files.get(url.pathname) || url.origin+url.pathname
  event.respondWith((async()=>{
    let name
    if (document) {
      name=cacheName
      await pin(event.resultingClientId || event.clientId,name)
    } else name=await releaseFor(event.clientId)
    const saved=await (await caches.open(name)).match(target)
    return saved || fetch(request)
  })())
})
