// src/controller/consultaController.js
import { Consulta, User, Veterinario, Servico } from "../models/index.js";
import redisService from "../services/redisService.js";
import eventService from "../services/eventService.js";

const TTL = Number(process.env.CACHE_TTL || 60);

class ConsultaController {
  // GET /consultas -> optional filters (userUid, veterinarioId)
  async index(req, res) {
    try {
      // Use a cache key that incorporates query params
      const keyParts = ["consultas:all"];
      if (req.query.userUid) keyParts.push(`userUid:${req.query.userUid}`);
      if (req.query.veterinarioId)
        keyParts.push(`vet:${req.query.veterinarioId}`);
      const cacheKey = keyParts.join("|");

      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log(`[cache] consultas ${cacheKey} HIT`);
        return res.json(cached);
      }
      console.log(`[cache] consultas ${cacheKey} MISS`);

      const where = {};
      if (req.query.userUid) where.userUid = req.query.userUid;
      if (req.query.veterinarioId)
        where.veterinarioId = req.query.veterinarioId;

      const consultas = await Consulta.findAll({
        where,
        include: [
          { model: User, required: false, where: {} },
          Veterinario,
          Servico,
        ],
      });

      // Fill missing User if userUid present
      for (const c of consultas) {
        if (!c.User && c.userUid) {
          const user = await User.findOne({ where: { uid: c.userUid } });
          if (user) c.User = user;
        }
      }

      await redisService.cacheSet(cacheKey, consultas, TTL);
      return res.json(consultas);
    } catch (err) {
      console.error("ConsultaController.index error:", err);
      return res.status(500).json({ error: "Erro ao listar consultas." });
    }
  }

  // GET /consultas/:id
  async show(req, res) {
    const id = req.params.id;
    const cacheKey = `consultas:id:${id}`;
    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log(`[cache] consulta ${id} HIT`);
        return res.json(cached);
      }
      console.log(`[cache] consulta ${id} MISS`);

      const consulta = await Consulta.findByPk(id, {
        include: [User, Veterinario, Servico],
      });
      if (!consulta)
        return res.status(404).json({ error: "Consulta não encontrada." });

      await redisService.cacheSet(cacheKey, consulta, TTL);
      return res.json(consulta);
    } catch (err) {
      console.error("ConsultaController.show error:", err);
      return res.status(500).json({ error: "Erro ao buscar consulta." });
    }
  }

  // POST /consultas -> invalidate relevant caches and publish
  async create(req, res) {
    try {
      const {
        dataHora,
        status,
        observacoes,
        userId,
        veterinarioId,
        servicoId,
        userUid,
        nomeTutor,
        telefoneTutor,
        nomePet,
        petImage,
      } = req.body;

      if (!dataHora || !veterinarioId || !servicoId) {
        return res
          .status(400)
          .json({
            error: "dataHora, veterinarioId e servicoId são obrigatórios.",
          });
      }

      const vet = await Veterinario.findByPk(veterinarioId);
      if (!vet)
        return res.status(404).json({ error: "Veterinário não encontrado." });

      const dt = new Date(dataHora);
      if (isNaN(dt.getTime()))
        return res.status(400).json({ error: "dataHora inválida." });

      const dayIndex = dt.getDay();
      const hhmm = dt.toISOString().substr(11, 5);

      const availableDays = vet.available_days || vet.availableDays || [];
      const availableTimes = vet.available_times || vet.availableTimes || [];

      let dayOk = true;
      if (Array.isArray(availableDays) && availableDays.length > 0) {
        if (typeof availableDays[0] === "number") {
          dayOk = availableDays.includes(dayIndex);
        } else {
          const DAY_MAP = [
            "domingo",
            "segunda",
            "terca",
            "quarta",
            "quinta",
            "sexta",
            "sabado",
          ];
          const dayName = DAY_MAP[dayIndex];
          dayOk = availableDays
            .map((d) => String(d).toLowerCase())
            .includes(dayName);
        }
      }

      let timeOk = true;
      if (Array.isArray(availableTimes) && availableTimes.length > 0) {
        timeOk = availableTimes
          .map((t) => String(t).substr(0, 5))
          .includes(hhmm);
      }

      if (!dayOk || !timeOk) {
        return res
          .status(400)
          .json({ error: "Horário não disponível para este veterinário." });
      }

      const existing = await Consulta.findOne({
        where: { veterinarioId, dataHora },
      });
      if (existing)
        return res
          .status(409)
          .json({ error: "Horário já reservado para esse veterinário." });

      const newConsulta = await Consulta.create({
        dataHora,
        status,
        observacoes,
        userId,
        userUid,
        veterinarioId,
        servicoId,
        nomeTutor,
        telefoneTutor,
        nomePet,
        petImage,
      });

      // Invalidate queries related to consultas and that vet
      await redisService.cacheInvalidatePattern("consultas:*");
      await redisService.cacheInvalidate(`veterinarios:id:${veterinarioId}`);
      await eventService.publishEvent("consultas-events", {
        action: "create",
        id: newConsulta.id,
        data: newConsulta,
      });

      return res.status(201).json(newConsulta);
    } catch (err) {
      console.error("ConsultaController.create error:", err);
      return res.status(500).json({ error: "Erro ao criar consulta." });
    }
  }

  // PUT /consultas/:id
  async update(req, res) {
    const id = req.params.id;
    try {
      const {
        dataHora,
        status,
        observacoes,
        userId,
        veterinarioId,
        servicoId,
      } = req.body;
      const consulta = await Consulta.findByPk(id);
      if (!consulta)
        return res.status(404).json({ error: "Consulta não encontrada." });

      await consulta.update({
        dataHora,
        status,
        observacoes,
        userId,
        veterinarioId,
        servicoId,
      });

      await redisService.cacheInvalidate(`consultas:id:${id}`);
      await redisService.cacheInvalidatePattern("consultas:*");
      if (veterinarioId)
        await redisService.cacheInvalidate(`veterinarios:id:${veterinarioId}`);

      await eventService.publishEvent("consultas-events", {
        action: "update",
        id,
        data: consulta,
      });

      return res.json(consulta);
    } catch (err) {
      console.error("ConsultaController.update error:", err);
      return res.status(500).json({ error: "Erro ao atualizar consulta." });
    }
  }

  // DELETE /consultas/:id
  async delete(req, res) {
    const id = req.params.id;
    try {
      const consulta = await Consulta.findByPk(id);
      if (!consulta)
        return res.status(404).json({ error: "Consulta não encontrada." });

      const vetId = consulta.veterinarioId;
      await consulta.destroy();

      await redisService.cacheInvalidate(`consultas:id:${id}`);
      await redisService.cacheInvalidatePattern("consultas:*");
      if (vetId) await redisService.cacheInvalidate(`veterinarios:id:${vetId}`);

      await eventService.publishEvent("consultas-events", {
        action: "delete",
        id,
      });

      return res.json({ message: "Consulta removida com sucesso." });
    } catch (err) {
      console.error("ConsultaController.delete error:", err);
      return res.status(500).json({ error: "Erro ao deletar consulta." });
    }
  }
}

export default new ConsultaController();
