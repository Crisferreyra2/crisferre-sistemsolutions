// Vercel Serverless Function: /api/chat
// Env vars (Vercel → Project → Settings → Environment Variables):
// - RESEND_API_KEY
// - TO_EMAIL
// - FROM_EMAIL  (optional)

function escapeHtml(str = "") {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function pickIntent(t = "") {
  const text = t.toLowerCase();
  const has = (...keys) => keys.some(k => text.includes(k));

  if (has("web","pagina","página","sitio","landing","wordpress","seo","dominio","hosting")) return "web";
  if (has("app","aplicacion","aplicación","android","ios","expo","react native")) return "app";
  if (has("virus","malware","publicidad","ads","hack","hacker","seguridad","ransom")) return "security";
  if (has("remoto","asistencia remota","soporte remoto","anydesk","teamviewer")) return "remote";
  if (has("celular","telefono","teléfono","tablet","android","iphone","ipad")) return "mobile";
  if (has("formatear","formateo","windows","reinstalar","instalar sistema","drivers","controladores")) return "os";
  if (has("pc","notebook","computadora","laptop")) return "pc";
  if (has("precio","costo","presupuesto","cuanto","cotizacion","cotización")) return "price";
  if (has("horario","atienden","cuando","disponibilidad")) return "hours";
  return "general";
}

function buildAssistantReply(intent, rawMessage) {
  const m = (rawMessage || "").trim();
  const short = m.length < 6;

  if (short) {
    return "¿Me contás un poquito más? Ej: “Mi PC está lenta”, “Necesito una web”, “Me apareció un virus”.";
  }

  switch (intent) {
    case "pc":
      return (
        "Perfecto, te ayudo con eso 👨‍💻\n" +
        "Para diagnosticar rápido, respondeme 3 cosas:\n" +
        "1) ¿PC o notebook y marca/modelo?\n" +
        "2) ¿Qué síntoma tiene (lenta / no enciende / se apaga / pantalla azul / se calienta)?\n" +
        "3) ¿Desde cuándo pasa y si hiciste algún cambio (actualización/instalación)?\n\n" +
        "Con eso te indico el paso a paso."
      );

    case "os":
      return (
        "Dale. Instalación / reinstalación de Windows + drivers + optimización ✅\n" +
        "Necesito:\n" +
        "1) ¿Windows 10 u 11?\n" +
        "2) ¿Tenés backup? (si no, te indico cómo hacerlo)\n" +
        "3) ¿El disco es HDD o SSD?\n\n" +
        "Con esos datos te recomiendo el proceso más seguro."
      );

    case "security":
      return (
        "Entendido. Vamos con seguridad/virus 🛡️\n" +
        "Decime:\n" +
        "1) ¿Qué sistema usás (Windows 10/11, Android, iPhone)?\n" +
        "2) ¿Qué ves exactamente (publicidad, ventanas raras, bloqueo, cuentas tomadas)?\n" +
        "3) ¿Podés desconectar Internet por ahora? (a veces conviene)\n\n" +
        "Con eso te guío para limpiar y proteger."
      );

    case "remote":
      return (
        "Sí, hacemos soporte remoto seguro 🌍\n" +
        "1) ¿Windows 10 u 11?\n" +
        "2) ¿Preferís AnyDesk o TeamViewer?\n" +
        "3) ¿Qué error/problema te aparece?\n\n" +
        "Cuando me respondas, te paso el procedimiento."
      );

    case "mobile":
      return (
        "Bien. Soporte para celular/tablet 📱\n" +
        "1) Marca y modelo\n" +
        "2) ¿Qué falla? (lento, no carga, se apaga, almacenamiento, apps, etc.)\n" +
        "3) ¿Fue después de una actualización?\n\n" +
        "Con eso te digo opciones y pasos."
      );

    case "web":
      return (
        "Genial. Web profesional y responsive 🌐\n" +
        "Para darte una propuesta concreta:\n" +
        "1) Rubro/actividad\n" +
        "2) Secciones (Inicio/Servicios/Portafolio/Contacto)\n" +
        "3) ¿WhatsApp + formulario + ubicación?\n" +
        "4) ¿Tenés dominio/hosting o lo gestionamos?\n\n" +
        "Con eso te paso el plan más simple y estimación."
      );

    case "app":
      return (
        "Excelente. Apps y sistemas a medida 📲\n" +
        "1) ¿Qué problema resuelve la app?\n" +
        "2) ¿Usuarios: cliente, admin, ambos?\n" +
        "3) 3 pantallas clave\n" +
        "4) ¿Necesita login, pagos o turnos?\n\n" +
        "Con eso te propongo el MVP más simple."
      );

    case "price":
      return (
        "Te paso un presupuesto real 💰\n" +
        "Decime qué servicio es (PC/virus/web/app) y agregá:\n" +
        "• ciudad (si es presencial) o si lo hacemos remoto\n" +
        "• detalle del problema/alcance\n\n" +
        "Con esa info te doy cotización y tiempos."
      );

    case "hours":
      return "Tenemos amplia disponibilidad y respuesta rápida. Decime tu consulta y (si querés) tu franja horaria preferida para coordinar.";

    default:
      return (
        "¡Gracias por tu mensaje!\n" +
        "Para ayudarte rápido, elegí una opción:\n" +
        "1) PC/Notebook\n2) Celular/Tablet\n3) Virus/Seguridad\n4) Web\n5) App\n6) Soporte remoto"
      );
  }
}

async function sendEmailCopy({ apiKey, toEmail, fromEmail, subject, html }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject,
      html,
    }),
  });
  return res.ok;
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ reply: "Método no permitido." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const message = (body.message || "").toString();
    const page = (body.page || "").toString();
    const tz = (body.tz || "").toString();

    const intent = pickIntent(message);
    const reply = buildAssistantReply(intent, message);

    const RESEND_API_KEY = process.env.RESEND_API_KEY || "";
    const TO_EMAIL = process.env.TO_EMAIL || "crisferre2010@gmail.com";
    const FROM_EMAIL = process.env.FROM_EMAIL || "CRISFERRE <onboarding@resend.dev>";

    if (RESEND_API_KEY) {
      const safeMsg = escapeHtml(message);
      const safePage = escapeHtml(page);
      const safeTz = escapeHtml(tz);
      const when = new Date().toISOString();

      const html = `
        <div style="font-family:Arial, sans-serif; line-height:1.4">
          <h2 style="margin:0 0 10px">Nuevo mensaje desde el Chat (CRISFERRE)</h2>
          <p style="margin:0 0 6px"><b>Fecha:</b> ${escapeHtml(when)}</p>
          <p style="margin:0 0 6px"><b>Zona horaria:</b> ${safeTz || "(no informada)"}</p>
          <p style="margin:0 0 6px"><b>Página:</b> ${safePage || "(no informada)"}</p>
          <hr style="border:none;border-top:1px solid #ddd;margin:12px 0" />
          <p style="margin:0 0 6px"><b>Mensaje:</b></p>
          <div style="white-space:pre-wrap;background:#f7f7f7;padding:10px;border-radius:8px">${safeMsg}</div>
        </div>
      `;

      await sendEmailCopy({
        apiKey: RESEND_API_KEY,
        toEmail: TO_EMAIL,
        fromEmail: FROM_EMAIL,
        subject: "Nuevo mensaje del chat - CRISFERRE",
        html,
      });
    }

    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(200).json({ reply: "Ocurrió un error. Por favor intentá nuevamente o tocá WhatsApp." });
  }
}
