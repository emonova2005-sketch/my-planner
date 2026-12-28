import fs from 'node:fs';

const SUPABASE_URL = 'https://ogwzwaqgpxpazjytsqss.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1dVS2Qd_C95HOvsB8lx90g_6sgE8EQ3';
const BOT_TOKEN = process.env.BOT_TOKEN;
const MINI_APP_URL = 'https://emonova2005-sketch.github.io/my-planner/';

const text = fs.readFileSync('announcement.txt', 'utf8').trim();
if (!text || text.startsWith('#')) {
  console.log('Файл announcement.txt пуст или закомментирован — рассылка пропущена.');
  process.exit(0);
}

const res = await fetch(`${SUPABASE_URL}/rest/v1/users?select=telegram_id,name&is_allowed=eq.true`, {
  headers: {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`
  }
});

const users = await res.json();
let sentCount = 0;

for (const u of users) {
  const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: u.telegram_id,
      text,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [[
          { text: '✨ Открыть обновлённый планер', web_app: { url: MINI_APP_URL } }
        ]]
      }
    })
  });

  if (tgRes.ok) {
    sentCount++;
  } else {
    const err = await tgRes.text();
    console.log(`Не удалось отправить ${u.telegram_id}:`, err);
  }

  await new Promise(r => setTimeout(r, 60));
}

console.log(`Рассылка завершена: отправлено ${sentCount} из ${users.length}`);
