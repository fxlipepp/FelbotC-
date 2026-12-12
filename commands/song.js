const axios = require('axios')
const yts = require('yt-search')
const fs = require('fs')
const path = require('path')
const os = require('os')
const { pipeline } = require('stream')
const { promisify } = require('util')
const ffmpeg = require('fluent-ffmpeg')
const { generateWAMessageFromContent, prepareWAMessageMedia } = require('@whiskeysockets/baileys')

const streamPipe = promisify(pipeline)
const API_BASE = (process.env.API_BASE || 'https://api.orbitxspace.com').replace(/\/+$/, '')
const API_KEY = process.env.API_KEY || 'Russellxz'
const API_RESOLVE = API_BASE + '/youtube/resolve'
const RESOLVE_TIMEOUT = 300000
const DOWNLOAD_TIMEOUT = 300000
const DEFAULT_VIDEO_QUALITY = '360'
const DEFAULT_AUDIO_FORMAT = 'mp3'
const MAX_MB = 200
const VALID_QUALITIES = new Set(['144', '240', '360', '720'])
const pending = new Map()
const searchCache = new Map()
const searchInFlight = new Map()
const SEARCH_CACHE_TTL = 5 * 60 * 1000
const TMP_DIR = path.join(os.tmpdir(), 'felbot-play')

const { ytDlpBaseArgs, runYtDlp, cookiesAvailable } = require('../lib/yt-dlp')

function locateDownloadedFile(stdout, prefix) {
   const reported = String(stdout || '').split(/\\r?\\n/).map(line => line.trim()).filter(Boolean).pop()
   if (reported && fs.existsSync(reported)) return reported
   const found = fs.readdirSync(ensureTmp()).filter(name => name.startsWith(prefix)).map(name => path.join(ensureTmp(), name))
   if (!found.length) throw new Error('yt-dlp terminó, pero no encontré el archivo descargado')
   return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]
}


function ensureTmp() {
   fs.mkdirSync(TMP_DIR, { recursive: true })
   return TMP_DIR
}
function safeName(name = 'Felbot') {
   return String(name).slice(0, 90).replace(/[^\w.\- ]+/g, '_').replace(/\s+/g, ' ').trim() || 'Felbot'
}
function fileSizeMB(file) { return fs.statSync(file).size / (1024 * 1024) }
function extractQuality(text = '') {
   const match = String(text).toLowerCase().match(/\b(144|240|360|720)\s*p?\b/)
   return match ? match[1] : ''
}
function splitQueryAndQuality(raw = '') {
   const parts = String(raw).trim().split(/\s+/).filter(Boolean)
   const match = (parts[parts.length - 1] || '').toLowerCase().match(/^(144|240|360|720)p?$/)
   if (match) { parts.pop(); return { query: parts.join(' ').trim(), quality: match[1] } }
   return { query: parts.join(' ').trim(), quality: '' }
}
function isIphone(message) { return /^3A.{18}$/.test(String(message?.key?.id || '')) }
function isApiUrl(url) {
   try { return new URL(url).host === new URL(API_BASE).host } catch { return false }
}
function absoluteUrl(url) {
   if (!url || typeof url !== 'string') return ''
   return url.startsWith('/') ? API_BASE + url : url
}
function mediaCandidates(result) {
   const media = result?.media
   if (typeof media === 'string') return [absoluteUrl(media)].filter(Boolean)
   return [...new Set([
      absoluteUrl(media?.direct), absoluteUrl(media?.dl_download), absoluteUrl(media?.dl_inline),
      absoluteUrl(media?.url || media?.download), absoluteUrl(result?.url || result?.download)
   ].filter(Boolean))]
}
function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

