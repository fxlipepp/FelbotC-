const express = require('express')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const router = express.Router()
const DATA_DIR = path.join(__dirname, 'data')
const DATA_FILE = path.join(DATA_DIR, 'control-center.json')
const UPLOAD_DIR = path.join(__dirname, 'public', 'flyers')
const SESSION_TTL = 8 * 60 * 60 * 1000
const sessions = new Map()
const loginAttempts = new Map()

const emptyData = () => ({
    visits: [],
    visitors: [],
    announcements: [],
    flyers: [],
    maintenance: { enabled: false, message: 'Estamos realizando mejoras. Volvemos pronto.' },
    alerts: [],
    settings: { alertThreshold: 30 }
})

let data = emptyData()
let saveQueue = Promise.resolve()

async function loadData() {
    await fs.promises.mkdir(DATA_DIR, { recursive: true })
    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true })
    try {
        const saved = JSON.parse(await fs.promises.readFile(DATA_FILE, 'utf8'))
        data = { ...emptyData(), ...saved }
    } catch (error) {
        if (error.code !== 'ENOENT') console.error('[CONTROL CENTER] No se pudo leer la base local:', error.message)
        await saveData()
    }
}

function saveData() {
    const snapshot = JSON.stringify(data, null, 2)
    saveQueue = saveQueue.then(async () => {
        await fs.promises.mkdir(DATA_DIR, { recursive: true })
        const temp = DATA_FILE + '.tmp'
        await fs.promises.writeFile(temp, snapshot, { mode: 0o600 })
        await fs.promises.rename(temp, DATA_FILE)
    }).catch(error => console.error('[CONTROL CENTER] Error guardando datos:', error.message))
    return saveQueue
}

const hash = value => crypto.createHash('sha256').update(String(value)).digest('hex')
const safeEqual = (a, b) => {
    const left = Buffer.from(String(a || ''))
    const right = Buffer.from(String(b || ''))
    return left.length === right.length && crypto.timingSafeEqual(left, right)
}

function readCookie(req, name) {
    const raw = req.headers.cookie || ''
    const entry = raw.split(';').map(v => v.trim()).find(v => v.startsWith(name + '='))
    return entry ? decodeURIComponent(entry.slice(name.length + 1)) : ''
}

function hasAdminSession(req) {
    const token = readCookie(req, 'felbot_admin')
    const expires = sessions.get(token)
    if (!token || !expires || expires < Date.now()) {
        if (token) sessions.delete(token)
        return false
    }
    return true
}

function requireAdmin(req, res, next) {
    if (!hasAdminSession(req)) return res.status(401).json({ error: 'Sesión no válida. Inicia sesión nuevamente.' })
    next()
}

function addAlert(type, message) {
    data.alerts.unshift({ id: crypto.randomUUID(), type, message, at: new Date().toISOString(), read: false })
    data.alerts = data.alerts.slice(0, 100)
    saveData()
}

