// Sends email through an SMTP server (Gmail by default) using Workers TCP sockets.
// Secrets: SMTP_USER (the Gmail address) and SMTP_PASS (a Google "app password").
// Optional vars: SMTP_HOST (smtp.gmail.com), SMTP_PORT (465 = TLS, 587 = STARTTLS),
// MAIL_FROM_NAME ("RSA Connect"). SMTP_SECURE="off" is only for local testing.
import { connect } from "cloudflare:sockets";

export const mailConfigured = (env) => !!(env.SMTP_USER && env.SMTP_PASS);

const b64 = (s) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const encodeHeader = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const cleanHeader = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim();

export async function sendMail(env, { to, subject, text }) {
  if (!mailConfigured(env)) throw new Error("Email is not set up.");
  const host = env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(env.SMTP_PORT) || 465;
  const plain = env.SMTP_SECURE === "off";
  const from = cleanHeader(env.SMTP_USER);
  to = cleanHeader(to);
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(to)) throw new Error("Invalid recipient.");

  let socket = connect({ hostname: host, port }, { secureTransport: plain ? "off" : port === 465 ? "on" : "starttls", allowHalfOpen: false });
  const enc = new TextEncoder();
  let reader = socket.readable.getReader();
  let writer = socket.writable.getWriter();
  let buffer = "";
  const dec = new TextDecoder();

  // Reads one (possibly multi-line) SMTP reply and checks its code.
  const reply = async (expect) => {
    for (;;) {
      const lines = buffer.split("\r\n");
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i])) {
          buffer = lines.slice(i + 1).join("\r\n");
          const code = Number(lines[i].slice(0, 3));
          if (!expect.includes(code)) throw new Error(`SMTP ${lines[i].slice(0, 200)}`);
          return lines.slice(0, i + 1).join("\n");
        }
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("SMTP connection closed.");
      buffer += dec.decode(value, { stream: true });
    }
  };
  const send = (line) => writer.write(enc.encode(line + "\r\n"));
  const cmd = async (line, expect) => { await send(line); return reply(expect); };

  try {
    await reply([220]);
    let ehlo = await cmd("EHLO rsa-connect", [250]);
    if (!plain && port !== 465) {
      if (!/STARTTLS/i.test(ehlo)) throw new Error("SMTP server does not offer STARTTLS.");
      await cmd("STARTTLS", [220]);
      reader.releaseLock();
      writer.releaseLock();
      socket = socket.startTls();
      reader = socket.readable.getReader();
      writer = socket.writable.getWriter();
      buffer = "";
      ehlo = await cmd("EHLO rsa-connect", [250]);
    }
    await cmd(`AUTH PLAIN ${b64(`\0${env.SMTP_USER}\0${env.SMTP_PASS}`)}`, [235]);
    await cmd(`MAIL FROM:<${from}>`, [250]);
    await cmd(`RCPT TO:<${to}>`, [250, 251]);
    await cmd("DATA", [354]);
    const name = cleanHeader(env.MAIL_FROM_NAME || "RSA Connect");
    const message = [
      `From: ${encodeHeader(name)} <${from}>`,
      `To: <${to}>`,
      `Subject: ${encodeHeader(cleanHeader(subject))}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1] || "rsa-connect"}>`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(b64(text)),
    ].join("\r\n");
    await send(message);
    await cmd(".", [250]);
    await cmd("QUIT", [221]).catch(() => {});
  } finally {
    try { await socket.close(); } catch {}
  }
}
