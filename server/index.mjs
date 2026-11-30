import nodemailer from 'nodemailer'
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import { createNetworkHandler } from './networkInterest.mjs'
import {insightState,filterInsightHtml,filterInsightSitemap} from '../shared/insightsLifecycle.mjs'
const insightArticles=JSON.parse(readFileSync(new URL('../src/generated/insights.json',import.meta.url))).articles

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, PORT } = process.env
if (![SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM].every(Boolean)) throw new Error('Server SMTP configuration is incomplete')
const port = Number(SMTP_PORT)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid SMTP_PORT')
const transport = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS }, disableFileAccess: true, disableUrlAccess: true })
const networkInterest = createNetworkHandler({ sendMail: options => transport.sendMail(options), from: SMTP_FROM })
// Bind the responding process to its installed mail dependency and locked release.
const lockBytes=readFileSync(new URL('../package-lock.json',import.meta.url),'utf8').replace(/\r\n/g,'\n')
const mailVersion=createRequire(import.meta.url)('nodemailer/package.json').version
if(mailVersion!==JSON.parse(lockBytes).packages['node_modules/nodemailer'].version)throw new Error('Installed mail dependency does not match the lockfile')
const dependencyRelease=createHash('sha256').update(lockBytes).digest('hex')
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp', '.woff2': 'font/woff2' }

const server = http.createServer(async (req, res) => {
  res.setHeader('X-SeedTrade-Dependency-Release',dependencyRelease)
  if (req.url?.split('?')[0] === '/api/network-interest') return networkInterest(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
  let pathname, rawPathname
  try { rawPathname = new URL(req.url, 'http://localhost').pathname; pathname = decodeURIComponent(rawPathname) } catch { res.writeHead(400); return res.end() }
  if (pathname.includes('\0') || pathname.split('/').includes('..') || pathname.startsWith('/api/')) { res.writeHead(404); return res.end() }
  const insightPath=pathname.replace(/\/index\.html$/,'').replace(/\/$/,'')
  if(insightPath==='/insights/_retired'){res.writeHead(404,{'X-Robots-Tag':'noindex'});return res.end()}
  const insight=insightArticles.find(a=>insightPath==='/insights/'+a.slug)
  const retired=insight&&!insightState(insight,undefined,undefined,insightArticles).active
  // Only these exact private application pages may open in an approved activation.
  const b2bPage = /^\/b2b\/(?:register|verify-email|account|reset-password|admin)\/?$/.test(pathname) && rawPathname === pathname
  if (/^\/b2b(?:\/|$)/i.test(pathname) && !b2bPage) {
    res.writeHead(404, {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'});
    return res.end()
  }
  const target = path.resolve(dist, `.${pathname}`)
  if (target !== dist && !target.startsWith(dist + path.sep)) { res.writeHead(404); return res.end() }
  try {
    const file = retired ? path.join(dist,'insights/_retired/index.html') : (await stat(target)).isDirectory() ? path.join(target, 'index.html') : target
    let data = await readFile(file)
    const insightsPage=pathname==='/'||/^\/insights(?:\/|$)/.test(pathname)
    if(insightsPage)data=Buffer.from(filterInsightHtml(data.toString('utf8'),insightArticles))
    if(pathname==='/sitemap.xml')data=Buffer.from(filterInsightSitemap(data.toString('utf8'),insightArticles))
    const extension = path.extname(file).toLowerCase()
    res.writeHead(retired?410:200, { 'Content-Type': mime[extension] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': b2bPage ? 'no-store' : extension === '.html'||pathname==='/sitemap.xml' ? 'no-cache, must-revalidate' : 'public, max-age=31536000, immutable', ...(retired?{'X-Robots-Tag':'noindex, nofollow'}:{}), ...(b2bPage ? {'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'} : {}) })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch { res.writeHead(404); res.end() }
})
const listenPort = PORT == null || PORT === '' ? 3000 : Number(PORT)
if (!Number.isInteger(listenPort) || listenPort < 1 || listenPort > 65535) throw new Error('Valid PORT is required')
server.listen(listenPort)