function dayKey(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

router.use((req, res, next) => {
    if (req.method === 'GET' && req.path === '/') {
        const cookie = readCookie(req, 'felbot_visitor')
        const visitorId = cookie || crypto.randomBytes(24).toString('hex')
        if (!cookie) res.cookie('felbot_visitor', visitorId, { httpOnly: true, sameSite: 'Lax', secure: req.secure || req.headers['x-forwarded-proto'] === 'https', maxAge: 180 * 86400000, path: '/' })
        const visitorHash = hash(visitorId)
        const now = new Date()
        const ua = req.headers['user-agent'] || ''
        const device = /mobile|android|iphone/i.test(ua) ? 'Móvil' : /tablet|ipad/i.test(ua) ? 'Tablet' : 'Escritorio'
        let referrer = ''
        try { if (req.headers.referer) referrer = new URL(req.headers.referer).hostname.slice(0, 120) } catch {}
        data.visits.push({ at: now.toISOString(), day: dayKey(now), month: dayKey(now).slice(0, 7), path: '/', visitor: visitorHash, referrer, device })
        if (!data.visitors.includes(visitorHash)) data.visitors.push(visitorHash)
        data.visits = data.visits.slice(-50000)
        data.visitors = data.visitors.slice(-30000)
        const recent = data.visits.filter(v => Date.now() - Date.parse(v.at) < 60000).length
        if (recent === Number(data.settings.alertThreshold) + 1) addAlert('traffic', 'Pico de tráfico: más de ' + data.settings.alertThreshold + ' visitas en un minuto.')
        saveData()
    }
    next()
})

router.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')))

router.post('/api/admin/login', (req, res) => {
    const password = String(process.env.FELBOT_ADMIN_PASSWORD || '')
    const configuredUser = String(process.env.FELBOT_ADMIN_USER || 'fxlipe')
    if (!password) return res.status(503).json({ error: 'Falta configurar FELBOT_ADMIN_PASSWORD en las variables del servidor.' })
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const attempts = loginAttempts.get(ip) || { count: 0, until: 0 }
    if (attempts.until > Date.now()) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' })
    const usernameOk = safeEqual(req.body?.username, configuredUser)
    const passwordOk = safeEqual(req.body?.password, password)
    if (!usernameOk || !passwordOk) {
        attempts.count += 1
        if (attempts.count >= 6) { attempts.count = 0; attempts.until = Date.now() + 15 * 60 * 1000 }
        loginAttempts.set(ip, attempts)
        return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' })
    }
    loginAttempts.delete(ip)
    const token = crypto.randomBytes(32).toString('hex')
    sessions.set(token, Date.now() + SESSION_TTL)
    res.cookie('felbot_admin', token, { httpOnly: true, sameSite: 'Strict', secure: req.secure || req.headers['x-forwarded-proto'] === 'https', maxAge: SESSION_TTL, path: '/' })
    res.json({ ok: true, user: configuredUser })
})

router.post('/api/admin/logout', requireAdmin, (req, res) => {
    sessions.delete(readCookie(req, 'felbot_admin'))
    res.clearCookie('felbot_admin', { httpOnly: true, sameSite: 'Strict', path: '/' })
    res.json({ ok: true })
})

router.get('/api/admin/me', requireAdmin, (req, res) => res.json({ ok: true, user: process.env.FELBOT_ADMIN_USER || 'fxlipe' }))

router.get('/api/admin/stats', requireAdmin, (req, res) => {
    const now = Date.now()
    const today = dayKey()
    const month = today.slice(0, 7)
    const visits = data.visits
    const byDay = {}
    const pages = {}
    const devices = {}
    const sources = {}
    for (const visit of visits) {
        const day = visit.day || (visit.at || '').slice(0, 10)
        byDay[day] = (byDay[day] || 0) + 1
        pages[visit.path] = (pages[visit.path] || 0) + 1
        devices[visit.device] = (devices[visit.device] || 0) + 1
        let source = 'Directo'
        try { if (visit.referrer) source = new URL(visit.referrer).hostname } catch {}
        sources[source] = (sources[source] || 0) + 1
    }
    res.json({
        totals: { visits: visits.length, visitors: data.visitors.length, today: visits.filter(v => (v.day || (v.at || '').slice(0, 10)) === today).length, month: visits.filter(v => (v.month || v.day || (v.at || '').slice(0, 7)).startsWith(month)).length, lastHour: visits.filter(v => now - Date.parse(v.at) < 3600000).length, live: visits.filter(v => now - Date.parse(v.at) < 5 * 60000).length },
        byDay: Object.entries(byDay).sort((a,b) => a[0].localeCompare(b[0])).slice(-30),
        devices: Object.entries(devices).sort((a,b) => b[1]-a[1]),
        sources: Object.entries(sources).sort((a,b) => b[1]-a[1]).slice(0,10),
        recent: visits.slice(-30).reverse().map(v => ({ at: v.at, device: v.device, source: (() => { try { return v.referrer ? new URL(v.referrer).hostname : 'Directo' } catch { return 'Directo' } })() })),
        alerts: data.alerts.slice(0, 20),
        maintenance: data.maintenance
    })
})

router.get('/api/public/stats', (req, res) => {
    const today = dayKey()
    const month = today.slice(0, 7)
    const visits = data.visits
    const byDay = {}
    for (const visit of visits) {
        const day = visit.day || (visit.at || '').slice(0, 10)
        if (!day) continue
        byDay[day] = (byDay[day] || 0) + 1
    }
    const last7Days = Array.from({ length: 7 }, (_, index) => {
        const date = new Date(Date.now() - (6 - index) * 86400000)
        const key = dayKey(date)
        return { day: key, visits: byDay[key] || 0 }
    })
    res.set('Cache-Control', 'no-store')
    res.json({
        totals: {
            visits: visits.length,
            visitors: data.visitors.length,
            today: visits.filter(v => (v.day || (v.at || '').slice(0, 10)) === today).length,
            month: visits.filter(v => (v.month || v.day || (v.at || '').slice(0, 7)).startsWith(month)).length
        },
        last7Days
    })
})

router.get('/api/public/site', (req, res) => res.json({
    maintenance: data.maintenance.enabled ? data.maintenance : null,
    announcements: data.announcements.filter(item => item.active).slice(0, 5),
    flyers: data.flyers.filter(item => item.active)
}))

router.get('/api/admin/content', requireAdmin, (req, res) => res.json({
    announcements: data.announcements,
    flyers: data.flyers,
    maintenance: data.maintenance,
    settings: data.settings,
    alerts: data.alerts.slice(0, 50)
}))

router.post('/api/admin/announcements', requireAdmin, (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 90)
    const message = String(req.body?.message || '').trim().slice(0, 600)
    if (!title || !message) return res.status(400).json({ error: 'Escribe un título y un mensaje.' })
    const item = { id: crypto.randomUUID(), title, message, active: true, createdAt: new Date().toISOString() }
    data.announcements.unshift(item)
    data.announcements = data.announcements.slice(0, 40)
    saveData()
    res.json({ ok: true, item })
})

