const flirts = [
  "¿Eres pecado? Porque tengo unas ganas de cometerte.",
"Estás como para perder la religión y la ropa.",
"Qué ganas de ser sábana para amanecer encima de ti.",
"No eres gimnasio, pero me tienes pensando en sudar contigo.",
"Si fueras delito, me entregaría sin abogado.",
"Qué ganas de quitarte el frío y dejarte sin aliento.",
"Tu cama debe estar celosa de las ganas que te tengo.",
"No sé cocinar, pero contigo quiero preparar algo bien caliente.",
"¿Tienes fuego? Porque me tienes ardiendo hasta las ganas.",
"Estás como para apagar el celular y prender la pasión.",
"Qué pecado tan rico sería besarte.",
"No quiero flores, quiero que me des motivos para despeinarme.",
"Si tus besos fueran droga, ya estaría vuelto mierda.",
"Tienes cara de que haces perder el sueño y las sábanas.",
"Qué ganas de hacer contigo cosas que no salen en el catecismo.",
"No soy electricista, pero entre nosotros hay demasiada corriente.",
"Estás para quitarte hasta las preocupaciones.",
"¿Eres cama? Porque no dejo de pensar en ti.",
"Contigo no quiero Netflix, quiero perderme el capítulo.",
"Qué ganas de comprobar si besas tan rico como provocas.",
"Tienes una mirada que promete pecados.",
"Si fueras tentación, ya habría caído tres veces.",
"Me gustas más que dormir, y eso ya es grave.",
"Estás como para amanecer con una sonrisa sospechosa.",
"No sé qué tienes, pero me tienes imaginando barbaridades.",
"Qué ganas de besarte hasta olvidar mi nombre.",
"Eres el motivo por el que las sábanas no descansan.",
"Si el deseo tuviera nombre, tendría el tuyo.",
"Qué ganas de perder la compostura contigo.",
"No eres desayuno, pero quiero empezar el día contigo en la cama.",
"Estás para pecar sin pedir perdón.",
"Tu boca tiene pinta de meterse en problemas conmigo.",
"Me tienes más caliente que una arepa recién salida del fogón.",
"Qué ganas de que esta conversación se vuelva presencial.",
"No necesito vacaciones, necesito una noche contigo.",
"Eres como una deuda: no dejo de pensar en ti.",
"Tienes cara de hacer que uno olvide hasta las malas decisiones.",
"Qué ganas de que me des una noche inolvidable.",
"No soy ladrón, pero quisiera robarte unos cuantos besos.",
"Estás como para cancelar todos mis planes.",
"Qué ganas de hacer travesuras contigo.",
"Me tienes pensando cosas que no puedo decir en misa.",
"Si fueras pecado capital, serías mi favorito.",
"Qué ganas de quedarme contigo hasta que salga el sol.",
"No eres chocolate, pero me derrites.",
"Estás como para perder el juicio y encontrar el placer.",
"Tu sonrisa me enamora y tu cuerpo me distrae.",
"Qué ganas de que me des una razón para no dormir.",
"Me tienes con más ganas que niño en diciembre.",
"Contigo hasta el infierno parece un buen destino.",
"¿Tienes licencia para provocar semejantes pensamientos?",
"Eres una tentación con cédula.",
"Qué ganas de besarte donde se acaba la paciencia.",
"No sé si eres magia, pero me tienes embrujado.",
"Estás para hacer que hasta el colchón pida descanso.",
"Qué rico sería perder la noción del tiempo contigo.",
"Me gustas tanto que hasta mis pensamientos se volvieron cochinos.",
"Tienes más peligro que una botella de aguardiente en diciembre.",
"Qué ganas de ser tu plan de esta noche.",
"No quiero ser tu amigo, quiero ser tu mala influencia favorita.",
"Si mirarte fuera pecado, ya tendría cadena perpetua.",
"Estás como para quitarme hasta el acento.",
"Qué ganas de descubrir tus talentos fuera de la ropa.",
"Me tienes más alborotado que gallo en madrugada.",
"No eres café, pero me tienes bien despierto.",
"Quiero ser el motivo de tu sonrisa después de una noche larga.",
"Tienes cara de saber exactamente cómo provocar.",
"Qué ganas de que me digas «ven» y yo no pregunte nada.",
"Eres mi tipo de problema favorito.",
"Contigo no quiero portarme bien, quiero portarme memorable.",
"Qué ganas de hacer que el reloj se quede sin batería.",
"Estás más buena que una empanada con ají, y eso es mucho decir.",
"Si fueras una tentación, no tendría fuerza de voluntad.",
"Me tienes pensando en quitarte hasta el aburrimiento.",
"Qué ganas de que tus besos sean mi problema diario.",
"No eres peligro, eres una emergencia hormonal.",
"Estás como para perder la dignidad, pero con gusto.",
"Quiero ser tu pensamiento indecente favorito.",
"Qué ganas de que la noche nos quede corta.",
"Me tienes más prendido que diciembre en Medellín.",
"Eres como el diablo: sabes exactamente cómo tentarme.",
"Qué ganas de que me acerques y no me sueltes.",
"Tienes una boca que pide problemas.",
"Si el deseo pagara arriendo, viviría en tu cabeza.",
"Me tienes imaginando hasta lo que todavía no ha pasado.",
"Estás como para dejarme sin palabras y sin sueño.",
"Qué ganas de que me hagas olvidar hasta el PIN del celular.",
"No quiero un cuento de hadas, quiero una noche de travesuras.",
"Eres la razón por la que mi imaginación no tiene horario.",
"Qué ganas de que me muerdas la paciencia.",
"Me tienes más loco que paisa viendo una final.",
"Estás como para pecar y después repetir.",
"Quiero que seas mi mala decisión mejor tomada.",
"Qué ganas de que me robes un beso y me cobres otro.",
"Tu cuerpo es una distracción y yo no quiero concentrarme.",
"Si fueras un examen, me quedaría toda la noche estudiándote.",
"Me tienes con unas ganas que ni el agua fría resuelve.",
"Qué ganas de que esta noche tenga tu nombre.",
"No sé qué me provoca más: besarte o dejar de imaginarlo.",
"Parce, contigo no quiero portarme mal… quiero graduarme con honores. 💀🔥",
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
