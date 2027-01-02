const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const { Carousel } = require('../lib/airich');

async function carruselCommand(sock, chatId, message) {
    const cardsData = [
        {
            title: '🎮 JUEGOS',
            body: 'Ruleta • Slots • Crash\nDisfruta los juegos de FELBOT.',
            footer: 'FELBOT 夜 • 01 / 03',
            image: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=900&h=1100&fit=crop',
            button: '🎮 VER JUEGOS',
            id: 'carrusel::juegos'
        },
        {
            title: '💰 FELCOINS',
            body: 'Saldo • Tienda • Inventario\nExplora la economía de FELBOT.',
            footer: 'FELBOT 夜 • 02 / 03',
            image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=900&h=1100&fit=crop',
            button: '💰 VER FELCOINS',
            id: 'carrusel::felcoins'
        },
        {
            title: '⚔️ VERSUS',
            body: '2v2 • 4v4 • 6v6 • 8v8\nDemuestra quién domina la arena.',
            footer: 'FELBOT 夜 • 03 / 03',
            image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=900&h=1100&fit=crop',
            button: '⚔️ VER VERSUS',
            id: 'carrusel::versus'
        }
    ];

    const cards = [];

    for (const card of cardsData) {
        const media = await prepareWAMessageMedia(
            { image: { url: card.image } },
            { upload: sock.waUploadToServer }
        );

        cards.push({
            header: {
                title: card.title,
                hasMediaAttachment: true,
                ...media
            },
            body: { text: card.body },
            footer: { text: card.footer },
            nativeFlowMessage: {
                buttons: [{
                    name: 'quick_reply',
                    buttonParamsJson: JSON.stringify({
                        display_text: card.button,
                        id: card.id
                    })
                }],
                messageParamsJson: ''
            }
        });
    }

    const carousel = new Carousel(sock)
        .setBody('୨ৎ 𝙁𝙀𝙇𝘽𝙊𝙏 夜\nDesliza y descubre lo que puedes hacer.')
        .setFooter('FELBOT 夜 • Carrusel de prueba')
        .addCard(cards);

    await carousel.send(chatId, { quoted: message });
}

module.exports = carruselCommand;
