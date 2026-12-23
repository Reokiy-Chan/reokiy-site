import type { ShopConfig } from './types'

export const COMMISSION_CONTENT_VERSION = 1

export const COMMISSION_TERMS = `## commissions I accept

- I primarily work on BOOTH avatars for VRChat PC using Unity. I accept custom avatar edits, photo sets and video commissions within the scope we agree on.
- I do not accept furry avatars, Gumroad base models, loli, shota or childlike avatars. Characters must be clearly adult, even for SFW commissions.
- I work in Unity. Custom sculpting, mesh creation or other Blender-dependent work is outside my usual service. Ask before ordering if your idea requires a feature outside the agreed setup.
- You must be 18 or older. All requests and references must comply with the applicable VRChat rules, asset licenses and law. Treat me and other participants with respect; harassment, illegal material, unauthorized assets and malicious avatar features are prohibited.
- I review each request before accepting it. Submission alone does not reserve a confirmed production slot.

## BOOTH models and assets

- Provide the official BOOTH links for the base and any clothing, hair, textures, systems or paid dependencies you want. Let me know which assets you already own.
- You and I must obtain the permissions or separate purchases required by each original creator. The commission fee covers agreed work and any expressly included asset costs; the third-party products remain subject to their own licenses.
- I may request redacted purchase evidence or permission when needed. Please never provide your account credentials or payment details. An unauthorized archive, ripped or leaked asset will not be used.
- Any additional purchases, required permissions or replacements must be agreed before work proceeds. BOOTH prices and availability may change.

## quotes and payments

- Custom avatars are quoted individually after review of the requested features, base, dependencies, license and scope. The final accepted quote includes the agreed costs.
- Pay 50% up front to confirm the order and the remaining 50% before final delivery. Payment methods and amounts are listed in the order. I will confirm payments before proceeding to the relevant stage.
- If you request changes outside the accepted scope, we will agree the additional cost and revised timing before doing that work.
- Keep payment confirmations and use the order chat to resolve questions about payment, scope or the agreed deliverable.

## deadlines and communication

- Plan for approximately 10 days for a PC avatar commission after the deposit is confirmed and the required assets and information are ready. More complex orders may require a longer agreed timeframe.
- Photo and video turnaround depends on the agreed shoot, edits and queue. Check the estimate for your order and tell me about any important date before accepting the quote.
- Delays can occur when information, permissions, payment, feedback or assets are missing. I will communicate significant changes affecting the agreed schedule. Priority extras affect the queue position as agreed.
- Use the commission order chat or Discord to discuss progress. Allow reasonable time for replies and confirmation of changes.

## previews and changes

- Review previews carefully and send your feedback in the order chat. Two rounds of revisions within the original agreed scope are included.
- Additional revisions, a different base, a redesign, or new features may require a separate quote. Report missing agreed features or technical defects so I can investigate them.
- Previews are provided for review. Keep any watermarks intact and do not distribute the preview files without permission.

## cancelling and refunds

- Before paying, you can cancel an unconfirmed request through the order page. After payment, please contact me through the order chat.
- My policy is to offer no discretionary refunds for voluntary cancellation or a change of mind after payment, to the extent allowed by applicable law. Mandatory consumer rights remain available.
- If I cannot finish the agreed work, I will contact you about the undelivered portion and the appropriate remedy. Defects or significant differences from the agreed commission can be reported through the order chat.
- Customers may have statutory withdrawal rights under German and EU consumer law, including a 14-day withdrawal period for qualifying distance contracts. If work starts earlier at your express request, the relevant statutory conditions apply. An order or deposit alone does not waive mandatory rights. Please contact me through the order chat or the business contact details published on the site to raise a withdrawal or remedy request.
- See the German Civil Code [§ 312g](https://www.gesetze-im-internet.de/bgb/__312g.html) and [§ 356](https://www.gesetze-im-internet.de/bgb/__356.html) for the applicable withdrawal rules.

## delivery and upload

- PC avatar commissions include the agreed Unity project and permitted files or setup instructions. When a third-party license restricts transfer, I will explain which legitimately obtained assets or dependencies you must import yourself.
- I offer guided upload assistance for your own VRChat account. You remain in control of your account and sign in yourself. Never share passwords, session tokens or authentication codes. See the [VRChat community guidelines](https://hello.vrchat.com/community-guidelines).
- Quest/Android conversion and Blender work are outside the standard avatar service. Confirm the required PC features, platform and project dependencies in the quote.
- Final files are delivered through the agreed method after payment is confirmed. Keep a secure backup and report inaccessible files or missing agreed features.

## photos, videos and portfolio

- Photo and video commissions specify the agreed format, quantity or duration, and usage. All participants must consent to the recording and intended publication. Third-party material must be licensed for the intended purpose.
- The selected gallery setting determines whether and when I may show the completed work in my portfolio. I respect a private or delayed gallery agreement.
- You are responsible for the rights needed to publish or monetize the commissioned material. The separate model license below applies to avatar commissions.

## communication and rules

- Keep commission messages and agreements accessible through the order thread. Respect the [VRChat Terms of Service](https://hello.vrchat.com/legal), [community guidelines](https://hello.vrchat.com/community-guidelines) and original asset license requirements.
- The accepted quote and recorded written agreements define your individual commission. These terms apply to new requests. Rights already agreed for earlier orders remain governed by their original terms and applicable law.`

