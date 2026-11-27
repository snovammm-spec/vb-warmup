// Telegram-бот «Разминка перед волейболом» для Cloudflare Workers.
// Отвечает на «Старт» приветствием, держит внизу чата две кнопки:
//   🏐 Начать разминку — открывает Mini App
//   📋 Правила перед игрой — присылает правила текстом
//
// Секреты задаются в настройках воркера (Settings → Variables and Secrets):
//   BOT_TOKEN      — токен бота из @BotFather
//   WEBHOOK_SECRET — любая строка из латинских букв, цифр, _ и -, например vb_warmup_2026
//
// После публикации один раз откройте в браузере:
//   https://<адрес-воркера>/setup?key=<WEBHOOK_SECRET>

const APP_URL = "https://snovammm-spec.github.io/vb-warmup/";

const BTN_APP = "🏐 Начать разминку";
const BTN_RULES = "📋 Правила перед игрой";

const WELCOME = `🏐 <b>Разминка перед волейболом</b> 🔥

🏃 Общий разогрев
🔄 Суставная разминка
🧘 Растяжка
🏐 Игровые приёмы

✅ 22 упражнения с картинками
⏱ Таймеры и звуковые сигналы
⏭ Автопереход — можно не смотреть на экран

👇 Нажмите кнопку внизу, чтобы начать, или прочитайте правила перед игрой.`;

const RULES = `📋 <b>Правила перед игрой</b>

<b>1.</b> Обязательная разминка перед игрой 10-15 минут!

<b>2.</b> Играем максимально аккуратно. Не прыгаем друг на друга. На сетку не нависаем. Перед прыжком рассчитывай, куда приземлишься и как. Запомни! Здоровье важнее азарта🙏

<b>3.</b> Теперь только 2 типа голосования: Да / Нет; Приду / Не приду.

<b>4.</b> Проголосовал «Приду» → оплатил авансом → попал в список.

<b>5.</b> Голосуешь в день игры? (особенно за несколько часов до начала) → нет гарантий, что достанется место.

<b>6.</b> Будешь с гостями? → заранее объясни им правила поведения. Добавь в группу, чтобы голосовали в следующий раз сами. Гостям первая игра бесплатно. Вторая -50%. Далее как у всех.

<b>7.</b> Пришёл? → вторая обувь, убрал за собой, уважал игру, мяч не пинал, вещи не забыл. Пришёл с детьми? → контролируй, чтобы не мешали играть взрослым и не поранились.

<b>8.</b> Финансовые трудности? → плати меньше, но приходи. Заранее предупреди в Личку. Помогай с организационными моментами: прибраться после игры, помочь с приготовлением чая, расстановкой столов - тоже большой вклад.

<b>9.</b> Есть возможность? → стань меценатом.

<b>10.</b> Максимум игроков 21 чел. Заранее разбиваемся на команды по ходу голосования.

<b>11.</b> Меценаты 400+ руб.
Работяги 400 руб.
Студенты 200 руб.
Школьники 100 руб.
P.S. Кто пришёл с родственниками скидка на каждого родственника 100руб.
Для гостей, кто впервые - одна игра бесплатно. Вторая игра скидка 50%, далее стандартно.

<b>12.</b> После игры не убегай → оставайся на чай. Мы не только играем, но и знакомимся после игры, находим общие интересы вне зала: рыбалка, IT-сфера, строительство, стоматология, товары из Китая и многое другое.`;

const HELP = "👇 Выберите кнопку внизу: начать разминку или прочитать правила перед игрой.";

// Клавиатура, которая постоянно висит внизу чата
const KEYBOARD = {
  keyboard: [[{ text: BTN_APP, web_app: { url: APP_URL } }], [{ text: BTN_RULES }]],
  resize_keyboard: true,
  is_persistent: true,
};

// Кнопка под сообщением с правилами
const INLINE_APP = { inline_keyboard: [[{ text: BTN_APP, web_app: { url: APP_URL } }]] };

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
    if (q.data === "rules" && q.message) await send(env, q.message.chat.id, RULES, INLINE_APP);
    return;
  }
  const m = update.message;
  if (!m || !m.chat) return;
  const text = (m.text || "").trim();
  const cmd = text.split(/[\s@]/)[0].toLowerCase();

  if (cmd === "/start") {
    // ссылка t.me/бот?start=rules сразу присылает правила
    if (text.split(" ")[1] === "rules") return send(env, m.chat.id, RULES, KEYBOARD);
    return send(env, m.chat.id, WELCOME, KEYBOARD);
  }
  if (cmd === "/rules" || text === BTN_RULES) return send(env, m.chat.id, RULES, KEYBOARD);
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
          { command: "rules", description: "Правила перед игрой" },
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
