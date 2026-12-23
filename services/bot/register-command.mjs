// Register only /message. POST upserts this command without overwriting any others.
const { DISCORD_CLIENT_ID, DISCORD_BOT_TOKEN } = process.env
if (!/^\d{15,25}$/.test(DISCORD_CLIENT_ID ?? '') || !DISCORD_BOT_TOKEN) {
  console.error('Set DISCORD_CLIENT_ID and DISCORD_BOT_TOKEN before registering the command.')
  process.exit(1)
}

const command = {
  type: 1,
  name: 'message',
  description: 'Send a private message to Reokiy about your commission.',
  integration_types: [0], // guild-installed app
  contexts: [1], // direct messages with this bot only
  options: [
    { type: 3, name: 'text', description: 'Your message', max_length: 2000 },
    { type: 4, name: 'order', description: 'Order number (only needed if you have several open commissions)', min_value: 1 },
    { type: 11, name: 'image', description: 'Optional image to send with your message' },
  ],
}

try {
  const response = await fetch(`https://discord.com/api/v10/applications/${DISCORD_CLIENT_ID}/commands`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { authorization: `Bot ${DISCORD_BOT_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(command),
  })
  if (!response.ok) throw new Error(`Discord returned HTTP ${response.status}`)
  console.log('Registered /message for direct messages with the bot.')
} catch (error) {
  console.error('Command registration failed:', error instanceof Error ? error.message : 'unknown error')
  process.exitCode = 1
}
