import { connect, type TLSSocket } from "node:tls";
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
      // Workers routes outbound TLS by hostname. Let the runtime resolve the host
      // instead of asking Nodemailer to open a connection to a DNS result.
      getSocket:
        port === 465
          ? (
              _options: unknown,
              done: (error: Error | null, result: { connection: TLSSocket; secured: true } | false) => void,
            ) => {
              const socket = connect({ host, port, servername: host });
              const timeout = setTimeout(() => socket.destroy(new Error("SMTP connection timed out")), 8000);
              const failed = (error: Error) => {
                clearTimeout(timeout);
                socket.off("secureConnect", ready);
                done(error, false);
              };
              const ready = () => {
                clearTimeout(timeout);
                socket.off("error", failed);
                done(null, { connection: socket, secured: true });
              };
              socket.once("error", failed);
              socket.once("secureConnect", ready);
            }
          : undefined,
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
      subject: "Your Al Rawda password verification code",
      text: `Your Al Rawda password verification code is ${code}. It expires in 10 minutes. Never share this code. If you didn't request it, ignore this email.`,
    });
  };
}
