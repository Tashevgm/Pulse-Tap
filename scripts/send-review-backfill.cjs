const fs = require('node:fs');
const crypto = require('node:crypto');
const ts = require('typescript');
require('@next/env').loadEnvConfig(process.cwd());
const { createClient } = require('@supabase/supabase-js');
const { Resend } = require('resend');
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const campaign = 'review-backfill-2026-11-18';
const reportPath = `.vercel/${campaign}.json`;
const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : { campaign, accepted: [], failed: [] };
const emailModule = {};
class CampaignResend extends Resend {
  constructor(key) {
    super(key);
    const send = this.emails.send.bind(this.emails);
    this.emails.send = (payload) => send(payload, { idempotencyKey: `${campaign}/${crypto.createHash('sha256').update(String(payload.to).toLowerCase()).digest('hex')}` });
  }
}
new Function('require', 'exports', ts.transpileModule(fs.readFileSync('lib/email.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(name => name === 'resend' ? { Resend: CampaignResend } : require(name), emailModule);
async function rows(table, columns) {
  const all = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from(table).select(columns).order('id').range(offset, offset + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}
(async () => {
  const cards = await rows('cards', 'id,label,owner_profile_id,taps,activated_at,amazon_review_request_email_sent_at');
  const profiles = await rows('profiles', 'id,auth_user_id');
  const users = new Map();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    data.users.forEach(user => users.set(user.id, user));
    if (!data.nextPage) break;
  }
  const profileMap = new Map(profiles.map(p => [p.id, p]));
  const recipients = new Map();
  const cutoff = Date.now() - 7 * 86400000;
  let eligibleCards = 0, ineligibleAccountCards = 0, previouslyMarkedCards = 0;
  for (const card of cards) {
    if (!card.owner_profile_id || card.taps <= 5 || !card.activated_at || new Date(card.activated_at).getTime() >= cutoff) continue;
    const user = users.get(profileMap.get(card.owner_profile_id)?.auth_user_id);
    if (!user?.email || !(user.email_confirmed_at || user.confirmed_at)) { ineligibleAccountCards++; continue; }
    eligibleCards++;
    if (card.amazon_review_request_email_sent_at) previouslyMarkedCards++;
    const key = user.email.trim().toLowerCase();
    if (!recipients.has(key)) recipients.set(key, { userId: user.id, email: user.email, cards: [] });
    recipients.get(key).cards.push(card);
  }
  console.log(JSON.stringify({ eligibleCards, uniqueRecipients: recipients.size, previouslyMarkedCardsIncluded: previouslyMarkedCards, ineligibleAccountCards, sending: process.argv.includes('--send') }));
  if (!process.argv.includes('--send')) return;
  const accepted = new Set(report.accepted.map(x => x.userId));
  for (const recipient of recipients.values()) {
    if (accepted.has(recipient.userId)) continue;
    const result = await emailModule.sendAmazonReviewRequestEmail({ to: recipient.email, cardLabel: recipient.cards[0].label }).catch(error => ({ error: { message: error.message } }));
    if (result.error || !result.data?.id) {
      report.failed.push({ userId: recipient.userId, message: result.error?.message || 'No provider message ID' });
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(JSON.stringify({ stopped: true, accepted: report.accepted.length, error: report.failed.at(-1).message }));
      process.exitCode = 1;
      return;
    }
    report.accepted.push({ userId: recipient.userId, messageId: result.data.id, acceptedAt: new Date().toISOString(), cardIds: recipient.cards.map(c => c.id) });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    const { error } = await db.from('cards').update({ amazon_review_request_email_sent_at: new Date().toISOString() }).in('id', recipient.cards.map(c => c.id));
    if (error) { console.log('Database marker update failed after provider accepted message'); throw error; }
    if (report.accepted.length % 10 === 0) console.log(JSON.stringify({ accepted: report.accepted.length, total: recipients.size }));
    await new Promise(resolve => setTimeout(resolve, 650));
  }
  console.log(JSON.stringify({ complete: true, accepted: report.accepted.length, total: recipients.size }));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
