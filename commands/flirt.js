const flirts = [
  "Tienes una sonrisa que me desordena hasta las ideas 😮‍💨",
  "No eres Google, pero tienes todo lo que andaba buscando.",
  "Qué descaro el tuyo, aparecer y dañarme la concentración.",
  "No sé qué tienes, pero qué bien te queda existir.",
  "Eres como un lunes festivo: una alegría inesperada.",
  "Si fueras tarea, no te dejaría para última hora.",
  "Tienes más encanto que excusas para no hablarte.",
  "No eres WiFi, pero siento una conexión tremenda.",
  "Qué peligro tenerte cerca y pretender comportarme normal.",
  "Deberían multarte por andar repartiendo tanta belleza.",
  "No eres café, pero me tienes bien despierto.",
  "Con esa sonrisa cualquiera pierde el hilo de la conversación.",
  "No sé si eres suerte, pero qué buena coincidencia.",
  "Eres el motivo por el que uno revisa el celular sin necesidad.",
  "Tienes una cara de ser mi distracción favorita.",
  "No eres examen, pero me tienes pensando en ti toda la noche.",
  "Qué falta de respeto tener tanto encanto y no avisar.",
  "Si la belleza pagara impuestos, estarías en deuda con el país.",
  "Eres como una canción buena: dan ganas de repetirte.",
  "No eres un problema, pero qué ganas de meterse en uno contigo.",
  "Tienes más magia que mis excusas para escribirte.",
  "Me caes tan bien que hasta compartiría mis papitas.",
  "No eres GPS, pero siempre termino buscándote.",
  "Con esa mirada hasta se me olvida lo que iba a decir.",
  "Eres una actualización que sí vale la pena instalar.",
  "Qué injusticia que alguien pueda verse tan bien sin esfuerzo.",
  "No eres domingo, pero qué ganas de pasar el día contigo.",
  "Tienes el talento de ponerme nervioso con un simple hola.",
  "Si fueras un error, no pediría corregirlo.",
  "Eres como batería al cien: me mejoras el día.",
  "No sé qué hiciste, pero ya me caíste demasiado bien.",
  "Tienes más flow que una canción pegada en la cabeza.",
  "Qué bonito problema sería tenerte en mi vida.",
  "No eres notificación, pero espero tus mensajes.",
  "Con esa personalidad hasta el silencio se vuelve interesante.",
  "Eres la prueba de que sí existen las buenas sorpresas.",
  "Si fueras un plan, yo confirmaría asistencia.",
  "No eres chocolate, pero endulzas el día.",
  "Qué peligro tu sonrisa, debería venir con advertencia.",
  "Me haces olvidar hasta por qué abrí WhatsApp.",
  "No eres un sueño, pero qué bonito sería coincidir más.",
  "Tienes más brillo que mi futuro cuando me respondes.",
  "Eres como un meme bueno: nunca me canso de verte.",
  "No sé si eres arte, pero dan ganas de admirarte.",
  "Qué talento el tuyo para robarte toda mi atención.",
  "Si fueras destino, no cambiaría de ruta.",
  "Eres mi tipo de caos favorito.",
  "No eres recreo, pero contigo se me pasa rápido el tiempo.",
  "Tienes una vibra que ni el mejor día puede superar.",
  "Qué bonito sería que hablarte fuera parte de mi rutina.",
  "No eres suerte, pero contigo me siento premiado.",
  "Tienes más encanto que mi playlist favorita.",
  "Si fueras una materia, sí pondría atención.",
  "No eres un filtro, pero todo se ve mejor cuando apareces.",
  "Me tienes sonriendo como si me hubieran contado el mejor chisme.",
  "Eres como encontrar dinero en un pantalón: pura felicidad.",
  "Qué ganas de seguir esta conversación hasta que amanezca.",
  "No eres magia, pero haces que el día cambie.",
  "Tienes una forma de hablar que engancha más que una serie.",
  "Eres la razón por la que el teclado ya sabe tu nombre.",
  "No eres mi cargador, pero me devuelves la energía.",
  "Si fueras un lugar, pediría quedarme un rato más.",
  "Tienes una sonrisa que merece repetición en cámara lenta.",
  "Qué bonito accidente sería cruzarme contigo todos los días.",
  "No eres una oferta, pero eres demasiado difícil de dejar pasar.",
  "Eres más interesante que cualquier chisme del grupo.",
  "Con esa actitud cualquiera se vuelve tu fan.",
  "No eres un premio, pero qué suerte conocerte.",
  "Tienes más estilo que mis mejores intentos de impresionarte.",
  "Si fueras una película, no adelantaría ni una escena.",
  "Me caes tan bien que hasta te dejaría elegir la música.",
  "Eres como señal en carretera: haces que encuentre el camino.",
  "Qué descaro, estar tan bien y encima tener buena personalidad.",
  "No eres lunes, pero igual haces que me levante temprano.",
  "Tienes una energía que debería venderse en botellitas.",
  "Si fueras un secreto, me costaría muchísimo guardarlo.",
  "Eres la pausa bonita en medio de un día pesado.",
  "No eres mi contraseña, pero no sales de mi cabeza.",
  "Tienes más encanto que mi excusa favorita para escribirte.",
  "Qué ganas de invitarte a hablar y que se nos vaya la hora.",
  "Eres como una buena noticia: siempre alegra verte.",
  "No eres tarea fácil, pero sí mi favorita.",
  "Con esa sonrisa hasta los problemas piden permiso.",
  "Tienes el don de hacer que un simple hola valga la pena.",
  "Si fueras un mensaje, te dejaría fijado arriba.",
  "No eres mi serie favorita, pero ya quiero ver el siguiente capítulo.",
  "Eres una casualidad que me gustaría repetir.",
  "Qué bonito sería tener más momentos contigo.",
  "Tienes más personalidad que todos mis contactos juntos.",
  "No eres una alarma, pero haces que quiera despertar.",
  "Eres como un buen plan: imposible decirte que no.",
  "Qué nivel de belleza, hasta mi ego se quedó callado.",
  "No eres un acertijo, pero me encanta descubrirte.",
  "Tienes una risa que arregla días complicados.",
  "Si fueras un destino, compro el pasaje sin preguntar.",
  "Eres el tipo de persona que mejora cualquier conversación.",
  "No eres mi suerte, pero ojalá te me pegues.",
  "Qué peligro, cada vez que hablamos me caes mejor.",
  "Tienes tanto encanto que hasta mis nervios se emocionan.",
  "Si esto fuera una competencia de sonrisas, ya ganaste.",
  "No sé qué viene después, pero ojalá haya más de ti."
];

