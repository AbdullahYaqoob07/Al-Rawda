import mailer from "nodemailer";

export type MailSettings = Partial<Record<"SMTP_HOST" | "SMTP_PORT" | "SMTP_USER" | "SMTP_PASSWORD" | "SMTP_FROM", string>>;

export function smtp(env: MailSettings) {
  const port = Number(env.SMTP_PORT || 465);
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from } = env;
  if (!host || !user || !pass || !from || ![465, 587].includes(port)) return null;
  return async (to: string, code: string) => {
    const transport = mailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: true,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    await transport.sendMail({
      from: { name: "Al Rawda", address: from },
      to,
      subject: "Your Al Rawda sign-in code",
      text: `Your Al Rawda sign-in code is ${code}. It expires in 10 minutes. Never share this code. If you didn't request it, ignore this email.`,
    });
  };
}