router.patch('/api/admin/announcements/:id', requireAdmin, (req, res) => {
    const item = data.announcements.find(v => v.id === req.params.id)
    if (!item) return res.status(404).json({ error: 'Anuncio no encontrado.' })
    if (typeof req.body?.active === 'boolean') item.active = req.body.active
    saveData()
    res.json({ ok: true, item })
})

router.delete('/api/admin/announcements/:id', requireAdmin, (req, res) => {
    data.announcements = data.announcements.filter(v => v.id !== req.params.id)
    saveData()
    res.json({ ok: true })
})

router.post('/api/admin/flyers', requireAdmin, async (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 90)
    const image = String(req.body?.image || '')
    if (!title || !image) return res.status(400).json({ error: 'Título e imagen requeridos.' })
    let imageUrl = ''
    if (/^https:\/\//i.test(image)) {
        imageUrl = image.slice(0, 1000)
    } else {
        const match = image.match(/^data:image\/(png|jpeg|webp|gif);base64,([a-z0-9+/=]+)$/i)
        if (!match) return res.status(400).json({ error: 'Usa una imagen PNG, JPG, WEBP o GIF.' })
        const buffer = Buffer.from(match[2], 'base64')
        if (buffer.length > 4 * 1024 * 1024) return res.status(413).json({ error: 'La imagen supera 4 MB.' })
        const ext = match[1].toLowerCase().replace('jpeg', 'jpg')
        const filename = crypto.randomUUID() + '.' + ext
        await fs.promises.writeFile(path.join(UPLOAD_DIR, filename), buffer, { flag: 'wx' })
        imageUrl = '/uploads/flyers/' + filename
    }
    const item = { id: crypto.randomUUID(), title, image: imageUrl, active: true, createdAt: new Date().toISOString() }
    data.flyers.unshift(item)
    data.flyers = data.flyers.slice(0, 60)
    saveData()
    res.json({ ok: true, item })
})

router.patch('/api/admin/flyers/:id', requireAdmin, (req, res) => {
    const item = data.flyers.find(v => v.id === req.params.id)
    if (!item) return res.status(404).json({ error: 'Flyer no encontrado.' })
    if (typeof req.body?.active === 'boolean') item.active = req.body.active
    saveData()
    res.json({ ok: true, item })
})

router.delete('/api/admin/flyers/:id', requireAdmin, async (req, res) => {
    const item = data.flyers.find(v => v.id === req.params.id)
    if (item?.image?.startsWith('/uploads/flyers/')) {
        const filename = path.basename(item.image)
        await fs.promises.unlink(path.join(UPLOAD_DIR, filename)).catch(() => {})
    }
    data.flyers = data.flyers.filter(v => v.id !== req.params.id)
    saveData()
    res.json({ ok: true })
})

router.put('/api/admin/maintenance', requireAdmin, (req, res) => {
    data.maintenance = { enabled: Boolean(req.body?.enabled), message: String(req.body?.message || '').trim().slice(0, 240) || 'Estamos realizando mejoras. Volvemos pronto.' }
    saveData()
    if (data.maintenance.enabled) addAlert('maintenance', 'El modo mantenimiento fue activado.')
    else addAlert('maintenance', 'El modo mantenimiento fue desactivado.')
    res.json({ ok: true, maintenance: data.maintenance })
})

router.put('/api/admin/settings', requireAdmin, (req, res) => {
    const threshold = Number(req.body?.alertThreshold)
    if (Number.isFinite(threshold)) data.settings.alertThreshold = Math.max(5, Math.min(10000, Math.round(threshold)))
    saveData()
    res.json({ ok: true, settings: data.settings })
})

router.patch('/api/admin/alerts/read', requireAdmin, (req, res) => {
    data.alerts.forEach(item => { item.read = true })
    saveData()
    res.json({ ok: true })
})

router.get('/', (req, res, next) => {
    if (!data.maintenance.enabled || hasAdminSession(req)) return next()
    res.status(503).send('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FELBOT 夜 — Mantenimiento</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 20%,#32174c,#08060d 60%);color:#f8edff;font-family:Arial,sans-serif;text-align:center"><main style="padding:32px;max-width:560px"><div style="font-size:70px">夜</div><p style="letter-spacing:.25em;color:#c59be8">FELBOT / SYSTEM UPDATE</p><h1 style="font-size:clamp(32px,7vw,58px)">Volvemos pronto.</h1><p style="color:#b9a9c5;line-height:1.8">' + String(data.maintenance.message).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) + '</p></main></body></html>')
})

loadData().catch(error => console.error('[CONTROL CENTER] Init:', error))
module.exports = { router, hasAdminSession }
