/**
 * @arquivo  apps/web/src/lib/auth/mail.ts
 * @resumo   Entrega e-mails locais de autenticação ao Mailpit por SMTP.
 * @porque   Reset de senha precisa ser exercitado ponta a ponta sem provedor externo.
 * @modulo   M6 Formulários e segurança
 */
import nodemailer from 'nodemailer';

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'localhost',
  port: Number(process.env.SMTP_PORT ?? '1025'),
  secure: false,
});

export async function sendPasswordResetEmail(input: {
  readonly email: string;
  readonly name: string;
  readonly url: string;
}): Promise<void> {
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? 'Pulse Local <no-reply@pulse.local>',
    to: input.email,
    subject: 'Redefina sua senha do Pulse',
    text: `Olá, ${input.name}. Para redefinir sua senha, abra este link: ${input.url}`,
    html: `<p>Olá, ${input.name}.</p><p><a href="${input.url}">Redefinir minha senha</a></p><p>Se você não solicitou a troca, ignore esta mensagem.</p>`,
  });
}

export async function sendPriceAlertEmail(input: {
  readonly email: string;
  readonly symbol: string;
  readonly condition: string;
  readonly threshold: number;
  readonly priceUsd: number;
}): Promise<void> {
  const threshold = input.threshold.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const price = input.priceUsd.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? 'Pulse Local <no-reply@pulse.local>',
    to: input.email,
    subject: `Pulse: ${input.symbol} cruzou seu limite`,
    text: `${input.symbol} está em ${price}. Condição ${input.condition}, limite ${threshold}.`,
    html: `<p><strong>${input.symbol}</strong> está em ${price}.</p><p>Condição: ${input.condition}; limite: ${threshold}.</p><p>Não é recomendação financeira.</p>`,
  });
}
