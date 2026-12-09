import nodemailer from 'nodemailer';

import { env } from '../../../common/config/env-config';

interface PasswordResetEmail {
  email: string;
  fullName: string;
  resetLink: string;
  expiresInMinutes: number;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export class PasswordResetMailService {
  async sendPasswordResetEmail(input: PasswordResetEmail): Promise<void> {
    const oauth2Configured = Boolean(
      env.SMTP_OAUTH_CLIENT_ID && env.SMTP_OAUTH_CLIENT_SECRET && env.SMTP_OAUTH_REFRESH_TOKEN,
    );
    const smtpConfigured = Boolean(
      env.SMTP_HOST &&
      env.SMTP_PORT &&
      env.SMTP_USER &&
      env.MAIL_FROM &&
      (oauth2Configured || env.SMTP_PASS),
    );

    if (!smtpConfigured) {
      if (env.NODE_ENV === 'development') {
        console.info(`Password reset link for ${input.email}: ${input.resetLink}`);
        return;
      }

      throw new Error('SMTP is not configured for password reset email delivery');
    }

    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: oauth2Configured
        ? {
            type: 'OAuth2',
            user: env.SMTP_USER,
            clientId: env.SMTP_OAUTH_CLIENT_ID,
            clientSecret: env.SMTP_OAUTH_CLIENT_SECRET,
            refreshToken: env.SMTP_OAUTH_REFRESH_TOKEN,
          }
        : {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          },
    });

    const safeName = escapeHtml(input.fullName);
    const safeLink = escapeHtml(input.resetLink);
    const expiryText = `${input.expiresInMinutes} minutes`;

    await transporter.sendMail({
      from: env.MAIL_FROM,
      to: input.email,
      subject: 'Reset your LMS password',
      text: [
        `Hello ${input.fullName},`,
        '',
        'Use the link below to reset your Leave Management System password:',
        input.resetLink,
        '',
        `This link expires in ${expiryText}.`,
        'If you did not request this, ignore this email.',
      ].join('\n'),
      html: `<p>Hello ${safeName},</p>
        <p>Use the link below to reset your Leave Management System password:</p>
        <p><a href="${safeLink}" style="display:inline-block;padding:12px 20px;background:#0f766e;color:#ffffff;text-decoration:none;border-radius:6px">Reset password</a></p>
        <p>This link expires in ${expiryText}.</p>
        <p>If you did not request this, ignore this email.</p>`,
    });
  }
}
