const Session = require('../models/session')
const { initAuthCreds } = require('@whiskeysockets/baileys')

async function useMongoAuthState(id = 'main') {
    const key = 'baileys-' + id

    const getSession = async () => {
        const doc = await Session.findOne({ id: key })
        const data = doc?.data || {}
        if (!data.creds?.noiseKey || !data.creds?.signedIdentityKey) {
            data.creds = initAuthCreds()
            data.keys = data.keys || {}
            await Session.findOneAndUpdate({ id: key }, { data }, { upsert: true })
        }
        return { creds: data.creds, keys: data.keys || {} }
    }

    const setSession = async (data) => {
        await Session.findOneAndUpdate(
            { id: key },
            { data },
            { upsert: true }
        )
    }

    return {
        state: {
            creds: (await getSession()).creds,
            keys: {
                get: async () => (await getSession()).keys,
                set: async (update) => {
                    const s = await getSession()

                    await setSession({
                        ...s,
                        keys: {
                            ...s.keys,
                            ...update
                        }
                    })
                }
            }
        },

        saveCreds: async (creds) => {
            const s = await getSession()

            await setSession({
                ...s,
                creds
            })
        }
    }
}

module.exports = { useMongoAuthState }