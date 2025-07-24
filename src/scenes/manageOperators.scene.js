import { Scenes, Markup } from "telegraf";
import { getOperatorIds, setSetting } from "../utils/settings.pg.js";

export const manageOperatorsScene = new Scenes.BaseScene("manage_operators");

// Вход в сцену управления операторами
manageOperatorsScene.enter(async (ctx) => {
  await showOperatorsMenu(ctx);
});

// Показываем текущее меню операторов
async function showOperatorsMenu(ctx) {
  const operatorIds = await getOperatorIds();
  let text = "👨‍💼 Управление операторами\n\n";
  if (operatorIds.length === 0) {
    text += "Список операторов пуст.";
  } else {
    text += "Текущие операторы (chat_id):\n";
    operatorIds.forEach((id, i) => {
      text += `${i + 1}. ${id}\n`;
    });
  }
  text += "\nВыберите действие:";
  await ctx.reply(
    text,
    Markup.inlineKeyboard([
      [Markup.button.callback("➕ Добавить оператора", "add_operator")],
      [Markup.button.callback("➖ Удалить оператора", "remove_operator")],
      [Markup.button.callback("⬅️ Назад", "back_to_admin_settings")],
    ]),
  );
}

// Обработка кнопки "Добавить оператора"
manageOperatorsScene.action("add_operator", async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.action = "add";
  await ctx.reply("Введите chat_id нового оператора:");
});

// Обработка кнопки "Удалить оператора"
manageOperatorsScene.action("remove_operator", async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.action = "remove";
  await ctx.reply("Введите chat_id оператора для удаления:");
});

// Обработка кнопки "Назад"
manageOperatorsScene.action("back_to_admin_settings", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.scene.leave();
  // Можно добавить возврат в сцену настроек, если она реализована
  await ctx.reply("Возврат в настройки администратора.");
});

// Обработка текстовых сообщений для добавления/удаления
manageOperatorsScene.on("message:text", async (ctx) => {
  const action = ctx.scene.state.action;
  const input = ctx.message.text.trim();
  if (!action) {
    await ctx.reply("Выберите действие через кнопки ниже.");
    return;
  }
  if (!/^[0-9]+$/.test(input)) {
    await ctx.reply("chat_id должен быть числом. Попробуйте снова.");
    return;
  }
  const operatorIds = await getOperatorIds();
  if (action === "add") {
    if (operatorIds.includes(input)) {
      await ctx.reply("Этот оператор уже есть в списке.");
    } else {
      operatorIds.push(input);
      await setSetting("operator_ids", operatorIds.join(","));
      await ctx.reply("Оператор успешно добавлен!");
    }
  } else if (action === "remove") {
    if (!operatorIds.includes(input)) {
      await ctx.reply("Такого оператора нет в списке.");
    } else {
      const newList = operatorIds.filter((id) => id !== input);
      await setSetting("operator_ids", newList.join(","));
      await ctx.reply("Оператор успешно удалён!");
    }
  }
  ctx.scene.state.action = null;
  await showOperatorsMenu(ctx);
});