async function runYtDlpWithRetry(args, timeout = DOWNLOAD_TIMEOUT) {
   try {
      return await runYtDlp(args, timeout)
   } catch (firstError) {
      const message = String(firstError?.message || firstError)
      // Authentication blocks are not transient: retrying them only wastes time.
      if (/sign in to confirm|not a bot|cookies/i.test(message)) throw firstError
      if (!/429|5\d\d|timed? out|timeout|econnreset|econnrefused|socket hang up|network/i.test(message)) throw firstError
      console.warn('[play] Fallo temporal de yt-dlp; reintentando una vez...')
      await wait(1800)
      try {
         return await runYtDlp(args, timeout)
      } catch (retryError) {
         retryError.message = 'Falló yt-dlp después de 2 intentos: ' + retryError.message
         throw retryError
      }
   }
}

async function callYoutubeResolveWithRetry(videoUrl, options = {}) {
   try {
      return await callYoutubeResolve(videoUrl, options)
   } catch (firstError) {
      const message = String(firstError?.message || firstError)
      if (!/HTTP_(?:524|429|5\d\d)|timed? out|timeout|econnreset|socket hang up|network/i.test(message)) throw firstError
      console.warn('[play] API OrbitX tuvo un fallo temporal (' + message.slice(0, 100) + '); reintentando una vez...')
      await wait(2500)
      return callYoutubeResolve(videoUrl, options)
   }
}

