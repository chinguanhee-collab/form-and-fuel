const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { byteRange } = require("./cached-range.cjs");
const root = path.resolve(__dirname, "..", process.argv[2] || "dist");
if (!fs.existsSync(path.join(root, "index.html")))
  throw Error("Export the web app first");
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(path.join(dir, entry.name))
        : [path.join(dir, entry.name)],
    );
}
const entries = files(root)
  .filter(
    (file) =>
      path.basename(file) !== "sw.js" &&
      path.basename(file) !== "apk.html" &&
      /\.(?:html|js|css|ttf|png|jpe?g|ico|svg|mp4|webmanifest)$/.test(file),
  )
  .map((file) => ({
    file,
    url: "/" + path.relative(root, file).split(path.sep).join("/"),
  }));
const version = crypto.createHash("sha256");
// A fresh release URL bypasses browser HTTP caches that may contain a previous
// hosting fallback (HTML) stored under a script URL. Keep Metro's file paths.
const appVersion = crypto.createHash("sha256");
for (const entry of entries.filter((item) => item.url.endsWith(".js")))
  appVersion.update(entry.url).update(fs.readFileSync(entry.file));
const revision = appVersion.digest("hex").slice(0, 16);
const indexFile = path.join(root, "index.html");
fs.writeFileSync(indexFile, fs.readFileSync(indexFile, "utf8").replace(
  /(<script\s+[^>]*src=")([^"?]+\.js)(?:\?[^"\s]*)?("[^>]*>)/g,
  (_, before, url, after) => before + url + "?v=" + revision + after,
));
for (const entry of entries)
  version.update(entry.url).update(fs.readFileSync(entry.file));
const cache = "form-fuel-shell-" + version.digest("hex").slice(0, 16);
const urls = entries.map((entry) => entry.url);
const isLazyExerciseImage = (url) =>
  url.includes("/assets/exercises/") &&
  /\.jpe?g$/i.test(url) &&
  !url.includes("pushup-poster");
const precacheUrls = urls.filter((url) => !isLazyExerciseImage(url));
const script = `const CACHE=${JSON.stringify(cache)};
const ASSETS=${JSON.stringify(precacheUrls)};
const ALLOWED=new Set(${JSON.stringify(urls)});
const ROUTES=new Set(['/','/training','/muscle','/nutrition','/progress']);
const byteRange=${byteRange.toString()};
async function validAsset(response,url){
 if(!response||!response.ok)return false;
 if(url.endsWith('.js')){
  if(!/javascript|ecmascript/i.test(response.headers.get('Content-Type')||''))return false;
  if((await response.clone().text()).trimStart().startsWith('<'))return false;
 }
 return true;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 try{
  const cache=await caches.open(CACHE);
  await Promise.all(ASSETS.map(async url=>{
   const response=await fetch(url,{cache:'reload'});
   if(!await validAsset(response,url))throw Error('Invalid app asset: '+url);
   await cache.put(url,response);
  }));
 }catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith('form-fuel-shell-')&&key!==CACHE)await caches.delete(key)}await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 // Never intercept auth handlers, health requests, Firestore, or arbitrary user data.
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/__/')||url.pathname==='/apk.html'||url.pathname==='/update.html'||url.pathname==='/repair.html')return;
 if(request.headers.has('range')){
  if(!ALLOWED.has(url.pathname)||!url.pathname.endsWith('.mp4'))return;
  event.respondWith((async()=>{
   const cached=await (await caches.open(CACHE)).match(url.pathname);
   if(!cached||cached.status!==200)return fetch(request);
   const bytes=await cached.arrayBuffer(),range=byteRange(request.headers.get('range'),bytes.byteLength);
   if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength,'Accept-Ranges':'bytes'}});
   const headers=new Headers(cached.headers);
   headers.delete('Content-Encoding');headers.delete('Transfer-Encoding');
   headers.set('Content-Type','video/mp4');headers.set('Accept-Ranges','bytes');
   headers.set('Content-Length',String(range.end-range.start+1));
   headers.set('Content-Range','bytes '+range.start+'-'+range.end+'/'+bytes.byteLength);
   return new Response(bytes.slice(range.start,range.end+1),{status:206,headers});
  })());return;
 }
 if(request.mode==='navigate'&&ROUTES.has((url.pathname.endsWith('/') ? url.pathname.slice(0,-1) : url.pathname)||'/')){
  event.respondWith(fetch(request).catch(()=>caches.open(CACHE).then(cache=>cache.match('/index.html'))));return;
 }
 if(!ALLOWED.has(url.pathname))return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const cached=await cache.match(url.pathname);
  if(cached&&await validAsset(cached,url.pathname))return cached;
  if(cached)await cache.delete(url.pathname);
  const response=await fetch(request,{cache:'reload'});
  if(!await validAsset(response,url.pathname))return new Response('App asset unavailable',{status:503});
  await cache.put(url.pathname,response.clone());return response;
 }));
});
`;
fs.writeFileSync(path.join(root, "sw.js"), script);
fs.writeFileSync(
  path.join(root, "pwa-build.json"),
  JSON.stringify({
    version: require("../package.json").version,
    cache,
    assetCount: urls.length,
  }),
);
console.log(
  `Prepared ${precacheUrls.length} precached + ${urls.length - precacheUrls.length} on-demand app assets (${cache})`,
);
