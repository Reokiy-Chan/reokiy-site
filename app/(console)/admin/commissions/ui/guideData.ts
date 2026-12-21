// The book: one page per job, in the order you do them. Each image is a real capture of this room with the numbers drawn on it
// (tools/guide-shots.mjs makes them again if the room changes: `node tools/testenv.mjs reset`, then `node tools/guide-shots.mjs`).
/** where a page can take you: the belt, or a room behind «shop settings» */
export type Tab = 'line' | 'waiting' | 'prices' | 'rules' | 'content' | 'show' | 'promos' | 'watch' | 'past'
export type Page = { id: string; part: string; title: string; lead: string; steps: string[]; tip?: string; go?: { tab: Tab; label: string } }

export const PAGES: Page[] = [
  { id: 'room', part: 'start here', title: 'The workshop at a glance', lead: 'Every order rides a belt through five machines. You only do one thing at a time, and it is always already on the bench.',
    steps: ['The five machines: the five things there are to do with an order.', 'A paper ticket is waiting for you. A number means there are more: press it to see them all.', 'These small ones wait for the client. They come back by themselves.', 'The bench: what they asked for, the one thing to do now, and the chat.', 'Opens and closes the shop to new orders.'],
    tip: 'Do what is on the bench, press the pink button, and the next one arrives.', go: { tab: 'line', label: 'go to the belt' } },
  { id: 'price', part: 'each order', title: '1 · Price', lead: 'Only for the types without a fixed price. The others skip this machine.',
    steps: ['What they picked already adds up to this. Change it if it is more work.', 'They get it on Discord and accept it or say no.'] },
  { id: 'pay', part: 'each order', title: '2 · Half up front', lead: 'They pay you outside the site. Here you only say that it arrived.',
    steps: ['How they paid (optional).', 'Press it when you see the money in your account, never before.', 'Nothing there yet? This asks them to check.'],
    tip: 'If they paid without telling the site, open their small ticket and press «it arrived already».' },
  { id: 'preview', part: 'each order', title: '3 · Make & show', lead: 'Work on it, then show them how it looks.',
    steps: ['Drop up to 6 pictures here, 4 MB each. They get a small version with your mark.', 'If they ask for changes, the ticket comes back to this machine with what they want in the chat.'] },
  { id: 'deliver', part: 'each order', title: '4 · The rest, and deliver', lead: 'Once they like it they pay the other half, you confirm it like the first one, and send the files.',
    steps: ['Paste the link to the files (Drive, Mega…), or attach a small one.', 'They get a code that opens it once. That finishes the order.'] },
  { id: 'talk', part: 'each order', title: 'Talk to them', lead: 'The chat is always on the right. It reaches them on Discord and on their order page.',
    steps: ['Everything you both said.', 'Write here. A pink small ticket on the belt means someone wrote to you.'] },
  { id: 'more', part: 'each order', title: 'Rare things', lead: 'What you almost never need lives under «more» on the paper.',
    steps: ['Change a total, keep a private note, correct the status, cancel the order or ban someone.'] },
  { id: 'door', part: 'the shop', title: 'Shop settings', lead: 'Everything you set up once is behind one door.',
    steps: ['Pick one. «back to work» returns to the belt.', 'Orders you already finished are here too.'],
    go: { tab: 'prices', label: 'go to prices' } },
  { id: 'prices', part: 'the shop', title: 'Prices', lead: 'What each type of commission costs.',
    steps: ['Press «edit» on a type to change its name, time, price and extras.'], tip: 'Remember to press «save» on each block.',
    go: { tab: 'prices', label: 'go to prices' } },
  { id: 'shop', part: 'the shop', title: 'Slots & payments', lead: 'What you touch when your availability changes.',
    steps: ['How many orders you take at once, and how many one client can have.', 'When ticked, the shop closes by itself when every slot is taken.'],
    go: { tab: 'rules', label: 'go to slots & payments' } },
  { id: 'watch', part: 'extras', title: 'Social alerts', lead: 'The bot posts in a Discord channel when you post, and can DM you to put the link on X.',
    steps: ['Write your Discord id (profile → copy user id) for the reminders.', 'Tick the network, write the account and the channel id (right click the channel → copy id).', 'Tick «remind me» if you want the bot to DM you so you post it on X.', 'Press «save», then «send a test»: a message should reach you within a minute.'],
    tip: 'The bot needs permission to view and write in that channel. X only works with an RSS address.',
    go: { tab: 'watch', label: 'go to social alerts' } },
]