async function callYoutubeResolve(videoUrl, options = {}) {
   const isAudio = options.type === 'audio'
   const body = isAudio
      ? { url: videoUrl, type: 'audio', format: options.format || DEFAULT_AUDIO_FORMAT }
      : { url: videoUrl, type: 'video', quality: options.quality || DEFAULT_VIDEO_QUALITY }
   const response = await axios.post(API_RESOLVE, body, {
      timeout: RESOLVE_TIMEOUT,
      headers: { 'Content-Type': 'application/json', apikey: API_KEY, Accept: 'application/json, */*' },
      validateStatus: () => true
   })
   const data = response.data
   if (!data || typeof data !== 'object') throw new Error('La API no devolvió una respuesta JSON')
   const ok = data.status === true || data.status === 'true' || data.ok === true || data.success === true
   if (!ok) throw new Error(data.message || data.error || ('HTTP_' + response.status))
   const result = data.result || data.data || data
   const candidates = mediaCandidates(result)
   if (!candidates.length) throw new Error('La API no devolvió enlaces de descarga')
   return { title: result.title || 'YouTube', thumbnail: result.thumbnail || result.cover || '', candidates }
}
async function downloadToFile(url, file) {
   const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36',
      Accept: '*/*'
   }
   if (isApiUrl(url)) headers.apikey = API_KEY
   const response = await axios.get(url, {
      responseType: 'stream', timeout: DOWNLOAD_TIMEOUT, headers, maxRedirects: 5, validateStatus: () => true
   })
   if (response.status >= 400) throw new Error('HTTP_' + response.status)
   const contentType = String(response.headers?.['content-type'] || '')
   if (/text\/html|application\/json/i.test(contentType)) {
      response.data.destroy()
      throw new Error('El enlace devolvió ' + contentType.split(';')[0] + ', no un archivo')
   }
   const expected = Number(response.headers?.['content-length'] || 0)
   await streamPipe(response.data, fs.createWriteStream(file))
   const actual = fs.statSync(file).size
   if (!actual) throw new Error('El archivo descargado está vacío')
   if (expected && actual !== expected) throw new Error('Descarga incompleta: ' + actual + ' de ' + expected + ' bytes')
   return file
}
async function downloadCandidates(urls, file, validator) {
   const backup = file + '.alt'
   let lastError
   for (const url of urls) {
      try {
         await downloadToFile(url, file)
         if (!validator || validator(file)) return { formatOk: true }
         lastError = new Error('Formato de archivo no compatible')
         try { fs.unlinkSync(backup) } catch {}
         fs.renameSync(file, backup)
      } catch (error) {
         lastError = error
         try { fs.unlinkSync(file) } catch {}
      }
   }
   if (fs.existsSync(backup)) { fs.renameSync(backup, file); return { formatOk: false } }
   throw lastError || new Error('No hay enlaces de descarga disponibles')
}
function readHeader(file, size = 12) {
   const fd = fs.openSync(file, 'r')
   const buffer = Buffer.alloc(size)
   try { fs.readSync(fd, buffer, 0, size, 0) } finally { fs.closeSync(fd) }
   return buffer
}
function isMp4(file) {
   try { return readHeader(file).slice(4, 8).toString('latin1') === 'ftyp' } catch { return false }
}
function audioFormat(file) {
   try {
      const b = readHeader(file)
      if (b.slice(0, 3).toString('latin1') === 'ID3') return 'mp3'
      if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'mp3'
      if (b.slice(4, 8).toString('latin1') === 'ftyp') return 'm4a'
      if (b.slice(0, 4).toString('latin1') === 'OggS') return 'ogg'
      if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm'
      return ''
   } catch { return '' }
}
function cleanup(...files) {
   for (const file of files) { if (file) { try { if (fs.existsSync(file)) fs.unlinkSync(file) } catch {} } }
}
function getMessageText(message) {
   return String(message?.message?.conversation || message?.message?.extendedTextMessage?.text || '').trim()
}
function getQuotedId(message) {
   return message?.message?.extendedTextMessage?.contextInfo?.stanzaId ||
      message?.message?.buttonsResponseMessage?.contextInfo?.stanzaId ||
      message?.message?.listResponseMessage?.contextInfo?.stanzaId ||
      message?.message?.templateButtonReplyMessage?.contextInfo?.stanzaId ||
      message?.message?.interactiveResponseMessage?.contextInfo?.stanzaId || ''
}
function getSelectedId(message) {
   const msg = message?.message || {}
   const interactive = msg?.interactiveResponseMessage?.nativeFlowResponseMessage
   const direct = msg?.listResponseMessage?.singleSelectReply?.selectedRowId ||
      msg?.buttonsResponseMessage?.selectedButtonId ||
      msg?.templateButtonReplyMessage?.selectedId
   if (direct) return String(direct)

   if (interactive?.paramsJson) {
      try {
         const params = JSON.parse(interactive.paramsJson)
         const id = params?.id || params?.selectedId || params?.buttonId || params?.row_id
         if (id) return String(id)
      } catch {}
   }

   const candidates = [
      interactive?.body?.text,
      msg?.interactiveResponseMessage?.body?.text,
      msg?.messageContextInfo?.buttonReply?.id
   ]
   for (const value of candidates) {
      const match = String(value || '').match(/play_(?:audio|video)/i)
      if (match) return match[0].toLowerCase()
   }
   return ''
}
async function react(sock, message, emoji) {
   try { await sock.sendMessage(message.key.remoteJid, { react: { text: emoji, key: message.key } }) } catch {}
}
async function sendText(sock, chatId, text, quoted) {
   return sock.sendMessage(chatId, { text }, quoted ? { quoted } : {})
}
async function searchVideo(query) {
   const key = String(query).trim().toLowerCase().replace(/\s+/g, ' ')
   const cached = searchCache.get(key)
   if (cached && cached.expiresAt > Date.now()) return cached.video
   if (searchInFlight.has(key)) return searchInFlight.get(key)

   const request = (async () => {
      console.log('[play] Buscando metadatos con yt-search:', query)
      const search = await yts(query)
      const video = search.videos?.find(item =>
         item.videoId && item.seconds > 30 && item.seconds < 900 &&
         item.title && !item.title.toLowerCase().includes('playlist')
      ) || search.videos?.find(item => item.videoId)

      if (!video) throw new Error('No encontré resultados para esa búsqueda')
      const item = {
         url: video.url || ('https://www.youtube.com/watch?v=' + video.videoId),
         title: video.title || 'YouTube',
         thumbnail: video.thumbnail || video.image || '',
         duration: video.timestamp || video.duration?.timestamp || '—',
         views: Number(video.views || 0),
         author: video.author?.name || 'Desconocido',
         published: video.ago || video.uploadDate || ''
      }

      searchCache.set(key, { video: item, expiresAt: Date.now() + SEARCH_CACHE_TTL })
      if (searchCache.size > 100) searchCache.delete(searchCache.keys().next().value)
      return item
   })()

   searchInFlight.set(key, request)
   try { return await request } finally { searchInFlight.delete(key) }
}
async function getVideoFromUrl(url) {
   const parsed = new URL(url)
   const videoId = parsed.searchParams.get('v') ||
      parsed.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] ||
      parsed.hostname.replace(/^www\./, '') === 'youtu.be' && parsed.pathname.slice(1).split('/')[0]

   if (!videoId) throw new Error('No pude identificar el ID del video de YouTube')
   console.log('[play] Leyendo metadatos con yt-search:', videoId)
   const video = await yts({ videoId })
   if (!video?.title) throw new Error('No pude obtener los datos de ese video')

   return {
      url: video.url || ('https://www.youtube.com/watch?v=' + videoId),
      title: video.title || 'YouTube',
      thumbnail: video.thumbnail || video.image || '',
      duration: video.timestamp || video.duration?.timestamp || '—',
      views: Number(video.views || 0),
      author: video.author?.name || 'YouTube',
      published: video.ago || video.uploadDate || ''
   }
}
async function sendDownloadErrorReport(sock, chatId, error, job, type) {
   const report = buildDownloadErrorReport(error, job, type)
   const chunks = report.match(/[\s\S]{1,3000}/g) || [report]
   for (let index = 0; index < chunks.length; index++) {
      const text = chunks.length > 1
         ? (index === 0 ? chunks[index] + '\n\n(Parte 1/' + chunks.length + ')' : '🧾 *REPORTE DE ERROR — PARTE ' + (index + 1) + '/' + chunks.length + '*\n\n' + chunks[index])
         : chunks[index]
      try {
         await sock.sendMessage(chatId, { text })
      } catch (sendError) {
         console.error('[play] No se pudo enviar el reporte al chat:', sendError?.stack || sendError)
         try {
            await sock.sendMessage(chatId, { text: '❌ Falló la descarga (' + type + '). Error: ' + String(error?.message || error).slice(0, 1200) })
         } catch (fallbackError) {
            console.error('[play] También falló el mensaje de error simple:', fallbackError?.stack || fallbackError)
         }
         return false
      }
   }
   return true
}

