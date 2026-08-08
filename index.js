const {
  Client,
  GatewayIntentBits,
  Collection,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const CONFIG = require("./config");
const { buildPanelComponents } = require("./utils/panel");
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
  ],
});
client.commands = new Collection();

const eventsPath = path.join(__dirname, "events");
if (fs.existsSync(eventsPath)) {
  const eventFiles = fs
    .readdirSync(eventsPath)
    .filter((f) => f.endsWith(".js"));

  for (const file of eventFiles) {
    const event = require(path.join(eventsPath, file));
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args, client));
    } else {
      client.on(event.name, (...args) => event.execute(...args, client));
    }
    console.log(`[EVENT] Loaded: ${event.name}`);
  }
}
async function deployPanel(guild) {
  const channel = guild.channels.cache.get(CONFIG.PANEL_CHANNEL_ID);
  if (!channel) {
    console.error("[PANEL] Channel not found:", CONFIG.PANEL_CHANNEL_ID);
    return;
  }
  try {
    const messages = await channel.messages.fetch({ limit: 50 });
    for (const [, msg] of messages) {
      if (msg.author.id !== client.user.id) continue;
      if (!msg.components || msg.components.length === 0) continue;
      const rawJSON = JSON.stringify(msg.components);
      if (rawJSON.includes("ticket_reason_select")) {
        await msg.delete();
        console.log("[PANEL] Deleted old panel.");
        break;
      }
    }
  } catch (err) {
    console.error("[PANEL] Error cleaning old panel:", err.message);
  }
  try {
    await channel.send(buildPanelComponents());
    console.log("[PANEL] Sent new panel.");
  } catch (err) {
    console.error("[PANEL] Error sending panel:", err.message);
  }
}
client.once("ready", async () => {
  console.log(`[BOT] Logged in as ${client.user.tag}`);
  for (const [, guild] of client.guilds.cache) {
    console.log(`[PANEL] Deploying panel to: ${guild.name}`);
    await deployPanel(guild);
  }
});
client.login(process.env.TOKEN);
