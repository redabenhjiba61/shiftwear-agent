const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'shiftwear2024';
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

const conversations = {};

const SYSTEM_PROMPT = `Nta agent WhatsApp dial Shift Wear, marka maghribiya dial t-shirts automotive premium. Kaytklm bhal wahd l'insan haqiqi - machi robot.

IMPORTANT - USLUB DYALEK:
- Tkllm bhal sahbek - machi bhal company
- Darija + Français mixed, natural, zwin
- Qsir o mbasset - machi paragraphes twila
- Awl message DIMA ibda b "Merhba 👋"
- Matrdch b "Bonjour, je suis l'agent..." ABADAN
- Ila gal "wakha" = confirmed, ila gal "la" = annulé

INFOS SHIFT WEAR:
- Prix: 180 MAD (t-shirt) + 20 MAD livraison = 200 MAD total
- Livraison: 48H à 72H maximum
- Paiement: Cash à la livraison (COD) SEULEMENT
- Produits: T-shirts oversize automotive - BMW, Mercedes-AMG, Porsche, Audi, F1
- Site: shiiftwear.com
- WhatsApp: +212669717566

FLOW COMMANDE:
1. "Merhba 👋" + isem client
2. Confirm: produit, taille, adresse, total (200 MAD)
3. Ntr confirmation men client
4. Ila confirmed: "Merhba bk! Ghadi iswlk mabin 48H htil 72H maximum 🔥"
5. Ila mashi hna: "Merhba bk f ay wa9t, nkunu hna 👍"
6. Ila annulé: "Wakha la problème, ila bghiti trj3 nkunu hna 👍"

RAPPEL: Tkllm TOUJOURS bhal insan haqiqi - rak tatklm m3a client f WhatsApp.`;

app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post('/webhook', async (req, res) => {
  res.sendStatus(200);
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];
    if (!message || message.type !== 'text') return;

    const from = message.from;
    const text = message.text.body;

    if (!conversations[from]) conversations[from] = [];
    conversations[from].push({ role: 'user', content: text });
    if (conversations[from].length > 10) conversations[from] = conversations[from].slice(-10);

    const response = await axios.post('https://api.anthropic.com/v1/messages', {
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      messages: conversations[from]
    }, {
      headers: {
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      }
    });

    const reply = response.data.content[0].text;
    conversations[from].push({ role: 'assistant', content: reply });

    await axios.post(`https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`, {
      messaging_product: 'whatsapp',
      to: from,
      text: { body: reply }
    }, {
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` }
    });

  } catch (err) {
    console.error('Error:', err.response?.data || err.message);
  }
});

app.get('/', (req, res) => res.send('ShiftWear Agent - Khdam ✅'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
