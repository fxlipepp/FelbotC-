const { execFile } = require('child_process')
const fs = require('fs')
const path = require('path')

const COOKIES_PATH = process.env.YOUTUBE_COOKIES_PATH || '/home/container/cookies.txt'
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36'

function cookiesAvailable() {
   try {
      if (!fs.existsSync(COOKIES_PATH) || fs.statSync(COOKIES_PATH).size < 100) return false
      const firstLines = fs.readFileSync(COOKIES_PATH, 'utf8').split(/\r?\n/).filter(Boolean).slice(0, 5)
      return firstLines.some(line => line.includes('# HTTP Cookie File') || line.includes('# Netscape HTTP Cookie File'))
   } catch {
      return false
   }
}

function getYtDlpPath() {
   if (process.env.YT_DLP_PATH && fs.existsSync(process.env.YT_DLP_PATH)) {
      return process.env.YT_DLP_PATH
   }

   const candidates = []
   try {
      const resolved = require.resolve('youtube-dl-exec')
      const dir = path.dirname(resolved)
      candidates.push(
         path.join(dir, 'bin', 'yt-dlp'),
         path.join(dir, '..', 'bin', 'yt-dlp'),
         path.join(dir, '..', '..', 'bin', 'yt-dlp')
      )
   } catch {}

   candidates.push(
      path.join(process.cwd(), 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp'),
      path.join(process.cwd(), 'node_modules', 'youtube-dl-exec', 'bin', 'yt-dlp.exe')
   )

   for (const candidate of candidates) {
      try {
         if (fs.existsSync(candidate)) return candidate
      } catch {}
   }

   throw new Error('No se encontró yt-dlp. Revisa la instalación de youtube-dl-exec.')
}

function ytDlpBaseArgs() {
   const args = [
      '--no-warnings',
      '--no-playlist',
      '--ignore-config',
      '--no-check-certificates',
      '--user-agent', USER_AGENT,
      '--js-runtimes', 'node',
      '--remote-components', 'ejs:github'
   ]

   if (cookiesAvailable()) args.push('--cookies', COOKIES_PATH)
   return args
}

function runYtDlp(args, timeout = 300000) {
   return new Promise((resolve, reject) => {
      execFile(getYtDlpPath(), args, {
         maxBuffer: 30 * 1024 * 1024,
         timeout
      }, (error, stdout, stderr) => {
         if (error) {
            const details = String(stderr || stdout || error.message).trim()
            return reject(new Error(details.slice(-5000)))
         }
         resolve(String(stdout || '').trim())
      })
   })
}

module.exports = {
   COOKIES_PATH,
   cookiesAvailable,
   getYtDlpPath,
   ytDlpBaseArgs,
   runYtDlp
}
