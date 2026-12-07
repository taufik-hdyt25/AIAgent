import { InlineKeyboard } from "grammy";
import { getAllPiProviderModels } from "../../config/models.js";
import {
  getUserPiModel,
  setUserPiModel,
} from "../../services/context-store.js";

const ENGINE_LABEL = "Pi Coding Agent CLI";

export function registerModelHandlers(bot) {
  bot.command(["model", "models"], async (ctx) => {
    const arg = ctx.match?.trim();
    const userId = ctx.from?.id;
    const modelList = await getAllPiProviderModels();
    if (!modelList.length) {
      await ctx.reply('Belum ada model Pi yang tersedia. Login provider melalui Web Settings terlebih dahulu.');
      return;
    }
    const currentModel = await getUserPiModel(userId);

    if (arg) {
      const matched = modelList.find(
        (m) => m.id.toLowerCase() === arg.toLowerCase() ||
          m.modelId?.toLowerCase() === arg.toLowerCase()
      );
      if (!matched) {
        await ctx.reply('Model tidak ada di katalog Pi. Gunakan /model untuk melihat pilihan.');
        return;
      }
      const chosenId = matched.id;
      await setUserPiModel(userId, chosenId);

      const modelName = matched.name;
      await ctx.reply(
        `✅ Model untuk *${ENGINE_LABEL}* berhasil diubah ke: *${modelName}*\nID: \`${chosenId}\``,
        { parse_mode: "Markdown" }
      );
      return;
    }

    const keyboard = new InlineKeyboard();
    const displayModels = modelList.slice(0, 30);
    for (const model of displayModels) {
      const isCurrent = model.id === currentModel || model.modelId === currentModel;
      const label = `${isCurrent ? "🔘 " : "⚪ "}${model.name}${model.badge ? ` [${model.badge}]` : ""}`;
      keyboard.text(label, `set_model:${model.id}`).row();
    }

    const activeName =
      modelList.find((m) => m.id === currentModel || m.modelId === currentModel)?.name || currentModel || "Default";
    const activeModelId = currentModel || "default";

    const moreHint =
      modelList.length > 30
        ? `\n_Menampilkan 30 dari ${modelList.length} model. Ketik /model <id> untuk memilih model lainnya._\n`
        : "";

    const activeProvider = modelList.find((m) => m.id === currentModel || m.modelId === currentModel)?.provider || 'openai-codex';

    await ctx.reply(
      `🤖 *Pilihan Model AI*\n\n` +
        `⚙️ Engine aktif: *${ENGINE_LABEL}*\n` +
        `🔌 Provider aktif: \`${activeProvider}\`\n` +
        `👉 Model aktif saat ini:\n*${activeName}* (\`${activeModelId}\`)\n` +
        moreHint +
        `\nSilakan pilih model khusus *${ENGINE_LABEL}* di bawah ini:`,
      {
        reply_markup: keyboard,
        parse_mode: "Markdown",
      }
    );
  });

  bot.callbackQuery(/^set_model:(.+)$/, async (ctx) => {
    const modelId = ctx.match[1];
    const userId = ctx.from?.id;
    const modelList = await getAllPiProviderModels();

    const matched = modelList.find((m) => m.id === modelId || m.modelId === modelId);
    if (!matched) {
      await ctx.answerCallbackQuery({ text: 'Model tidak ada di katalog Pi.' });
      return;
    }
    const chosenId = matched.id;
    const chosenName = matched.name;

    await setUserPiModel(userId, chosenId);

    await ctx.answerCallbackQuery({
      text: `Model diubah ke ${chosenName}`,
    });

    const keyboard = new InlineKeyboard();
    for (const model of modelList.slice(0, 30)) {
      const isCurrent = model.id === chosenId || model.modelId === chosenId;
      const label = `${isCurrent ? "🔘 " : "⚪ "}${model.name}`;
      keyboard.text(label, `set_model:${model.id}`).row();
    }

    try {
      await ctx.editMessageText(
        `🤖 *Pilihan Model AI*\n\n` +
          `⚙️ Engine aktif: *${ENGINE_LABEL}*\n` +
          `🔌 Provider model aktif: \`${modelList.find((m) => m.id === chosenId || m.modelId === chosenId)?.provider || 'openai-codex'}\`\n` +
          `✅ Model aktif sekarang:\n👉 *${chosenName}* (\`${chosenId}\`)\n\n` +
          `Silakan klik tombol di bawah jika ingin mengganti ke model lain:`,
        {
          reply_markup: keyboard,
          parse_mode: "Markdown",
        }
      );
    } catch {
      // Abaikan jika tidak ada perubahan tampilan
    }
  });
}
