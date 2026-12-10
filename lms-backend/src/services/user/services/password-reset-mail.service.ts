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
      subject: 'Reset your PeopleFlow password',
      text: [
        `Hello ${input.fullName},`,
        '',
        'We received a request to reset your PeopleFlow password.',
        'Use the link below to choose a new password:',
        input.resetLink,
        '',
        `This link expires in ${expiryText}.`,
        'If you did not request this, you can safely ignore this email. Your password will not change.',
      ].join('\n'),
      html: `<!doctype html>
        <html lang="en">
          <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
            <div style="display:none;max-height:0;overflow:hidden;opacity:0">
              Reset your PeopleFlow password. This link expires in ${expiryText}.
            </div>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:40px 16px">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px">
                    <tr>
                      <td style="padding:32px 36px 12px">
                        <table role="presentation" cellspacing="0" cellpadding="0">
                          <tr>
                            <td align="center" width="40" height="40" style="width:40px;height:40px;border-radius:12px;background-color:#0ea5e9;color:#0f172a;font-size:22px;font-weight:bold">P</td>
                            <td style="padding-left:12px;color:#0f172a;font-size:20px;font-weight:bold">PeopleFlow</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:20px 36px 36px">
                        <h1 style="margin:0 0 16px;font-size:26px;line-height:1.3;color:#0f172a">Reset your password</h1>
                        <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#334155">Hello ${safeName},</p>
                        <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#334155">We received a request to reset the password for your PeopleFlow account. Use the button below to choose a new password.</p>
                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px">
                          <tr>
                            <td align="center" style="border-radius:10px;background-color:#0ea5e9">
                              <a href="${safeLink}" style="display:inline-block;padding:14px 24px;border:1px solid #0ea5e9;border-radius:10px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">Reset password</a>
                            </td>
                          </tr>
                        </table>
                        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#475569">This link expires in <strong>${expiryText}</strong>.</p>
                        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569">If you did not request a password reset, you can safely ignore this email. Your password will not change.</p>
                        <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#64748b">If the button does not work, copy and paste this link into your browser:</p>
                        <p style="margin:0;word-break:break-all;font-size:13px;line-height:1.5"><a href="${safeLink}" style="color:#0284c7">${safeLink}</a></p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:18px 36px;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:1.5">
                        PeopleFlow · Leave management
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>`,
    });
  }
}
