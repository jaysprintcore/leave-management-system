import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(5000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string().url(),
    SHADOW_DATABASE_URL: z.string().url().optional(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    PUBLIC_BASE_URL: z.string().url().optional(),
    PROFILE_PICTURE_MAX_MB: z.coerce.number().positive().default(2),
    WHITE_LIST_URLS: z
      .string()
      .transform(value => value.split(',').map(url => url.trim()))
      .refine(urls => urls.every(url => z.string().url().safeParse(url).success), {
        message: 'Each value in WHITE_LIST_URLS must be a valid URL',
      }),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    SMTP_OAUTH_CLIENT_ID: z.string().min(1).optional(),
    SMTP_OAUTH_CLIENT_SECRET: z.string().min(1).optional(),
    SMTP_OAUTH_REFRESH_TOKEN: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(1).optional(),
    FRONTEND_URL: z.string().url().optional(),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).default(30),
  })
  .superRefine((config, ctx) => {
    const oauthSettings = [
      config.SMTP_OAUTH_CLIENT_ID,
      config.SMTP_OAUTH_CLIENT_SECRET,
      config.SMTP_OAUTH_REFRESH_TOKEN,
    ];
    const hasAnyOAuthSetting = oauthSettings.some(Boolean);
    const hasCompleteOAuthSettings = oauthSettings.every(Boolean);

    if (hasAnyOAuthSetting && !hasCompleteOAuthSettings) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_OAUTH_CLIENT_ID'],
        message:
          'SMTP_OAUTH_CLIENT_ID, SMTP_OAUTH_CLIENT_SECRET, and SMTP_OAUTH_REFRESH_TOKEN must be configured together',
      });
    }

    if (config.NODE_ENV !== 'production') {
      return;
    }

    if (!config.PUBLIC_BASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['PUBLIC_BASE_URL'],
        message: 'PUBLIC_BASE_URL is required in production',
      });
    }

    const requiredSmtpSettings = [
      'SMTP_HOST',
      'SMTP_PORT',
      'SMTP_USER',
      'MAIL_FROM',
      'FRONTEND_URL',
    ] as const;

    for (const setting of requiredSmtpSettings) {
      if (!config[setting]) {
        ctx.addIssue({
          code: 'custom',
          path: [setting],
          message: `${setting} is required in production`,
        });
      }
    }

    if (!config.SMTP_PASS && !hasCompleteOAuthSettings) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_PASS'],
        message: 'Configure SMTP_PASS or all SMTP OAuth2 settings for production email delivery',
      });
    }
  });

export type EnvVars = Omit<z.infer<typeof envSchema>, 'PUBLIC_BASE_URL'> & {
  PUBLIC_BASE_URL: string;
};