export const COMMISSION_MODEL_LICENSE = `## model license

- **Personal** Private use of the avatar on your own VRChat account, including spending time with friends. Publicly published content requires the Commercial license.
- **Commercial** Use the commissioned avatar in public-facing content, including photos, videos, streams, monetized or sponsored content, as agreed in the commission. The original asset licenses must permit the intended use.
- Both licenses apply to the individual commissioned avatar and remain subject to the original asset permissions.

## editing and sharing

- You may make personal edits to your own delivered project within the permissions granted by its underlying asset creators.
- Public avatar uploads, cloning, resale, redistribution, sharing the project and transferring its files to another editor require permission from Reokiy and the relevant asset creators. Buying a commission does not transfer copyright or grant the right to redistribute source files or third-party components.
- The underlying BOOTH model and additional assets retain their original licenses. If a separate commercial permission or purchase is required, obtain it before the relevant use.
- Reokiy does not require public credit for her edits. Attribution and license notices required by original asset creators must still be respected.
- Previously agreed Creator licenses retain their agreed permissions. New avatar commissions use Personal or Commercial.`

export const COMMISSION_FAQ: ShopConfig['faq'] = [
  { q: 'What models do you work with?', a: 'I primarily edit BOOTH avatars for VRChat PC in Unity. I do not accept furry avatars, Gumroad base models, loli, shota or childlike avatars.', keys: ['booth', 'model', 'avatar', 'gumroad', 'furry', 'loli', 'unity', 'blender'] },
  { q: 'Do you make Quest avatars?', a: 'I currently work on PC avatars. Quest and Android conversions are outside the standard service.', keys: ['quest', 'android', 'mobile', 'pc', 'platform'] },
  { q: 'How long does an avatar commission take?', a: 'Plan for about 10 days after your deposit is confirmed and the required information and assets are ready. More complex work may have a different agreed timeframe.', keys: ['when', 'time', 'deadline', 'days', 'schedule', 'delivery'] },
  { q: 'How do I pay for my commission?', a: 'The accepted quote is split into a 50% deposit and a 50% final payment before delivery. The order page lists the available payment methods and exact amounts.', keys: ['pay', 'payment', 'deposit', 'price', 'quote', 'balance'] },
  { q: 'Can I cancel or get a refund?', a: 'Before payment, cancel through your order page. After payment, contact me through the order chat. Voluntary cancellations have no discretionary refunds where permitted by law; mandatory consumer rights still apply.', keys: ['cancel', 'cancellation', 'refund', 'withdrawal', 'money'] },
  { q: 'How many changes are included?', a: 'Two rounds of changes within the original agreed scope are included. New features, major redesigns and additional revision rounds may be quoted separately.', keys: ['revision', 'revisions', 'changes', 'edit', 'preview'] },
  { q: 'What files do I receive?', a: 'You receive the agreed Unity project and permitted files or setup instructions. Some third-party assets must be imported from your own licensed copies.', keys: ['files', 'unitypackage', 'project', 'download', 'delivery'] },
  { q: 'Can you help me upload my avatar?', a: 'Yes, I offer guided PC avatar upload assistance. You remain signed in to your own VRChat account and keep control of your credentials.', keys: ['upload', 'account', 'help', 'setup', 'vrchat'] },
  { q: 'Which model license should I select?', a: 'Personal covers private use around friends. Choose Commercial for any public-facing content, including streams, videos, social posts or monetized content. Third-party licenses must also permit that use.', keys: ['license', 'personal', 'commercial', 'content', 'stream', 'monetize'] },
  { q: 'Can I edit, share or resell the project?', a: 'You may personally edit your own licensed project. Public avatar uploads, cloning, sharing, resale and transferring files to another editor require the relevant permissions from me and original asset creators.', keys: ['edit', 'share', 'resell', 'cloning', 'public', 'transfer', 'source'] },
  { q: 'Do I have to credit Reokiy?', a: 'I do not require credit for my avatar edits. Keep any attribution and license notices required by the original asset creators.', keys: ['credit', 'attribution', 'creator'] },
  { q: 'Can I still order photos or videos?', a: 'Yes. Photo sets and video commissions are available. Confirm your preferred format, quantity or duration, and intended use in the order.', keys: ['photo', 'photos', 'video', 'videos', 'shoot', 'recording'] },
  { q: 'Can I keep my commission private?', a: 'Yes. Select the gallery preference that suits you during the order. The agreed setting controls whether and when I may show your work in my portfolio.', keys: ['private', 'gallery', 'portfolio', 'privacy', 'post'] },
]
