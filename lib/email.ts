import nodemailer from 'nodemailer'

const EMAIL_TIMEOUT_MS = 10_000

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD)
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  const user = process.env.SMTP_USER
  const password = process.env.SMTP_PASSWORD
  if (!user || !password) throw new Error('SMTP_USER and SMTP_PASSWORD must be configured.')

  const port = Number(process.env.SMTP_PORT ?? 465)
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error('SMTP_PORT must be a valid port number.')

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'mail.privateemail.com',
    port,
    secure: port === 465,
    auth: { user, pass: password },
    connectionTimeout: EMAIL_TIMEOUT_MS,
    greetingTimeout: EMAIL_TIMEOUT_MS,
    socketTimeout: EMAIL_TIMEOUT_MS,
  })

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? `Bounty Hunters <${user}>`,
    to,
    subject: 'Bounty Hunters — réinitialisation de votre mot de passe',
    text: `Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 30 minutes) : ${resetUrl}`,
    html: `<p>Vous avez demandé à réinitialiser votre mot de passe Bounty Hunters.</p><p><a href="${resetUrl}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 30 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>`,
  })
}
