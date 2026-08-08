require("dotenv").config();

const CONFIG = {
  GUILD_ID: process.env.GUILD_ID,
 TICKET_CATEGORY_ID: process.env.TICKET_CATEGORY_ID,
  PANEL_CHANNEL_ID: process.env.PANEL_CHANNEL_ID,
  STAFF_ROLE_ID: process.env.STAFF_ROLE_ID,
  LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID,
  TRANSCRIPT_CHANNEL_ID: process.env.TRANSCRIPT_CHANNEL_ID,
  TICKET_TITLE: "", // you can set a title for the ticket panel here
  TICKET_DESCRIPTION:
    "", // you can set a description for the ticket panel here
  TICKET_REASONS: [
    { label: "", value: "", emoji: "" },
    { label: "", value: "", emoji: "" },  // you can add more reasons as needed [dropdown category]
    { label: "", value: "", emoji: "" },
    { label: "", value: "", emoji: "" },
  ],
};

module.exports = CONFIG;
