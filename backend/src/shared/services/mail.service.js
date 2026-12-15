import nodemailer from "nodemailer";

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).toLowerCase() === "true"
      : port === 465;

  return { host, port, user, pass, secure };
}

export const mailService = {
  isConfigured() {
    const { user, pass } = getSmtpConfig();
    return Boolean(user && pass);
  },

  async sendPasswordResetCode({
    to,
    userName,
    pin,
    restaurantName = "JAMF",
    expiresMinutes = 10,
  }) {
    const { host, port, user, pass, secure } = getSmtpConfig();

    if (!user || !pass) {
      const error = new Error(
        "El servicio de correo SMTP no está configurado en el servidor. Configura SMTP_USER y SMTP_PASS en backend/.env."
      );
      error.statusCode = 503;
      error.code = "SMTP_NOT_CONFIGURED";
      throw error;
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const fromAddress = (
      process.env.SMTP_FROM || `"${restaurantName}" <${user}>`
    ).trim();

    const safeName = userName || "Usuario";
    const subject = `${pin} es tu código de verificación — ${restaurantName}`;

    const text = [
      `${pin} es tu código de verificación de ${restaurantName}.`,
      "",
      `Hola ${safeName},`,
      `Recibimos una solicitud para restablecer la contraseña de tu cuenta en ${restaurantName}.`,
      `Este código expira en ${expiresMinutes} minutos y es de un solo uso.`,
      "",
      "Si no solicitaste este cambio, puedes ignorar este correo de forma segura.",
    ].join("\n");

    const html = `
      <!doctype html>
      <html lang="es">
        <body style="margin:0;padding:0;background-color:#0e0e10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
          <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
            Tu código PIN es ${pin}. Expira en ${expiresMinutes} minutos.
          </div>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0e0e10;padding:36px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#18181b;border:1px solid #facc15;border-radius:20px;overflow:hidden;">
                  <tr>
                    <td style="padding:28px 28px 18px 28px;border-bottom:1px solid #27272a;">
                      <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:#facc15;">
                        ${restaurantName} · SISTEMA POS
                      </p>
                      <h1 style="margin:8px 0 0 0;font-size:22px;line-height:1.3;color:#ffffff;font-weight:700;">
                        Código de recuperación de contraseña
                      </h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:24px 28px;">
                      <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#d4d4d8;">
                        Hola <strong style="color:#ffffff;">${safeName}</strong>, usa este código de 6 dígitos para verificar tu identidad y restablecer tu contraseña:
                      </p>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;">
                        <tr>
                          <td align="center" style="background-color:#0e0e10;border:2px solid #facc15;border-radius:16px;padding:22px 16px;">
                            <span style="display:inline-block;font-family:'Courier New',Courier,monospace;font-size:36px;font-weight:800;letter-spacing:10px;color:#facc15;user-select:all;-webkit-user-select:all;">
                              ${pin}
                            </span>
                            <p style="margin:10px 0 0 0;font-size:12px;color:#a1a1aa;">
                              Haz clic sobre el código para seleccionarlo y copiarlo
                            </p>
                          </td>
                        </tr>
                      </table>
                      <p style="margin:0 0 10px 0;font-size:13px;line-height:1.5;color:#a1a1aa;">
                        Por seguridad, este código expira en <strong style="color:#ffffff;">${expiresMinutes} minutos</strong> y solo puede usarse una vez.
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 28px 24px 28px;border-top:1px solid #27272a;">
                      <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">
                        Si no solicitaste restablecer tu contraseña en ${restaurantName}, ignora este correo. Tu cuenta seguirá protegida.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: fromAddress,
        replyTo: user,
        to,
        subject,
        text,
        html,
      });
    } catch (err) {
      console.error("Error enviando correo SMTP:", err);
      const error = new Error(
        "No se pudo enviar el correo de verificación. Verifica las credenciales SMTP del servidor."
      );
      error.statusCode = 502;
      error.code = "SMTP_SEND_FAILED";
      throw error;
    }
  },

  async sendSupportTicket({
    to,
    supportName = "Soporte Técnico JAMF",
    restaurantName = "RESTAURANTE JAMF",
    senderName,
    senderEmail,
    category,
    description,
    justification,
    proposal = "",
  }) {
    const { host, port, user, pass, secure } = getSmtpConfig();

    if (!user || !pass) {
      const error = new Error(
        "El servicio de correo SMTP no está configurado en el servidor."
      );
      error.statusCode = 503;
      error.code = "SMTP_NOT_CONFIGURED";
      throw error;
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const escapeHtml = (str = "") =>
      String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const fromAddress = (
      process.env.SMTP_FROM || `"${restaurantName}" <${user}>`
    ).trim();

    const subject = `[Soporte ${category}] ${senderName} — ${restaurantName}`;
    const text = [
      `Ticket de Asistencia / Soporte — ${restaurantName}`,
      `Para: ${supportName} (${to})`,
      `Remitente: ${senderName} <${senderEmail}>`,
      `Categoría: ${category}`,
      "",
      "1. Descripción / Situación actual:",
      description,
      "",
      "2. Justificación / Impacto:",
      justification,
      ...(proposal
        ? ["", "3. Propuesta o solución sugerida:", proposal]
        : []),
    ].join("\n");

    const html = `
      <!doctype html>
      <html lang="es">
        <body style="margin:0;padding:0;background-color:#0e0e10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0e0e10;padding:32px 16px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#18181b;border:1px solid #facc15;border-radius:20px;overflow:hidden;">
                  <tr>
                    <td style="padding:24px 28px;border-bottom:1px solid #27272a;">
                      <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#facc15;">
                        ${escapeHtml(restaurantName)} · CENTRO DE ASISTENCIA
                      </p>
                      <h1 style="margin:8px 0 0 0;font-size:20px;color:#ffffff;">
                        ${escapeHtml(category)}
                      </h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:22px 28px;color:#d4d4d8;font-size:14px;line-height:1.6;">
                      <p style="margin:0 0 14px 0;">
                        <strong style="color:#ffffff;">Remitente:</strong> ${escapeHtml(senderName)}
                        (<a href="mailto:${escapeHtml(senderEmail)}" style="color:#facc15;">${escapeHtml(senderEmail)}</a>)
                      </p>
                      <div style="background-color:#111113;border:1px solid #27272a;border-radius:12px;padding:14px;margin-bottom:12px;">
                        <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#facc15;font-weight:700;">
                          Descripción / Situación actual
                        </p>
                        <p style="margin:0;color:#f4f4f5;white-space:pre-line;">${escapeHtml(description)}</p>
                      </div>
                      <div style="background-color:#111113;border:1px solid #27272a;border-radius:12px;padding:14px;margin-bottom:12px;">
                        <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#facc15;font-weight:700;">
                          Justificación / Impacto
                        </p>
                        <p style="margin:0;color:#f4f4f5;white-space:pre-line;">${escapeHtml(justification)}</p>
                      </div>
                      ${
                        proposal
                          ? `<div style="background-color:#111113;border:1px solid #27272a;border-radius:12px;padding:14px;">
                              <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#facc15;font-weight:700;">
                                Propuesta o solución sugerida
                              </p>
                              <p style="margin:0;color:#f4f4f5;white-space:pre-line;">${escapeHtml(proposal)}</p>
                            </div>`
                          : ""
                      }
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 28px 20px 28px;border-top:1px solid #27272a;font-size:12px;color:#71717a;">
                      Responde directamente a este correo para contactar a ${escapeHtml(senderName)}.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: fromAddress,
        replyTo: senderEmail,
        to,
        subject,
        text,
        html,
      });
    } catch (err) {
      console.error("Error enviando ticket de soporte SMTP:", err);
      const error = new Error(
        "No se pudo enviar tu solicitud al equipo de soporte. Intenta nuevamente en unos segundos."
      );
      error.statusCode = 502;
      error.code = "SMTP_SEND_FAILED";
      throw error;
    }
  },
};
