import { Veterinario, Servico, User } from "../models/index.js";
import redisService from "../services/redisService.js";
import eventService from "../services/eventService.js";

const TTL = Number(process.env.CACHE_TTL || 60);

const VeterinariosController = {
  // GET /veterinarios -> cache key veterinarios:all
  async index(req, res) {
    const cacheKey = "veterinarios:all";
    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log("[cache] veterinarios index HIT");
        return res.json(cached);
      }
      console.log("[cache] veterinarios index MISS");
      const veterinarios = await Veterinario.findAll({
        include: [
          { model: Servico, as: "services" },
          {
            model: User,
            as: "user",
            where: { status_aprovacao: "APROVADO" },
            required: true,
            attributes: ["id", "nome", "email", "uid"],
          },
        ],
      });
      await redisService.cacheSet(cacheKey, veterinarios, TTL);
      return res.json(veterinarios);
    } catch (err) {
      console.error("ERRO NO CONTROLLER VETERINARIOS:", err);
      return res.status(500).json({ error: err.message });
    }
  },

  // GET /veterinarios/:id -> cache veterinarios:id:<id>
  async show(req, res) {
    const id = req.params.id;
    const cacheKey = `veterinarios:id:${id}`;
    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log(`[cache] veterinario ${id} HIT`);
        return res.json(cached);
      }
      console.log(`[cache] veterinario ${id} MISS`);
      const vet = await Veterinario.findByPk(id, {
        include: [
          { model: Servico, as: "services" },
          {
            model: User,
            as: "user",
            attributes: [
              "id",
              "nome",
              "email",
              "uid",
              "status_aprovacao",
              "tipo",
            ],
          },
        ],
      });
      if (!vet)
        return res.status(404).json({ error: "Veterinário não encontrado." });
      await redisService.cacheSet(cacheKey, vet, TTL);
      return res.json(vet);
    } catch (err) {
      console.error("ERRO NO CONTROLLER VETERINARIOS:", err);
      return res.status(500).json({ error: err.message });
    }
  },

  // POST /veterinarios -> invalidate veterinarios:all
  async create(req, res) {
    try {
      const { nome, email, telefone, especialidade, crmv, endereco, user_id } =
        req.body;
      const newVet = await Veterinario.create({
        nome,
        email,
        telefone,
        especialidade,
        crmv,
        endereco,
        user_id,
      });
      await redisService.cacheInvalidate("veterinarios:all");
      await eventService.publishEvent("veterinarios-events", {
        action: "create",
        id: newVet.id,
        data: newVet,
      });
      return res.status(201).json(newVet);
    } catch (err) {
      console.error("ERRO NO CONTROLLER VETERINARIOS:", err);
      return res.status(500).json({ error: err.message });
    }
  },

  // PUT /veterinarios/:id -> invalidate item + list
  async update(req, res) {
    const id = req.params.id;
    try {
      const {
        nome,
        email,
        telefone,
        especialidade,
        crmv,
        endereco,
        available_days,
        available_times,
      } = req.body;
      const vet = await Veterinario.findByPk(id);
      if (!vet)
        return res.status(404).json({ error: "Veterinário não encontrado." });

      let days = available_days;
      let times = available_times;
      try {
        if (typeof available_days === "string")
          days = JSON.parse(available_days);
      } catch (e) {}
      try {
        if (typeof available_times === "string")
          times = JSON.parse(available_times);
      } catch (e) {}

      await vet.update({
        nome,
        email,
        telefone,
        especialidade,
        crmv,
        endereco,
        available_days: days,
        available_times: times,
      });

      await redisService.cacheInvalidate(`veterinarios:id:${id}`);
      await redisService.cacheInvalidate("veterinarios:all");
      await eventService.publishEvent("veterinarios-events", {
        action: "update",
        id,
        data: vet,
      });

      return res.json(vet);
    } catch (err) {
      console.error("ERRO NO CONTROLLER VETERINARIOS:", err);
      return res.status(500).json({ error: err.message });
    }
  },

  // DELETE /veterinarios/:id
  async delete(req, res) {
    const id = req.params.id;
    try {
      const vet = await Veterinario.findByPk(id);
      if (!vet)
        return res.status(404).json({ error: "Veterinário não encontrado." });

      await vet.destroy();
      await redisService.cacheInvalidate(`veterinarios:id:${id}`);
      await redisService.cacheInvalidate("veterinarios:all");
      await eventService.publishEvent("veterinarios-events", {
        action: "delete",
        id,
      });

      return res.json({ message: "Veterinário removido com sucesso." });
    } catch (err) {
      console.error("ERRO NO CONTROLLER VETERINARIOS:", err);
      return res.status(500).json({ error: err.message });
    }
  },

  // uploadAvatar já existe no seu controller; mantemos sem cache (pois é mutação)
  async uploadAvatar(req, res) {
    // manter implementação atual (se preferir eu posso integrar invalidação aqui)
    try {
      const vet = await Veterinario.findByPk(req.params.id);
      if (!vet)
        return res.status(404).json({ error: "Veterinário não encontrado." });

      // autorização
      const uid = req.firebaseUid;
      if (!uid)
        return res.status(401).json({ error: "Token Firebase necessário." });
      const requestingUser = await User.findOne({ where: { uid } });
      if (!requestingUser)
        return res.status(403).json({ error: "Usuário não encontrado." });

      const isOwner = requestingUser.id === vet.user_id;
      const isAdminUser = requestingUser.role === "admin";
      if (!isOwner && !isAdminUser)
        return res.status(403).json({
          error:
            "Somente o veterinário proprietário ou um admin pode alterar o avatar.",
        });

      // base64 mode or multer file mode (igual ao seu código)
      if (req.body && req.body.data) {
        const dataUri = req.body.data;
        // remove old file if needed (kept as in original)
        if (
          vet.avatar &&
          typeof vet.avatar === "string" &&
          !vet.avatar.startsWith("data:")
        ) {
          try {
            const fs = await import("fs");
            const path = await import("path");
            const oldPath = path.resolve("uploads", vet.avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
          } catch (e) {
            console.warn("Falha ao remover avatar antigo:", e.message);
          }
        }
        vet.avatar = dataUri;
        await vet.save();
        await redisService.cacheInvalidate(`veterinarios:id:${vet.id}`);
        await redisService.cacheInvalidate("veterinarios:all");
        await eventService.publishEvent("veterinarios-events", {
          action: "avatar-update",
          id: vet.id,
        });
        return res.json({
          message: "Avatar atualizado (base64)",
          avatar: vet.avatar,
        });
      }

      if (!req.file)
        return res.status(400).json({ error: "Arquivo não enviado." });

      if (
        vet.avatar &&
        typeof vet.avatar === "string" &&
        !vet.avatar.startsWith("data:")
      ) {
        try {
          const fs = await import("fs");
          const path = await import("path");
          const oldPath = path.resolve("uploads", vet.avatar);
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        } catch (e) {
          console.warn("Falha ao remover avatar antigo:", e.message);
        }
      }

      vet.avatar = req.file.filename;
      await vet.save();

      await redisService.cacheInvalidate(`veterinarios:id:${vet.id}`);
      await redisService.cacheInvalidate("veterinarios:all");
      await eventService.publishEvent("veterinarios-events", {
        action: "avatar-update",
        id: vet.id,
      });

      return res.json({ message: "Avatar atualizado", avatar: vet.avatar });
    } catch (err) {
      console.error("uploadAvatar error:", err);
      return res.status(500).json({ error: "Erro ao enviar avatar." });
    }
  },
};

export default VeterinariosController;
