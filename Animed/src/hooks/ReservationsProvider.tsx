import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";
import axios from "axios";
import { auth } from "../lib/firebaseConfig";
import { BASE_API } from "../config/apiConfig";

export type Reservation = {
  id: string;
  vetName: string;
  serviceName: string;
  dateISO: string;
  time: string;
  userUid?: string;
};

type ReservationsContextType = {
  reservations: Reservation[];
  addReservation: (r: Omit<Reservation, "id">) => void;
  removeReservation: (id: string) => void;
  clearReservations: () => void;
  setReservationsList: (list: Reservation[]) => void;
  addReservationWithId: (r: Reservation) => void;
};

const ReservationsContext = createContext<ReservationsContextType | undefined>(
  undefined
);

export function ReservationsProvider({ children }: { children: ReactNode }) {
  const [reservations, setReservations] = useState<Reservation[]>([]);

  function addReservation(r: Omit<Reservation, "id">) {
    const id = String(Date.now());
    setReservations((prev) => [{ id, ...r }, ...prev]);
  }

  function removeReservation(id: string) {
    setReservations((prev) => prev.filter((x) => x.id !== id));
  }

  function clearReservations() {
    setReservations([]);
  }

  function setReservationsList(list: Reservation[]) {
    setReservations(list);
  }

  function addReservationWithId(r: Reservation) {
    setReservations((prev) => [r, ...prev]);
  }

  // Ao trocar de usuário no Firebase, buscar reservas do backend para esse UID
  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      console.log("[ReservationsProvider] auth change, user:", user?.uid);

      if (!user) {
        setReservations([]);
        return;
      }

      try {
        console.log("[ReservationsProvider] fetching reservas for userUid=", user.uid);
        const res = await axios.get(`${BASE_API}/consultas`, {
          params: { userUid: user.uid },
        });

        console.log("[ReservationsProvider] server response length:", (res.data || []).length);

        const list: Reservation[] = (res.data || []).map((c: any) => {
          const dt = new Date(c.dataHora);
          const dateISO = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
          const time = `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
          return {
            id: String(c.id),
            vetName: c.Veterinario?.nome || c.veterinarioId || "Veterinário",
            serviceName: c.Servico?.nome || c.servicoId || "Serviço",
            dateISO,
            time,
            userUid: c.userUid || user.uid,
          };
        });

        setReservations(list);
      } catch (err) {
        console.warn("Falha ao carregar reservas do servidor:", err);
      }
    });

    return () => unsub();
  }, []);

  return (
    <ReservationsContext.Provider
      value={{ reservations, addReservation, removeReservation, clearReservations, setReservationsList, addReservationWithId }}
    >
      {children}
    </ReservationsContext.Provider>
  );
}

export function useReservations() {
  const ctx = useContext(ReservationsContext);
  if (!ctx)
    throw new Error("useReservations must be used within ReservationsProvider");
  return ctx;
}
