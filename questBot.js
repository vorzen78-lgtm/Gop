const express = require("express");
const { Client, GatewayIntentBits, EmbedBuilder } = require("discord.js");

const app = express();
const PORT = process.env.PORT || 3000;
app.get("/", (_req, res) => res.status(200).send("AutoQuest Quest Bot is running."));
app.get("/health", (_req, res) => res.status(200).json({ ok: true, bot: "quest" }));
app.listen(PORT, "0.0.0.0", () => console.log(`HTTP health server listening on ${PORT}`));

const TOKEN = process.env.QUEST_BOT_TOKEN;
if (!TOKEN) {
  console.error("Missing QUEST_BOT_TOKEN environment variable.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

const PREFIX = "!";
const MAX_QUESTS = 5;
const COOLDOWN_MS = 15_000;
const users = new Map();
const cooldowns = new Map();

const QUESTS = [
  { id: 1, name: "Slay the Dragon", reward: 50, difficulty: "Hard", emoji: "🐉" },
  { id: 2, name: "Gather Herbs", reward: 15, difficulty: "Easy", emoji: "🌿" },
  { id: 3, name: "Escort the Merchant", reward: 30, difficulty: "Medium", emoji: "🛡️" },
  { id: 4, name: "Explore the Cave", reward: 25, difficulty: "Medium", emoji: "🕳️" },
  { id: 5, name: "Defeat the Bandit Leader", reward: 40, difficulty: "Hard", emoji: "⚔️" },
  { id: 6, name: "Deliver the Letter", reward: 10, difficulty: "Easy", emoji: "📜" },
  { id: 7, name: "Find the Lost Artifact", reward: 35, difficulty: "Medium", emoji: "🏺" },
  { id: 8, name: "Rescue the Villager", reward: 20, difficulty: "Easy", emoji: "🏘️" },
  { id: 9, name: "Defeat the Lich King", reward: 60, difficulty: "Hard", emoji: "💀" },
  { id: 10, name: "Tame a Wild Griffin", reward: 45, difficulty: "Hard", emoji: "🦅" },
];

function getUser(id) {
  if (!users.has(id)) users.set(id, { points: 0, active: [], completed: 0 });
  return users.get(id);
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function embed(title, description, color = 0x5865F2) {
  return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setTimestamp();
}
function startQuest(message, user) {
  if (user.active.length >= MAX_QUESTS) {
    return message.reply(`You already have ${MAX_QUESTS} active quests. Use \`!complete <number>\` or \`!abandon <number>\`.`);
  }
  const until = cooldowns.get(message.author.id) || 0;
  if (Date.now() < until) {
    return message.reply(`Please wait ${Math.ceil((until - Date.now()) / 1000)} seconds before starting another quest.`);
  }
  const activeIds = new Set(user.active.map(q => q.id));
  const available = QUESTS.filter(q => !activeIds.has(q.id));
  if (!available.length) return message.reply("All available quests are already active. Complete or abandon one first.");
  const q = { ...pick(available), startedAt: Date.now() };
  user.active.push(q);
  cooldowns.set(message.author.id, Date.now() + COOLDOWN_MS);
  return message.reply({ embeds: [embed(`${q.emoji} Quest Started!`, `**${q.name}**\nDifficulty: **${q.difficulty}**\nReward: **${q.reward} points**\n\nUse \`!quests\` to view active quests. When you have finished the task, use \`!complete ${user.active.length}\` to claim its reward.`)] });
}

client.once("ready", () => console.log(`Quest Bot online as ${client.user.tag}`));
client.on("error", err => console.error("Discord client error:", err));

client.on("messageCreate", async message => {
  try {
    if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = (args.shift() || "").toLowerCase();
    const user = getUser(message.author.id);

    if (["start", "quest"].includes(cmd)) return startQuest(message, user);

    if (["quests", "questlist"].includes(cmd)) {
      if (!user.active.length) return message.reply("You have no active quests. Use `!start` to begin one.");
      const lines = user.active.map((q, i) => `**${i + 1}.** ${q.emoji} **${q.name}** — ${q.reward} pts (${q.difficulty})`);
      return message.reply({ embeds: [embed("🗺️ Your Active Quests", lines.join("\n"))] });
    }

    if (["complete", "finish"].includes(cmd)) {
      if (!user.active.length) return message.reply("No active quests found. Use `!start` first.");
      const requested = args[0] ? Number(args[0]) : 1;
      if (!Number.isInteger(requested) || requested < 1 || requested > user.active.length) {
        return message.reply(`Choose a valid quest number from 1 to ${user.active.length}. Use \`!quests\` to see the list.`);
      }
      const [q] = user.active.splice(requested - 1, 1);
      user.points += q.reward;
      user.completed += 1;
      return message.reply({ embeds: [embed("✅ Quest Completed!", `You marked **${q.name}** as completed.\nReward: **+${q.reward} points**\nTotal points: **${user.points}**\nCompleted quests: **${user.completed}**`, 0x57F287)] });
    }

    if (cmd === "abandon") {
      if (!user.active.length) return message.reply("You have no active quests to abandon.");
      const requested = args[0] ? Number(args[0]) : 1;
      if (!Number.isInteger(requested) || requested < 1 || requested > user.active.length) {
        return message.reply(`Choose a valid quest number from 1 to ${user.active.length}.`);
      }
      const [q] = user.active.splice(requested - 1, 1);
      return message.reply(`🚫 Abandoned **${q.name}**. No points awarded.`);
    }

    if (cmd === "profile") {
      return message.reply({ embeds: [embed(`🧙 ${message.author.username}'s Quest Profile`, `Points: **${user.points}**\nCompleted: **${user.completed}**\nActive quests: **${user.active.length}/${MAX_QUESTS}**`)] });
    }

    if (["help", "questhelp"].includes(cmd)) {
      return message.reply({ embeds: [embed("📖 Quest Bot Commands",
        "`!start` or `!quest` — start a quest\n`!quests` — list active quests\n`!complete <number>` — claim a selected quest reward\n`!abandon <number>` — abandon a quest\n`!profile` — view your points and progress\n\nExample: `!complete 2` completes the second listed active quest.")] });
    }
  } catch (err) {
    console.error("Command error:", err);
    await message.reply("Something went wrong while processing that command. Please try again.").catch(() => {});
  }
});

client.login(TOKEN).catch(err => {
  console.error("Discord login failed. Check QUEST_BOT_TOKEN and bot settings.", err);
  process.exit(1);
});
