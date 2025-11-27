import axios from "axios";
import { BASE_API } from "../config/apiConfig";

const API_URL = `${BASE_API}/veterinarios`;

export const getVets = async () => {
  try {
    console.log("[getVets] Tentando acessar:", API_URL);
    const response = await axios.get(API_URL);
    // Normalizar dados para o frontend (services e avatar)
    const base = BASE_API.replace(/\/api\/?$/, "");
    const data = (response.data || []).map((v) => {
      const rawAvatar = v.avatar || null;
      let avatar = null;
      if (rawAvatar) {
        if (typeof rawAvatar === 'string') {
          if (rawAvatar.startsWith('data:')) avatar = rawAvatar; // já é data URI
          else if (/^https?:\/\//i.test(rawAvatar)) avatar = rawAvatar; // já é URL
          else avatar = `${base}/uploads/${rawAvatar}`; // filename -> construir URL
        }
      }
      return {
        ...v,
        // transformar services se vierem como `services` ou `Servico`
        services: v.services || v.Servico || v.servicos || v.services || [],
        // avatar normalizado
        avatar,
        // mapear disponibilidade do backend (snake_case) para camelCase esperado pelo frontend
        availableDays: v.available_days || v.availableDays || [],
        availableTimes: v.available_times || v.availableTimes || [],
      };
    });
    return data;
  } catch (error) {
    console.error("[getVets] Falha na chamada da API:", error.message || error);
    throw error;
  }
};
