import Redis from "ioredis";
import nodemailer from "nodemailer";
import cron from "node-cron";

const redis = new Redis({
  host: process.env.REDIS_HOST || "redis",
  port: Number(process.env.REDIS_PORT || 6379),
});

// =========================
// Configuração do Nodemailer
// =========================
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;

let transporter = null;

if (EMAIL_USER && EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: EMAIL_USER, pass: EMAIL_PASS },
  });
  console.log("[notifier] transporte de e-mail configurado.");
} else {
  console.log(
    "[notifier] EMAIL_USER/EMAIL_PASS não configurados. Notificações serão apenas logadas."
  );
}

// =========================
// Tratamento de eventos
// =========================
redis.subscribe("consultas-events", (err) => {
  if (err) {
    console.error(
      "[notifier] erro ao se inscrever no canal consultas-events:",
      err.message
    );
  } else {
    console.log("[notifier] inscrito no canal consultas-events.");
  }
});

redis.on("message", async (channel, message) => {
  try {
    const event = JSON.parse(message);

    if (channel !== "consultas-events") return;

    if (event.action === "create" && event.data) {
      const consulta = event.data;

      console.log("[notifier] nova consulta criada:", consulta.id);

      const email = consulta.emailTutor || consulta.email || null;

      if (!email) {
        console.log("[notifier] consulta sem e-mail, ignorando.");
        return;
      }

      // envia e-mail de confirmação imediatamente
      await sendEmail(
        email,
        "Consulta criada - Animed",
        `Sua consulta foi marcada para ${consulta.dataHora}`
      );

      // salva consulta futura no Redis
      await redis.hset(
        "consultas:agendadas",
        consulta.id,
        JSON.stringify(consulta)
      );

      console.log("[notifier] consulta salva para lembrete futuro.");
    }
  } catch (err) {
    console.error("[notifier] erro ao processar evento:", err);
  }
});

// =========================
// Função de envio de email
// =========================
async function sendEmail(to, subject, text) {
  if (!transporter) {
    console.log(`[notifier] email (simulado): ${subject} → ${to}`);
    return;
  }

  await transporter.sendMail({
    from: EMAIL_USER,
    to,
    subject,
    text,
  });

  console.log(`[notifier] email enviado para ${to}`);
}

// =========================
// CRON JOB - verifica a cada minuto
// =========================
cron.schedule("* * * * *", async () => {
  console.log("[notifier] verificando lembretes…");

  const all = await redis.hgetall("consultas:agendadas");

  const now = new Date();

  for (const id in all) {
    const consulta = JSON.parse(all[id]);
    const dataConsulta = new Date(consulta.dataHora);

    const diffMinutes = Math.floor((dataConsulta - now) / 1000 / 60);

    // lembrete 30 min antes
    if (diffMinutes === 30 && !consulta.lembrete30) {
      await sendEmail(
        consulta.emailTutor,
        "Lembrete: consulta em 30 minutos",
        `Sua consulta é às ${consulta.dataHora}.`
      );
      consulta.lembrete30 = true;
      await redis.hset("consultas:agendadas", id, JSON.stringify(consulta));
    }

    // lembrete 5 min antes
    if (diffMinutes === 5 && !consulta.lembrete5) {
      await sendEmail(
        consulta.emailTutor,
        "Lembrete: consulta em 5 minutos",
        `Sua consulta começa às ${consulta.dataHora}.`
      );
      consulta.lembrete5 = true;
      await redis.hset("consultas:agendadas", id, JSON.stringify(consulta));
    }

    // remover consulta passada
    if (diffMinutes < -10) {
      await redis.hdel("consultas:agendadas", id);
      console.log("[notifier] consulta removida após horário:", id);
    }
  }
});
