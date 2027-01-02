const fs = require('fs')
const STORE_FILE = './baileys_store.json'

// Config: keep last 20 messages per chat (configurable) - More aggressive for lower RAM
let MAX_MESSAGES = 20

// Try to read config from settings
try {
    const settings = require('../settings.js')
    if (settings.maxStoreMessages && typeof settings.maxStoreMessages === 'number') {
        MAX_MESSAGES = settings.maxStoreMessages
    }
} catch (e) {
    // Use default if settings not available
}

const store = {
    messages: {},
    contacts: {},
    participantNames: {},
    chats: {},

    readFromFile(filePath = STORE_FILE) {
        try {
            if (fs.existsSync(filePath)) {
                const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
                this.contacts = data.contacts || {}
                this.participantNames = data.participantNames || {}
                this.chats = data.chats || {}
                this.messages = data.messages || {}
                
                // Clean up any existing data to match new format
                this.cleanupData()
            }
        } catch (e) {
            console.warn('Failed to read store file:', e.message)
        }
    },

    writeToFile(filePath = STORE_FILE) {
        try {
            const data = JSON.stringify({
                contacts: this.contacts,
                participantNames: this.participantNames,
                chats: this.chats,
                messages: this.messages
            })
            fs.writeFileSync(filePath, data)
        } catch (e) {
            console.warn('Failed to write store file:', e.message)
        }
    },

    cleanupData() {
        // Convert old format messages to new format if needed
        if (this.messages) {
            Object.keys(this.messages).forEach(jid => {
                if (typeof this.messages[jid] === 'object' && !Array.isArray(this.messages[jid])) {
                    // Old format - convert to new format
                    const messages = Object.values(this.messages[jid])
                    this.messages[jid] = messages.slice(-MAX_MESSAGES)
                }
            })
        }
    },

    bind(ev) {
        ev.on('messages.upsert', ({ messages, type: updateType }) => {
            messages.forEach(msg => {
                if (!msg.key?.remoteJid) return
                const jid = msg.key.remoteJid

                // Guardar el pushName público que WhatsApp adjunta a mensajes del grupo.
                // Se mantiene separado de contacts: no se consulta ni importa la agenda.
                const participantId = msg.key.participant || msg.key.participantAlt
                const publicName = String(msg.pushName || '').replace(/[@{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 25)
                if (participantId && publicName && !/^\+?[\d\s().-]+$/.test(publicName)) {
                    this.participantNames[participantId] = publicName
                    const alternateId = msg.key.participantAlt
                    if (alternateId) this.participantNames[alternateId] = publicName
                }

                this.messages[jid] = this.messages[jid] || []

                // Guardamos el mensaje completo antes de que otros listeners lo normalicen.
                this.messages[jid].push(msg)

                // trim old ones
                if (this.messages[jid].length > MAX_MESSAGES) {
                    this.messages[jid] = this.messages[jid].slice(-MAX_MESSAGES)
                }

                // Diagnóstico temporal y seguro: solo metadatos, nunca contenido ni URLs.
                let messageContent = msg.message || {}
                for (let i = 0; i < 5; i++) {
                    const wrapper =
                        messageContent.ephemeralMessage?.message ||
                        messageContent.documentWithCaptionMessage?.message ||
                        messageContent.viewOnceMessage?.message ||
                        messageContent.viewOnceMessageV2?.message ||
                        messageContent.viewOnceMessageV2Extension?.message
                    if (!wrapper) break
                    messageContent = wrapper
                }
                const mediaType = ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage']
                    .find(key => messageContent[key]) || null

                if (mediaType) {
                    console.log('[STORE][MEDIA] Mensaje multimedia guardado:', {
                        jid,
                        id: msg.key.id || null,
                        mediaType,
                        updateType: updateType || 'unknown',
                        storedInChat: this.messages[jid].length,
                        maxPerChat: MAX_MESSAGES
                    })
                }
            })
        })

        ev.on('contacts.update', (contacts) => {
            contacts.forEach(contact => {
                if (contact.id) {
                    this.contacts[contact.id] = {
                        id: contact.id,
                        name: contact.notify || contact.name || ''
                    }
                }
            })
        })

        ev.on('chats.set', (chats) => {
            this.chats = {}
            chats.forEach(chat => {
                this.chats[chat.id] = { id: chat.id, subject: chat.subject || '' }
            })
        })
    },

    async loadMessage(jid, id) {
        return this.messages[jid]?.find(m => m.key.id === id) || null
    },

    // Get store statistics
    getStats() {
        let totalMessages = 0
        let totalContacts = Object.keys(this.contacts).length
        let totalChats = Object.keys(this.chats).length
        
        Object.values(this.messages).forEach(chatMessages => {
            if (Array.isArray(chatMessages)) {
                totalMessages += chatMessages.length
            }
        })
        
        return {
            messages: totalMessages,
            contacts: totalContacts,
            chats: totalChats,
            maxMessagesPerChat: MAX_MESSAGES
        }
    }
}

module.exports = store
