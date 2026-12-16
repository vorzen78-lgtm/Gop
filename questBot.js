// AutoQuest - standalone Quest Discord bot for Render Web Service
// Commands: !quest / !autoquest / !start, !quests, !questall, !complete, !abandon, !profile

const express = require('express');
const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');

const app = express();
app.get('/', (_req, res) => res.status(200).send('Quest Bot is running.'));
app.get('/health', (_req, res) => res.status(200).json({ ok: true, bot: client?.isReady() ?? false }));
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`Health server listening on ${PORT}`));

const TOKEN = process.env.QUEST_BOT_TOKEN;
if (!TOKEN) {
  console.error('Missing QUEST_BOT_TOKEN environment variable. Add it in Render → Environment.');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

const PREFIX = '!';
const MAX_QUESTS = 50;
const QUEST_COOLDOWN_MS = 15_000;
const userData = new Map();
const cooldowns = new Map();

const QUESTS = [
  { id: 1, name: 'Slay the Dragon', reward: 50, difficulty: 'Hard', emoji: '🐉' },
  { id: 2, name: 'Gather Herbs', reward: 15, difficulty: 'Easy', emoji: '🌿' },
  { id: 3, name: 'Escort the Merchant', reward: 30, difficulty: 'Medium', emoji: '🛡️' },
  { id: 4, name: 'Explore the Cave', reward: 25, difficulty: 'Medium', emoji: '🕳️' },
  { id: 5, name: 'Defeat the Bandit Leader', reward: 40, difficulty: 'Hard', emoji: '⚔️' },
  { id: 6, name: 'Deliver the Letter', reward: 10, difficulty: 'Easy', emoji: '📜' },
  { id: 7, name: 'Find the Lost Artifact', reward: 35, difficulty: 'Medium', emoji: '🏺' },
  { id: 8, name: 'Rescue the Villager', reward: 20, difficulty: 'Easy', emoji: '🏘️' },
  { id: 9, name: 'Defeat the Lich King', reward: 60, difficulty: 'Hard', emoji: '💀' },
  { id: 10, name: 'Tame a Wild Griffin', reward: 45, difficulty: 'Hard', emoji: '🦅' },
];

function getUser(id) {
  if (!userData.has(id)) userData.set(id, { points: 0, premium: false, activeQuests: [], completedCount: 0 });
  return userData.get(id);
}
function pick(items) { return items[Math.floor(Math.random() * items.length)]; }
function cooldownRemaining(id) { return Math.max(0, (cooldowns.get(id) || 0) - Date.now()); }

client.once('ready', () => console.log(`Quest Bot logged in as ${client.user.tag}`));
client.on('error', err => console.error('Discord client error:', err));

client.on('messageCreate', async message => {
  try {
    if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = (args.shift() || '').toLowerCase();
    const user = getUser(message.author.id);

    // !quest, !autoquest and !start all accept a random quest.
    if (['quest', 'autoquest', 'start'].includes(cmd)) {
      if (user.activeQuests.length >= MAX_QUESTS) {
        return message.reply({ embeds: [new EmbedBuilder().setColor('#f59e0b').setTitle('🗺️ Quest Limit Reached').setDescription(`You already have **${MAX_QUESTS} active quests**. Use \`!complete\` or \`!abandon\` to make room.`)] });
      }
      const wait = cooldownRemaining(message.author.id);
      if (wait > 0) return message.reply(`⏳ Please wait **${Math.ceil(wait / 1000)}s** before taking another quest.`);
      const activeIds = new Set(user.activeQuests.map(q => q.id));
      const available = QUESTS.filter(q => !activeIds.has(q.id));
      if (!available.length) return message.reply('All quests are already active! Complete or abandon one.');
      const quest = pick(available);
      const reward = user.premium ? Math.floor(quest.reward * 1.5) : quest.reward;
      user.activeQuests.push({ ...quest, reward });
      cooldowns.set(message.author.id, Date.now() + QUEST_COOLDOWN_MS);
      return message.reply({ embeds: [new EmbedBuilder().setColor('#6366f1').setTitle(`${quest.emoji} New Quest Accepted!`).setDescription(`**${quest.name}** has been added to your active quests.`).addFields(
        { name: 'Difficulty', value: quest.difficulty, inline: true },
        { name: 'Reward', value: `${reward} pts${user.premium ? ' ✨' : ''}`, inline: true },
        { name: 'Active', value: `${user.activeQuests.length} / ${MAX_QUESTS}`, inline: true },
      )] });
    }

    if (cmd === 'questall') {
      const lines = QUESTS.map(q => `${q.emoji} **${q.name}** — ${q.reward} pts (${q.difficulty})`);
      return message.reply({ embeds: [new EmbedBuilder().setColor('#6366f1').setTitle('📚 Quest Catalogue').setDescription(lines.join('\n'))] });
    }
    if (cmd === 'quests') {
      if (!user.activeQuests.length) return message.reply('You have no active quests. Use `!quest` to get one!');
      const lines = user.activeQuests.map((q, i) => `**${i + 1}.** ${q.emoji} ${q.name} — ${q.reward} pts (${q.difficulty})`);
      return message.reply({ embeds: [new EmbedBuilder().setColor('#6366f1').setTitle('🗺️ Your Active Quests').setDescription(lines.join('\n')).setFooter({ text: `${user.activeQuests.length} / ${MAX_QUESTS} slots used` })] });
    }
    if (cmd === 'complete') {
      if (!user.activeQuests.length) return message.reply('You have no active quests to complete! Use `!quest` first.');
      // This is a manual completion command; it does not verify in-game actions.
      const quest = user.activeQuests.shift();
      user.points += quest.reward;
      user.completedCount += 1;
      return message.reply({ embeds: [new EmbedBuilder().setColor('#10b981').setTitle('✅ Quest Completed!').setDescription(`You marked **${quest.emoji} ${quest.name}** as completed.`).addFields(
        { name: 'Reward Earned', value: `+${quest.reward} pts`, inline: true },
        { name: 'Total Points', value: `${user.points} pts`, inline: true },
        { name: 'Completed', value: `${user.completedCount} quests`, inline: true },
      )] });
    }
    if (cmd === 'abandon') {
      if (!user.activeQuests.length) return message.reply('You have no active quests to abandon.');
      const quest = user.activeQuests.shift();
      return message.reply({ embeds: [new EmbedBuilder().setColor('#ef4444').setTitle('🚫 Quest Abandoned').setDescription(`You abandoned **${quest.emoji} ${quest.name}**. No reward earned.`)] });
    }
    if (cmd === 'profile') {
      const questList = user.activeQuests.length ? user.activeQuests.map(q => `${q.emoji} ${q.name}`).join('\n') : 'None';
      return message.reply({ embeds: [new EmbedBuilder().setColor(user.premium ? '#f59e0b' : '#6366f1').setTitle(`🧙 ${message.author.username}'s Profile`).setDescription(user.premium ? '✨ Premium Member' : 'Free Member').addFields(
        { name: 'Points', value: `${user.points} pts`, inline: true },
        { name: 'Completed', value: `${user.completedCount} quests`, inline: true },
        { name: 'Active Quests', value: `${user.activeQuests.length} / ${MAX_QUESTS}`, inline: true },
        { name: 'Current Quests', value: questList },
      )] });
    }
    if (cmd === 'help') {
      return message.reply('**Quest Bot Commands**\n`!quest` / `!autoquest` / `!start` — accept a random quest\n`!quests` — show active quests\n`!questall` — show all available quests\n`!complete` — manually complete your oldest active quest\n`!abandon` — abandon your oldest quest\n`!profile` — show your points and stats');
    }
  } catch (err) {
    console.error('Command error:', err);
    if (message.channel) await message.reply('Something went wrong while running that command. Please try again.').catch(() => {});
  }
});

client.login(TOKEN).catch(err => {
  console.error('Discord login failed. Check QUEST_BOT_TOKEN and the bot token:', err.message);
  process.exit(1);
});