function buildDownloadErrorReport(error, job, type) {
   const details = []
   const add = (label, value) => {
      const text = String(value || '').trim()
      if (text && !details.includes(label + ': ' + text)) details.push(label + ': ' + text)
   }

   add('Tipo', type)
   add('Título', job?.title)
   add('URL', job?.videoUrl)
   add('Error', error?.message || error)
   if (error?.stack && error.stack !== error.message) add('Stack', error.stack)

   const cause = error?.cause
   if (cause) add('Causa', cause.stack || cause.message || cause)

   const responseData = error?.response?.data
   if (responseData) {
      let serialized
      try { serialized = typeof responseData === 'string' ? responseData : JSON.stringify(responseData, null, 2) }
      catch { serialized = String(responseData) }
      add('Respuesta del servidor', serialized)
   }

   const report = '🧾 *REPORTE DE ERROR DE DESCARGA*\n\n' + details.join('\n\n')
   return report.length > 12000 ? report.slice(0, 12000) + '\n\n[Reporte recortado por longitud]' : report
}

async function downloadAudio(sock, job, asDocument = false, quoted) {
   const { chatId, videoUrl, title } = job
   const base = safeName(title)
   const stamp = Date.now() + '-' + Math.random().toString(36).slice(2, 8)
   const prefix = stamp + '_audio'
   let downloaded = ''
   try {
      const args = [
         ...ytDlpBaseArgs(), '--no-part', '--force-overwrites', '--extract-audio',
         '--audio-format', 'mp3', '--audio-quality', '128K', '--output',
         path.join(ensureTmp(), prefix + '.%(ext)s'), '--print', 'after_move:filepath', videoUrl
      ]

      try {
         const stdout = await runYtDlpWithRetry(args, DOWNLOAD_TIMEOUT)
         downloaded = locateDownloadedFile(stdout, prefix)
      } catch (ytError) {
         console.warn('[play] yt-dlp no pudo descargar el audio; probando API de respaldo:', ytError.message)
         try {
            const resolved = await callYoutubeResolveWithRetry(videoUrl, { type: 'audio', format: DEFAULT_AUDIO_FORMAT })
            downloaded = path.join(ensureTmp(), prefix + '.mp3')
            await downloadCandidates(resolved.candidates, downloaded, file => Boolean(audioFormat(file)))
         } catch (apiError) {
            throw new Error('yt-dlp: ' + ytError.message + ' | API de respaldo: ' + apiError.message)
         }
      }

      if (!downloaded || !fs.existsSync(downloaded)) throw new Error('No se generó el archivo de audio')
      if (fileSizeMB(downloaded) > MAX_MB) throw new Error('El audio supera el límite de ' + MAX_MB + ' MB')

      await sock.sendMessage(chatId, {
         [asDocument ? 'document' : 'audio']: { url: downloaded },
         mimetype: 'audio/mpeg', ptt: false, fileName: base + '.mp3'
      }, { quoted })
   } catch (error) {
      console.error('[play] Error final descargando audio:', error?.stack || error)
      await sendDownloadErrorReport(sock, chatId, error, job, 'AUDIO')
   } finally { cleanup(downloaded, downloaded && downloaded + '.alt') }
}
async function convertVideoForWhatsApp(input, output) {
   const ffmpegPath = require('ffmpeg-static')
   if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath)
   return new Promise((resolve, reject) => {
      ffmpeg(input)
         .videoCodec('libx264')
         .audioCodec('aac')
         .outputOptions([
            '-pix_fmt yuv420p',
            '-profile:v main',
            '-preset veryfast',
            '-crf 23',
            '-b:a 128k',
            '-movflags +faststart',
            '-vf scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-threads 2'
         ])
         .format('mp4')
         .on('end', resolve)
         .on('error', error => reject(new Error('No se pudo convertir el video a MP4 compatible: ' + error.message)))
         .save(output)
   })
}
async function downloadVideo(sock, job, asDocument = false, quoted) {
   const { chatId, videoUrl, title } = job
   const quality = VALID_QUALITIES.has(job.videoQuality) ? job.videoQuality : DEFAULT_VIDEO_QUALITY
   const base = safeName(title)
   const stamp = Date.now() + '-' + Math.random().toString(36).slice(2, 8)
   const prefix = stamp + '_video'
   let downloaded = ''
   let compatible = ''
   try {
      const format = 'bestvideo[height<=' + quality + '][ext=mp4]+bestaudio[ext=m4a]/best[height<=' + quality + '][ext=mp4]/best[height<=' + quality + ']/best'
      const args = [
         ...ytDlpBaseArgs(), '--no-part', '--force-overwrites', '--output',
         path.join(ensureTmp(), prefix + '.%(ext)s'), '--merge-output-format', 'mp4',
         '-f', format, '--print', 'after_move:filepath', videoUrl
      ]

      try {
         const stdout = await runYtDlpWithRetry(args, DOWNLOAD_TIMEOUT)
         downloaded = locateDownloadedFile(stdout, prefix)
      } catch (ytError) {
         console.warn('[play] yt-dlp no pudo descargar el video; probando API de respaldo:', ytError.message)
         try {
            const resolved = await callYoutubeResolveWithRetry(videoUrl, { type: 'video', quality })
            downloaded = path.join(ensureTmp(), prefix + '.mp4')
            await downloadCandidates(resolved.candidates, downloaded, isMp4)
         } catch (apiError) {
            throw new Error('yt-dlp: ' + ytError.message + ' | API de respaldo: ' + apiError.message)
         }
      }

      if (!downloaded || !fs.existsSync(downloaded)) throw new Error('No se generó el archivo de video')
      compatible = path.join(ensureTmp(), prefix + '_compatible.mp4')
      await convertVideoForWhatsApp(downloaded, compatible)
      if (fileSizeMB(compatible) > MAX_MB) throw new Error('El video convertido supera el límite de ' + MAX_MB + ' MB')
      await sock.sendMessage(chatId, {
         [asDocument ? 'document' : 'video']: { url: compatible },
         mimetype: 'video/mp4',
         fileName: base + '_' + quality + 'p.mp4'
      }, { quoted })
   } catch (error) {
      console.error('[play] Error final descargando video:', error?.stack || error)
      await sendDownloadErrorReport(sock, chatId, error, job, 'VIDEO')
   } finally { cleanup(downloaded, downloaded && downloaded + '.alt', compatible) }
}
async function processChoice(sock, job, choice, quoted) {
   if (!job || job.processing) return
   job.processing = true
   if (job.timer) clearTimeout(job.timer)
   try {
      if (choice === 'audio' || choice === 'audiodoc') {
         await react(sock, job.commandMessage || quoted, choice === 'audio' ? '🎵' : '📄')
         return await downloadAudio(sock, job, choice === 'audiodoc', quoted)
      }
      if (choice === 'video' || choice === 'videodoc') {
         await react(sock, job.commandMessage || quoted, choice === 'video' ? '🎬' : '📁')
         return await downloadVideo(sock, job, choice === 'videodoc', quoted)
      }
   } catch (error) {
      console.error('[play] Error fuera del manejador de descarga:', error?.stack || error)
      await sendDownloadErrorReport(sock, job.chatId, error, job, String(choice || 'DESCARGA').toUpperCase())
   } finally {
      if (job.previewMessage?.key?.id) pending.delete(job.previewMessage.key.id)
   }
}
async function handleIncoming(sock, event) {
   for (const message of event.messages || []) {
      if (!message?.message || message.key?.fromMe) continue
      const chatId = message.key?.remoteJid
      if (!chatId) continue
      if (message.message.reactionMessage) {
         const targetId = message.message.reactionMessage.key?.id
         const job = pending.get(targetId)
         if (!job || job.sock !== sock || job.chatId !== chatId) continue
         const map = { '👍': 'audio', '❤️': 'video', '📄': 'audiodoc', '📁': 'videodoc' }
         const choice = map[message.message.reactionMessage.text]
         if (choice) await processChoice(sock, job, choice, job.previewMessage)
         continue
      }
      const selectedId = getSelectedId(message)
      if (selectedId) {
         const quotedId = getQuotedId(message)
         let job = quotedId ? pending.get(quotedId) : null
         if (!job) job = [...pending.values()].filter(item => item.sock === sock && item.chatId === chatId)
            .sort((a, b) => b.createdAt - a.createdAt)[0]
         if (!job || job.sock !== sock || job.chatId !== chatId) continue
         const id = String(selectedId)
         if (id.endsWith('play_audio')) await processChoice(sock, job, 'audio', message)
         else if (id.endsWith('play_video')) await processChoice(sock, job, 'video', message)
         continue
      }
      const quotedId = getQuotedId(message)
      const job = pending.get(quotedId)
      if (!job || job.sock !== sock || job.chatId !== chatId) continue
      const text = getMessageText(message).toLowerCase()
      const first = text.split(/\s+/)[0] || ''
      const quality = extractQuality(text)
      if (['1', 'audio'].includes(first)) await processChoice(sock, job, 'audio', message)
      else if (['2', 'video'].includes(first)) await processChoice(sock, { ...job, videoQuality: quality || job.videoQuality }, 'video', message)
   }
}
async function songCommand(sock, chatId, message) {
   const text = getMessageText(message)
   const raw = text.replace(/^\s*\.\S+\s*/, '').trim()
   const parsed = splitQueryAndQuality(raw)
   if (!parsed.query) {
      return sendText(sock, chatId, '🎵 *FELBOT PLAY*\n\nUsa: *.play nombre de la canción [calidad]*\nEjemplo: *.play Canserbero Es épico 720*', message)
   }
   const searchStartedAt = Date.now()
   if (!sock._felbotPlayListener) {
      sock._felbotPlayListener = true
      sock.ev.on('messages.upsert', event => {
         handleIncoming(sock, event).catch(error => console.error('[play] Listener:', error))
      })
   }
   await react(sock, message, '⏳')
   try {
      const video = /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(parsed.query)
         ? await getVideoFromUrl(parsed.query)
         : await searchVideo(parsed.query)
      const quality = VALID_QUALITIES.has(parsed.quality) ? parsed.quality : DEFAULT_VIDEO_QUALITY
      const searchSeconds = ((Date.now() - searchStartedAt) / 1000).toFixed(1)
      const caption = [
         '𝕱𝖊𝖑𝖇𝖔𝖙 夜  •  *RESULTADO ENCONTRADO*',
         '',
         '> 🎵 *Título:* ' + video.title,
         '> 👤 *Canal:* ' + video.author,
         '> ⏱️ *Duración:* ' + video.duration,
         '> 👀 *Vistas:* ' + Number(video.views || 0).toLocaleString(),
         '> 🔗 *Enlace:* ' + video.url,
         '> ⚡ *Búsqueda:* ' + searchSeconds + ' segundos',
         '',
         '📥 *¿Qué deseas descargar?*',
         '🎵 Audio MP3  •  🎬 Video ' + quality + 'p'
      ].join('\n')
      // Preparar la miniatura como imagen en el encabezado, igual que el menú principal.
      let preparedImage = null
      if (video.thumbnail) {
         try {
            preparedImage = await prepareWAMessageMedia(
               { image: { url: video.thumbnail } },
               { upload: sock.waUploadToServer }
            )
         } catch (imageError) {
            console.warn('[play] No se pudo cargar la miniatura:', imageError.message)
         }
      }

      // Mismo formato nativo y botones que usa commands/menu.js
      const buttons = [
         {
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({
               display_text: '🎵 AUDIO MP3',
               id: 'play_audio'
            })
         },
         {
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({
               display_text: '🎬 VIDEO ' + quality + 'P',
               id: 'play_video'
            })
         }
      ]

      const menuMessage = generateWAMessageFromContent(
         chatId,
         {
            interactiveMessage: {
               header: {
                  title: '𝕱𝖊𝖑𝖇𝖔𝖙 夜',
                  subtitle: 'Descarga multimedia',
                  ...(preparedImage ? { hasMediaAttachment: true, ...preparedImage } : {})
               },
               body: {
                  text: caption
               },
               footer: {
                  text: '𝕱𝖊𝖑𝖇𝖔𝖙 夜 • Selecciona una opción'
               },
               nativeFlowMessage: {
                  buttons
               }
            }
         },
         {
            quoted: message
         }
      )

      await sock.relayMessage(
         menuMessage.key.remoteJid,
         menuMessage.message,
         {
            messageId: menuMessage.key.id,
            additionalNodes: [
               {
                  tag: 'biz',
                  attrs: {},
                  content: [
                     {
                        tag: 'interactive',
                        attrs: {
                           type: 'native_flow',
                           v: '1'
                        },
                        content: [
                           {
                              tag: 'native_flow',
                              attrs: {
                                 v: '9',
                                 name: 'mixed'
                              }
                           }
                        ]
                     }
                  ]
               }
            ]
         }
      )

      const preview = menuMessage
      const job = {
         sock, chatId, commandMessage: message, videoUrl: video.url, title: video.title, thumbnail: video.thumbnail,
         duration: video.duration, views: video.views, author: video.author,
         videoQuality: quality, previewMessage: preview, createdAt: Date.now()
      }
      pending.set(preview.key.id, job)
      job.timer = setTimeout(() => pending.delete(preview.key.id), 10 * 60 * 1000)
      await react(sock, message, '✅')
      return true
   } catch (error) {
      console.error('[play] Error:', error?.response?.data || error.message || error)
      await react(sock, message, '❌')
      return sendText(sock, chatId, '❌ No pude encontrar esa canción o preparar el menú.\n\n' + error.message, message)
   }
}
async function handleSongButton() { return false }

module.exports = songCommand
module.exports.songCommand = songCommand
module.exports.handleSongButton = handleSongButton
