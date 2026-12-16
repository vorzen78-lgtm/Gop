# AutoQuest Quest Bot (Render)

## Deploy
1. Upload these four files to a GitHub repository.
2. In Render, choose **New + → Blueprint** and select the repository (Render reads `render.yaml`).
3. In the Render Environment page, add `QUEST_BOT_TOKEN` with your Discord bot token.
4. Deploy. The web service listens on Render's `PORT` and exposes `/health`.

## Discord setup
- Enable **Message Content Intent** in Discord Developer Portal → Bot → Privileged Gateway Intents.
- Invite the bot to your server with View Channels, Send Messages, and Embed Links permissions.

## Commands
- `!quest`, `!autoquest`, `!start` — accept a random quest
- `!quests` — list active quests
- `!questall` — list all quests
- `!complete` — manually mark the oldest active quest complete and receive points
- `!abandon` — abandon the oldest active quest
- `!profile` — show profile and points
- `!help` — show commands

Note: This starter stores user progress in memory. Progress resets when the service restarts or redeploys. `!complete` is a manual completion command; it does not verify game actions.
