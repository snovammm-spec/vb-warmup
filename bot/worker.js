// Telegram-бот «Разминка перед волейболом» для Cloudflare Workers.
// Отвечает на «Старт» приветствием, держит внизу чата две кнопки:
//   🏐 Начать разминку — открывает Mini App
//   📋 Общие правила — открывает страницу правил (rules.html)
//
// Секреты задаются в настройках воркера (Settings → Variables and Secrets):
//   BOT_TOKEN      — токен бота из @BotFather
//   WEBHOOK_SECRET — любая строка из латинских букв, цифр, _ и -, например vb_warmup_2026
//
// После публикации один раз откройте в браузере:
//   https://<адрес-воркера>/setup?key=<WEBHOOK_SECRET>

const APP_URL = "https://snovammm-spec.github.io/vb-warmup/";

const BTN_APP = "🏐 Начать разминку";
const BTN_RULES = "📋 Общие правила";

const WELCOME = `🏐 <b>Разминка перед волейболом</b> 🔥

🏃 Общий разогрев
🔄 Суставная разминка
🧘 Растяжка
🏐 Игровые приёмы

✅ 22 упражнения с картинками
⏱ Таймеры и звуковые сигналы
⏭ Автопереход — можно не смотреть на экран

👇 Кнопки внизу: «Начать разминку» и «Общие правила».`;

const RULES_URL = APP_URL + "rules.html";
const RULES_MSG = "📋 Нажмите кнопку, чтобы открыть общие правила.";

const HELP = "👇 Выберите кнопку внизу: начать разминку или прочитать общие правила.";

// Клавиатура, которая постоянно висит внизу чата
const KEYBOARD = {
  keyboard: [[{ text: BTN_APP, web_app: { url: APP_URL } }], [{ text: BTN_RULES, web_app: { url: RULES_URL } }]],
  resize_keyboard: true,
  is_persistent: true,
};

// Кнопка под сообщением для команды /rules
const INLINE_RULES = { inline_keyboard: [[{ text: BTN_RULES, web_app: { url: RULES_URL } }]] };

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

const send = (env, chat_id, text, reply_markup) =>
  tg(env, "sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup, link_preview_options: { is_disabled: true } });

async function handle(update, env) {
  if (update.callback_query) {
    const q = update.callback_query;
    await tg(env, "answerCallbackQuery", { callback_query_id: q.id });
    if (q.data === "rules" && q.message) await send(env, q.message.chat.id, RULES_MSG, INLINE_RULES);
    return;
  }
  const m = update.message;
  if (!m || !m.chat) return;
  const text = (m.text || "").trim();
  const cmd = text.split(/[\s@]/)[0].toLowerCase();

  if (cmd === "/start") {
    // ссылка t.me/бот?start=rules присылает кнопку правил
    if (text.split(" ")[1] === "rules") return send(env, m.chat.id, RULES_MSG, INLINE_RULES);
    return send(env, m.chat.id, WELCOME, KEYBOARD);
  }
  if (cmd === "/rules") return send(env, m.chat.id, RULES_MSG, INLINE_RULES);
  return send(env, m.chat.id, HELP, KEYBOARD);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
      return new Response("Не заданы секреты BOT_TOKEN и WEBHOOK_SECRET", { status: 500 });
    }

    // Разовая настройка: подключает бота к этому воркеру и задаёт меню команд
    if (url.pathname === "/setup") {
      if (url.searchParams.get("key") !== env.WEBHOOK_SECRET) return new Response("Неверный key", { status: 403 });
      const webhook = await tg(env, "setWebhook", {
        url: `${url.origin}/hook`,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query"],
        drop_pending_updates: true,
      });
      const commands = await tg(env, "setMyCommands", {
        commands: [
          { command: "start", description: "Начать" },
          { command: "rules", description: "Общие правила" },
        ],
      });
      const ok = webhook.ok && commands.ok;
      return new Response(
        ok ? "✅ Готово! Бот подключён. Откройте его в Telegram и нажмите «Старт»." : "❌ Ошибка: " + JSON.stringify({ webhook, commands }),
        { status: ok ? 200 : 500, headers: { "content-type": "text/plain; charset=utf-8" } }
      );
    }

    // Сюда Telegram присылает сообщения
    if (url.pathname === "/hook" && request.method === "POST") {
      if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
        return new Response("forbidden", { status: 403 });
      }
      const update = await request.json();
      ctx.waitUntil(handle(update, env).catch(() => {}));
      return new Response("ok");
    }

    return new Response("Бот «Разминка перед волейболом» работает 🏐", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
