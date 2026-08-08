const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  MessageFlags,
} = require("discord.js");
const CONFIG = require("../config");
function buildPanelComponents() {
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("ticket_reason_select")
    .setPlaceholder("Choose a reason to open a ticket...")
    .addOptions(
      CONFIG.TICKET_REASONS.map((reason) => ({
        label: reason.label,
        value: reason.value,
        emoji: reason.emoji,
        description: `Open a ticket for ${reason.label.toLowerCase()}`,
      }))
    );

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${CONFIG.TICKET_TITLE}\n` +
          `${CONFIG.TICKET_DESCRIPTION}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        // you can add a description here if needed, or leave it empty
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `*Select a category below to open a ticket:*`
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(selectMenu)
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  };
}

module.exports = { buildPanelComponents };
