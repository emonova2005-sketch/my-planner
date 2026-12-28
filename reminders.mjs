const SUPABASE_URL = 'https://ogwzwaqgpxpazjytsqss.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1dVS2Qd_C95HOvsB8lx90g_6sgE8EQ3';
const BOT_TOKEN = process.env.BOT_TOKEN;

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json'
};

async function sendTg(chatId, text) {
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
  });
}

async function run() {
  const [uRes, tRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/users?notify_enabled=eq.true`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/tasks?is_done=eq.false&reminder_sent=eq.false`, { headers })
  ]);
  const users = await uRes.json();
  const tasks = await tRes.json();
  const nowUtc = Date.now();

  for (const u of users) {
    const local = new Date(nowUtc + (u.tz_offset_min || 300) * 60000);
    const todayStr = local.toISOString().slice(0, 10);
    const nowMins = local.getUTCHours() * 60 + local.getUTCMinutes();

    const userTasks = tasks.filter(t =>
      (!t.is_shared && Number(t.author_id) === Number(u.telegram_id)) ||
      (t.is_shared && u.family_id && Number(t.family_id) === Number(u.family_id))
    );

    // Утренняя сводка планов на день
    const [dh, dm] = (u.morning_digest_time || '09:00').split(':').map(Number);
    const digestMins = dh * 60 + dm;
    if (nowMins >= digestMins && nowMins < digestMins + 15) {
      const todayList = userTasks.filter(t => t.task_date === todayStr);
      if (todayList.length) {
        const lines = todayList
          .map(t => `• ${t.task_time ? t.task_time.slice(0, 5) + ' — ' : ''}${t.title}`)
          .join('\n');
        await sendTg(u.telegram_id, `🌅 <b>Планы на сегодня:</b>\n${lines}`);
      }
    }

    // Напоминания перед событиями со временем
    for (const t of userTasks) {
      if (t.task_date !== todayStr || !t.task_time) continue;
      const lead = t.remind_before_min != null ? Number(t.remind_before_min) : Number(u.remind_before_min || 60);
      if (lead <= 0) continue;

      const [th, tm] = t.task_time.split(':').map(Number);
      const diff = (th * 60 + tm) - nowMins;
      if (diff >= 0 && diff <= lead) {
        await sendTg(u.telegram_id, `🔔 <b>Напоминание:</b> ${t.title}\n🕒 Сегодня в ${t.task_time.slice(0, 5)}`);
        await fetch(`${SUPABASE_URL}/rest/v1/tasks?id=eq.${t.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ reminder_sent: true })
        });
      }
    }
  }
}

run();
