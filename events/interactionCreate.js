const {
  Events,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ChannelType,
  PermissionFlagsBits,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");
const CONFIG = require("../config");
const pendingTickets = new Map();
function isStaff(member) {
  return member.roles.cache.has(CONFIG.STAFF_ROLE_ID);
}
function cv2Message(text, extraFlags = 0) {
  const container = new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(text)
  );
  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2 | extraFlags,
  };
}

module.exports = {
  name: Events.InteractionCreate,
  once: false,

  async execute(interaction, client) {
    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "ticket_reason_select") {
        const selectedValue = interaction.values[0];
        const reason = CONFIG.TICKET_REASONS.find(
          (r) => r.value === selectedValue
        );
        if (!reason) return;

        pendingTickets.set(interaction.user.id, {
          reason: reason.label,
          reasonValue: reason.value,
          emoji: reason.emoji,
        });

        const modal = new ModalBuilder()
          .setCustomId("ticket_describe_modal")
          .setTitle(`${reason.emoji} ${reason.label} - Describe Your Issue`);

        const issueInput = new TextInputBuilder()
          .setCustomId("issue_description")
          .setLabel("Describe your issue in detail")
          .setPlaceholder(
            "The more detail you provide, the faster we can help..."
          )
          .setStyle(TextInputStyle.Paragraph)
          .setMinLength(10)
          .setMaxLength(2000)
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(issueInput));

        await interaction.showModal(modal);
        return;
      }
      if (interaction.customId === "ticket_action_select") {
        if (!isStaff(interaction.member)) {
          return interaction.reply(
            cv2Message("❌ Only staff members can use this.", MessageFlags.Ephemeral)
          );
        }

        const action = interaction.values[0];
        if (action === "close") {
          const confirmContainer = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## ⚠️ Close Ticket\nAre you sure you want to close this ticket? A transcript will be saved."
              )
            )
            .addActionRowComponents(
              new ActionRowBuilder()
                .addComponents(
                  new ButtonBuilder()
                    .setCustomId("confirm_close")
                    .setLabel("Yes, close it")
                    .setStyle(ButtonStyle.Danger),
                  new ButtonBuilder()
                    .setCustomId("cancel_close")
                    .setLabel("Cancel")
                    .setStyle(ButtonStyle.Secondary)
                )
            );

          await interaction.reply({
            components: [confirmContainer],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
        }
        if (action === "claim") {
          const claimContainer = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## 👋 Ticket Claimed\n<@${interaction.user.id}> has claimed this ticket. They will assist you now.`
              )
            );

          await interaction.reply({
            components: [claimContainer],
            flags: MessageFlags.IsComponentsV2,
          });
        }
        if (action === "add_user") {
          const modal = new ModalBuilder()
            .setCustomId("ticket_add_user_modal")
            .setTitle("Add User to Ticket");

          const userInput = new TextInputBuilder()
            .setCustomId("user_mention")
            .setLabel("Enter user ID or mention (@user)")
            .setPlaceholder("e.g. 123456789012345678 or @username")
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

          modal.addComponents(new ActionRowBuilder().addComponents(userInput));
          await interaction.showModal(modal);
          return;
        }
        if (action === "remove_user") {
          const modal = new ModalBuilder()
            .setCustomId("ticket_remove_user_modal")
            .setTitle("Remove User from Ticket");

          const userInput = new TextInputBuilder()
            .setCustomId("user_mention")
            .setLabel("Enter user ID or mention (@user)")
            .setPlaceholder("e.g. 123456789012345678 or @username")
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

          modal.addComponents(new ActionRowBuilder().addComponents(userInput));
          await interaction.showModal(modal);
          return;
        }
      }
      return;
    }
    if (interaction.isModalSubmit()) {
      if (interaction.customId === "ticket_add_user_modal") {
        if (!isStaff(interaction.member)) {
          return interaction.reply(
            cv2Message("❌ Only staff members can use this.", MessageFlags.Ephemeral)
          );
        }

        const raw = interaction.fields.getTextInputValue("user_mention");
        const userId = raw.replace(/[<@!>]/g, "").trim();

        try {
          const member = await interaction.guild.members.fetch(userId);
          await interaction.channel.permissionOverwrites.edit(member.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true,
          });

          await interaction.reply({
            components: [
              new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ➕ User Added\n<@${userId}> has been added to this ticket.`
                )
              ),
            ],
            flags: MessageFlags.IsComponentsV2,
          });
        } catch {
          await interaction.reply(
            cv2Message("❌ Could not find that user. Make sure the ID is correct.", MessageFlags.Ephemeral)
          );
        }
        return;
      }
      if (interaction.customId === "ticket_remove_user_modal") {
        if (!isStaff(interaction.member)) {
          return interaction.reply(
            cv2Message("❌ Only staff members can use this.", MessageFlags.Ephemeral)
          );
        }

        const raw = interaction.fields.getTextInputValue("user_mention");
        const userId = raw.replace(/[<@!>]/g, "").trim();

        try {
          const member = await interaction.guild.members.fetch(userId);
          await interaction.channel.permissionOverwrites.delete(member.id);

          await interaction.reply({
            components: [
              new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ➖ User Removed\n<@${userId}> has been removed from this ticket.`
                )
              ),
            ],
            flags: MessageFlags.IsComponentsV2,
          });
        } catch {
          await interaction.reply(
            cv2Message("❌ Could not find that user. Make sure the ID is correct.", MessageFlags.Ephemeral)
          );
        }
        return;
      }
      if (interaction.customId === "ticket_describe_modal") {
        const data = pendingTickets.get(interaction.user.id);
        if (!data) {
          return interaction.reply(
            cv2Message("❌ Session expired. Please select a reason again.", MessageFlags.Ephemeral)
          );
        }

        pendingTickets.delete(interaction.user.id);

        const description = interaction.fields.getTextInputValue(
          "issue_description"
        );

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
          const ticketChannel = await interaction.guild.channels.create({
            name: `ticket-${interaction.user.username}`,
            type: ChannelType.GuildText,
            parent: CONFIG.TICKET_CATEGORY_ID,
            permissionOverwrites: [
              {
                id: interaction.guild.id,
                deny: [PermissionFlagsBits.ViewChannel],
              },
              {
                id: interaction.user.id,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.ReadMessageHistory,
                ],
              },
              {
                id: CONFIG.STAFF_ROLE_ID,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.ReadMessageHistory,
                ],
              },
            ],
          });
          const selectMenu = new StringSelectMenuBuilder()
            .setCustomId("ticket_action_select")
            .setPlaceholder("Ticket actions...")
            .addOptions([
              {
                label: "Close Ticket",
                value: "close",
                emoji: "🔒",
                description: "Archive and close this ticket",
              },
              {
                label: "Claim Ticket",
                value: "claim",
                emoji: "👋",
                description: "Claim this ticket as your own",
              },
              {
                label: "Add User",
                value: "add_user",
                emoji: "➕",
                description: "Add a user to this ticket",
              },
              {
                label: "Remove User",
                value: "remove_user",
                emoji: "➖",
                description: "Remove a user from this ticket",
              },
            ]);

          const ticketContainer = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `# ${data.emoji} ${data.reason}\n` +
                  `### Ticket opened by <@${interaction.user.id}>\n\n` +
                  `**Reason:** ${data.reason}\n\n` +
                  `**Description:**\n${description}\n\n` +
                  `---\n` +
                  `*A staff member will be with you shortly. Please be patient.*`
              )
            )
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `> **Ticket ID:** ${ticketChannel.id}\n` +
                  `> **Created:** <t:${Math.floor(Date.now() / 1000)}:R>`
              )
            )
            .addActionRowComponents(
              new ActionRowBuilder().addComponents(selectMenu)
            );

          await ticketChannel.send({
            components: [ticketContainer],
            flags: MessageFlags.IsComponentsV2,
          });
          await interaction.editReply(
            cv2Message(`✅ Ticket created: ${ticketChannel}`)
          );
          const logChannel = interaction.guild.channels.cache.get(
            CONFIG.LOG_CHANNEL_ID
          );
          if (logChannel) {
            const logContainer = new ContainerBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## 🎫 Ticket Created\n` +
                    `**User:** <@${interaction.user.id}>\n` +
                    `**Reason:** ${data.reason}\n` +
                    `**Channel:** ${ticketChannel}`
                )
              );

            await logChannel.send({
              components: [logContainer],
              flags: MessageFlags.IsComponentsV2,
            });
          }
        } catch (err) {
          console.error("[TICKET] Error creating ticket:", err);
          await interaction.editReply(
            cv2Message("❌ Failed to create ticket. Please contact staff.")
          );
        }
      }
      return;
    }
    if (interaction.isButton()) {
      if (interaction.customId === "confirm_close") {
        await interaction.deferReply();

        const channel = interaction.channel;
        const messages = await channel.messages.fetch({ limit: 100 });
        const sorted = messages.sort(
          (a, b) => a.createdTimestamp - b.createdTimestamp
        );
        let messageRows = "";
        for (const [, msg] of sorted) {
          const avatar = msg.author.displayAvatarURL({ extension: "png", size: 64 });
          const time = `<t:${Math.floor(msg.createdTimestamp / 1000)}:F>`;
          const content = msg.content
            ? msg.content.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")
            : "<em>No text content</em>";
          const attachments = msg.attachments.size > 0
            ? `<div class="attachments">${msg.attachments.map(a => `<a href="${a.url}" target="_blank">${a.name}</a>`).join(", ")}</div>`
            : "";

          messageRows += `
            <div class="message">
              <img class="avatar" src="${avatar}" alt="${msg.author.tag}">
              <div class="body">
                <div class="header">
                  <span class="username">${msg.author.tag}</span>
                  <span class="time">${time}</span>
                </div>
                <div class="content">${content}${attachments}</div>
              </div>
            </div>`;
        }

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Transcript - ${channel.name}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, sans-serif; background: #2c2f33; color: #dcddde; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; }
    .header { background: #23272a; border-radius: 8px; padding: 20px; margin-bottom: 20px; text-align: center; }
    .header h1 { color: #5865f2; font-size: 24px; margin-bottom: 8px; }
    .header p { color: #8e9297; font-size: 14px; }
    .meta { display: flex; justify-content: space-between; background: #2f3136; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-size: 13px; color: #8e9297; }
    .message { display: flex; padding: 8px 0; border-bottom: 1px solid #2f3136; }
    .message:hover { background: #2f313644; border-radius: 4px; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; margin-right: 12px; flex-shrink: 0; }
    .body { flex: 1; min-width: 0; }
    .header { text-align: left; background: none; padding: 0; margin-bottom: 4px; display: flex; align-items: baseline; gap: 8px; }
    .username { color: #5865f2; font-weight: 600; font-size: 15px; }
    .time { color: #72767d; font-size: 12px; }
    .content { color: #dcddde; font-size: 14px; line-height: 1.4; word-wrap: break-word; }
    .attachments { margin-top: 6px; }
    .attachments a { color: #00aff4; text-decoration: none; }
    .attachments a:hover { text-decoration: underline; }
    .footer { text-align: center; color: #72767d; font-size: 12px; margin-top: 20px; padding: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Transcript — #${channel.name}</h1>
      <p>Ticket Transcript</p>
    </div>
    <div class="meta">
      <span>Channel: #${channel.name}</span>
      <span>Closed by: ${interaction.user.tag}</span>
      <span>Date: ${new Date().toISOString()}</span>
    </div>
    ${messageRows}
    <div class="footer">Generated by  Ticket  Bot • ${new Date().toISOString()}</div>
  </div>
</body>
</html>`;

        const buffer = Buffer.from(html, "utf-8");
        const attachment = new AttachmentBuilder(buffer, {
          name: `transcript-${channel.name}.html`,
        });
        const transcriptChannel = interaction.guild.channels.cache.get(
          CONFIG.TRANSCRIPT_CHANNEL_ID
        );
        if (transcriptChannel) {
          const transcriptContainer = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## 📄 Ticket Transcript\n` +
                  `**Channel:** #${channel.name}\n` +
                  `**Closed by:** <@${interaction.user.id}>\n` +
                  `**Messages:** ${sorted.size}`
              )
            );

          await transcriptChannel.send({
            components: [transcriptContainer],
            files: [attachment],
            flags: MessageFlags.IsComponentsV2,
          });
        }
        const logChannel = interaction.guild.channels.cache.get(
          CONFIG.LOG_CHANNEL_ID
        );
        if (logChannel) {
          const logContainer = new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## 🔒 Ticket Closed\n` +
                  `**Closed by:** <@${interaction.user.id}>\n` +
                  `**Channel:** ${channel.name}`
              )
            );

          await logChannel.send({
            components: [logContainer],
            flags: MessageFlags.IsComponentsV2,
          });
        }

        await interaction.editReply(
          cv2Message("🔒 Ticket closed. Channel will be deleted in 5 seconds.")
        );
        setTimeout(() => {
          channel.delete().catch(() => {});
        }, 5000);
      }

      if (interaction.customId === "cancel_close") {
        await interaction.reply(
          cv2Message("❌ Close cancelled.", MessageFlags.Ephemeral)
        );
      }
    }
  },
};