async function flirtCommand(sock, chatId, message) {
  try {
    if (!chatId.endsWith('@g.us')) {
      return sock.sendMessage(chatId, {
        text: '💌 Este comando solo se puede usar en grupos.'
      }, { quoted: message });
    }

    const mentionedJids =
      message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    if (!mentionedJids.length) {
      return sock.sendMessage(chatId, {
        text: '💘 Etiqueta a alguien para dedicarle un coqueteo.\n\nEjemplo:\n.flirt @usuario'
      }, { quoted: message });
    }

    const target = mentionedJids[0];
    const sender = message.key.participant || message.key.remoteJid;

    if (sender === target) {
      return sock.sendMessage(chatId, {
        text: '😏 No puedes coquetear contigo mismo. ¡Etiqueta a alguien más!'
      }, { quoted: message });
    }

    const flirt = flirts[Math.floor(Math.random() * flirts.length)];
    const senderTag = '@' + sender.split('@')[0];
    const targetTag = '@' + target.split('@')[0];

    await sock.sendMessage(chatId, {
      text: '╭━━━〔 💘 𝕱𝕷𝕴𝕽𝕿 💘 〕━━━⬣\n\n' +
        senderTag + ' le tira los perros a ' + targetTag + ':\n\n' +
        '✨ "' + flirt + '"\n\n' +
        '💞 Qué nivel de coqueteo...\n\n' +
        '╰━━━━━━━━━━━━━━━━⬣',
      mentions: [sender, target]
    }, { quoted: message });
  } catch (error) {
    console.error('Error in flirt command:', error);
    await sock.sendMessage(chatId, {
      text: '❌ Ocurrió un error enviando el coqueteo.'
    }, { quoted: message });
  }
}

module.exports = { flirtCommand };
