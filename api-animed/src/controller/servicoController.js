// src/controller/servicoController.js
import { Servico } from "../models/index.js";
import redisService from "../services/redisService.js";
import eventService from "../services/eventService.js";

const TTL = Number(process.env.CACHE_TTL || 60); // seconds

const ServicosController = {
  // GET /servicos  -> cache key: servicos:all
  async index(req, res) {
    const cacheKey = "servicos:all";
    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log("[cache] servicos index HIT");
        return res.json(cached);
      }
      console.log("[cache] servicos index MISS");
      const servicos = await Servico.findAll();
      await redisService.cacheSet(cacheKey, servicos, TTL);
      return res.json(servicos);
    } catch (err) {
      console.error("ServicosController.index error:", err);
      return res.status(500).json({ error: "Erro ao listar serviços." });
    }
  },

  // GET /servicos/:id -> cache key: servicos:id:<id>
  async show(req, res) {
    const id = req.params.id;
    const cacheKey = `servicos:id:${id}`;
    try {
      const cached = await redisService.cacheGet(cacheKey);
      if (cached) {
        console.log(`[cache] servico ${id} HIT`);
        return res.json(cached);
      }
      console.log(`[cache] servico ${id} MISS`);
      const servico = await Servico.findByPk(id);
      if (!servico)
        return res.status(404).json({ error: "Serviço não encontrado." });
      await redisService.cacheSet(cacheKey, servico, TTL);
      return res.json(servico);
    } catch (err) {
      console.error("ServicosController.show error:", err);
      return res.status(500).json({ error: "Erro ao buscar serviço." });
    }
  },

  // POST /servicos -> invalidate servicos:all and publish event
  async create(req, res) {
    try {
      const { nome, preco, descricao, veterinarioId } = req.body;
      const newServico = await Servico.create({
        nome,
        preco,
        descricao,
        veterinarioId,
      });

      // invalidate list cache
      await redisService.cacheInvalidate("servicos:all");
      // optionally invalidate veterinarian caches that reference services
      await redisService.cacheInvalidatePattern("veterinarios:*");

      // publish event
      await eventService.publishEvent("servicos-events", {
        action: "create",
        id: newServico.id,
        data: newServico,
      });

      return res.status(201).json(newServico);
    } catch (err) {
      console.error("ServicosController.create error:", err);
      return res.status(500).json({ error: "Erro ao criar serviço." });
    }
  },

  // PUT /servicos/:id -> invalidate item + list + publish
  async update(req, res) {
    const id = req.params.id;
    try {
      const { nome, preco, descricao, veterinarioId } = req.body;
      const servico = await Servico.findByPk(id);
      if (!servico)
        return res.status(404).json({ error: "Serviço não encontrado." });

      await servico.update({ nome, preco, descricao, veterinarioId });

      await redisService.cacheInvalidate(`servicos:id:${id}`);
      await redisService.cacheInvalidate("servicos:all");
      await redisService.cacheInvalidatePattern("veterinarios:*");

      await eventService.publishEvent("servicos-events", {
        action: "update",
        id,
        data: servico,
      });

      return res.json(servico);
    } catch (err) {
      console.error("ServicosController.update error:", err);
      return res.status(500).json({ error: "Erro ao atualizar serviço." });
    }
  },

  // DELETE /servicos/:id
  async delete(req, res) {
    const id = req.params.id;
    try {
      const servico = await Servico.findByPk(id);
      if (!servico)
        return res.status(404).json({ error: "Serviço não encontrado." });

      await servico.destroy();

      await redisService.cacheInvalidate(`servicos:id:${id}`);
      await redisService.cacheInvalidate("servicos:all");
      await redisService.cacheInvalidatePattern("veterinarios:*");

      await eventService.publishEvent("servicos-events", {
        action: "delete",
        id,
      });

      return res.json({ message: "Serviço removido com sucesso." });
    } catch (err) {
      console.error("ServicosController.delete error:", err);
      return res.status(500).json({ error: "Erro ao deletar serviço." });
    }
  },
};

export default ServicosController;
