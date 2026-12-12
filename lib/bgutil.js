const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')
const http = require('http')

const SERVER_DIR = process.env.BGUTIL_SERVER_DIR || '/home/container/bgutil-provider/server'
const SERVER_ENTRY = path.join(SERVER_DIR, 'build', 'main.js')
const HOST = process.env.BGUTIL_HOST || '127.0.0.1'
const PORT = Number(process.env.BGUTIL_PORT || 4416)
const HEALTH_MARKER = 'This server is not meant to be accessed directly'

let startupPromise = null

function isBgutilReady() {
   return new Promise(resolve => {
      const request = http.get({
         hostname: HOST,
         port: PORT,
         path: '/',
         timeout: 1200
      }, response => {
         let body = ''
         response.setEncoding('utf8')
         response.on('data', chunk => { body += chunk })
         response.on('end', () => {
            resolve(response.statusCode === 200 && body.includes(HEALTH_MARKER))
         })
      })

      request.on('timeout', () => {
         request.destroy()
         resolve(false)
      })
      request.on('error', () => resolve(false))
   })
}

async function waitForBgutil(timeoutMs = 12000) {
   const deadline = Date.now() + timeoutMs
   while (Date.now() < deadline) {
      if (await isBgutilReady()) return true
      await new Promise(resolve => setTimeout(resolve, 300))
   }
   return isBgutilReady()
}

async function ensureBgutil() {
   if (startupPromise) return startupPromise

   startupPromise = (async () => {
      if (await isBgutilReady()) {
         console.log('[BGUTIL] Proveedor HTTP activo en ' + HOST + ':' + PORT)
         return true
      }

      if (!fs.existsSync(SERVER_ENTRY)) {
         console.warn('[BGUTIL] No se encontró ' + SERVER_ENTRY + '. Felbot continuará sin el proveedor; ejecuta scripts/install-bgutil.sh.')
         return false
      }

      let child
      let spawnError = null
      try {
         child = spawn(process.execPath, [SERVER_ENTRY], {
            cwd: SERVER_DIR,
            env: { ...process.env, PORT: String(PORT) },
            detached: true,
            stdio: 'ignore'
         })
         child.once('error', error => { spawnError = error })
         child.unref()
      } catch (error) {
         spawnError = error
      }

      if (!child || spawnError) {
         console.warn('[BGUTIL] No se pudo iniciar el proveedor:', spawnError?.message || 'error al crear el proceso')
         return false
      }

      if (await waitForBgutil()) {
         console.log('[BGUTIL] Proveedor HTTP iniciado automáticamente en ' + HOST + ':' + PORT)
         return true
      }

      try { child.kill('SIGTERM') } catch {}
      console.warn('[BGUTIL] El servidor no respondió en ' + HOST + ':' + PORT + '. Felbot continuará sin detenerse.')
      return false
   })().finally(() => {
      startupPromise = null
   })

   return startupPromise
}

module.exports = { ensureBgutil, isBgutilReady }
