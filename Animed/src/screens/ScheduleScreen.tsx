import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Image,
  ActivityIndicator,
  ScrollView,
} from "react-native";
// Adicionei StackActions aqui
import { useRoute, useNavigation, StackActions } from "@react-navigation/native";
import { theme } from "../lib/theme";
import { useTheme } from "../components/ThemeContext";
import PrimaryButton from "../components/PrimaryButton";
import { useReservations } from "../hooks/ReservationsProvider";
import { FontAwesome5 } from "@expo/vector-icons";
import axios from "axios";
import { BASE_API } from "../config/apiConfig";
import { auth } from "../lib/firebaseConfig";
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const WEEK_DAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

export default function ScheduleScreen() {
  const route: any = useRoute();
  const navigation: any = useNavigation();
  const { addReservation, addReservationWithId } = useReservations();
  const { theme: appTheme } = useTheme();

  const today = new Date();
  const initialDate = new Date(today.getFullYear(), today.getMonth(), 1);

  const initialVet = route.params?.vet ?? { nome: "Veterinário", availableDays: [], availableTimes: [] };
  const service = route.params?.service ?? { name: "Consulta" };
  const [localVet, setLocalVet] = useState<any>(initialVet);

  React.useEffect(() => {
    let mounted = true;
    const loadVet = async () => {
      try {
        if (initialVet && initialVet.id) {
          const resp = await axios.get(`${BASE_API}/veterinarios/${initialVet.id}`);
          if (mounted && resp.data) {
            const v = resp.data;
            const base = BASE_API.replace(/\/api\/?$/, '');
            let avatar = v.avatar || null;
            if (avatar && typeof avatar === 'string' && !avatar.startsWith('data:') && !/^https?:\/\//i.test(avatar)) avatar = `${base}/uploads/${avatar}`;

            // Normalizar available_days / available_times para arrays
            const normalizeToArray = (raw) => {
              if (Array.isArray(raw)) return raw;
              if (typeof raw === 'string') {
                // tentar JSON.parse (ex: '["segunda","terca"]')
                try {
                  const parsed = JSON.parse(raw);
                  if (Array.isArray(parsed)) return parsed;
                } catch (e) {
                  // não JSON — tratar como CSV
                  return raw.split(',').map(s => s.trim()).filter(Boolean);
                }
              }
              return [];
            };

            const availableDays = normalizeToArray(v.available_days ?? v.availableDays ?? []);
            const availableTimes = normalizeToArray(v.available_times ?? v.availableTimes ?? []);

            setLocalVet({ ...v, avatar, availableDays, availableTimes });
          }
        }
      } catch (e) {
        console.warn('Failed to load vet detail:', e?.message || e);
      }
    };
    loadVet();
    return () => { mounted = false; };
  }, [initialVet]);

  const [currentDate, setCurrentDate] = useState(initialDate);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [time, setTime] = useState<string | null>(null);

  // Novos estados para os campos do tutor e pet
  const [nomeTutor, setNomeTutor] = useState("");
  const [telefoneTutor, setTelefoneTutor] = useState("");
  const [nomePet, setNomePet] = useState("");
  const [petImage, setPetImage] = useState<any>(null);
  const [petImageUploading, setPetImageUploading] = useState(false);

  const monthNames = [
    "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", 
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
  ];

  const goToPreviousMonth = () => {
    setCurrentDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
    setSelectedDay(null);
  };

  const goToNextMonth = () => {
    setCurrentDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
    setSelectedDay(null);
  };

  const getDaysInMonth = (year: number, month: number) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const emptyDays = Array(firstDayOfMonth).fill(null);
    const actualDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    return [...emptyDays, ...actualDays];
  };

  const days = getDaysInMonth(
    currentDate.getFullYear(),
    currentDate.getMonth()
  );

  const isDayAvailable = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    const dayOfWeek = date.getDay();
    const isPastDate = date < new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    const availableDaysCheck = localVet?.availableDays || localVet?.available_days || [];
    let ok = true;
    if (Array.isArray(availableDaysCheck) && availableDaysCheck.length > 0) {
      if (typeof availableDaysCheck[0] === 'number') ok = availableDaysCheck.includes(dayOfWeek);
      else {
        const DAY_NAMES = ['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
        ok = availableDaysCheck.map((d:any)=>String(d).toLowerCase()).includes(DAY_NAMES[dayOfWeek]);
      }
    }
    return ok && !isPastDate;
  };

  const isPastMonth = currentDate.getFullYear() < today.getFullYear() || 
                      (currentDate.getFullYear() === today.getFullYear() && currentDate.getMonth() <= today.getMonth());

  const confirm = async () => {
    // Exigir que o usuário esteja autenticado antes de agendar
    const currentUser = auth.currentUser;
    if (!currentUser) {
      alert("Você precisa fazer login para agendar uma reserva.");
      navigation.navigate("Login");
      return;
    }
    if (selectedDay === null || selectedDay === undefined || !time) {
      alert("Por favor, selecione um dia e um horário.");
      return;
    }
    if (!nomeTutor.trim()) {
      alert("Por favor, preencha seu nome completo.");
      return;
    }
    if (!telefoneTutor.trim()) {
      alert("Por favor, preencha seu telefone para contato.");
      return;
    }
    if (!nomePet.trim()) {
      alert("Por favor, preencha o nome do pet.");
      return;
    }

    const dateISO = `${currentDate.getFullYear()}-${String(
      currentDate.getMonth() + 1
    ).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;

    // Montar data/hora ISO para o backend (ex: 2025-11-22T09:00:00)
    const dataHora = `${dateISO}T${time}:00`;

    let petImageFilename = null;
    try {
      // Se o usuário selecionou uma imagem do pet, faz upload antes de criar a consulta
      if (petImage && petImage.uri) {
        setPetImageUploading(true);
        const formData = new FormData();
        if (Platform.OS === 'web') {
          const response = await fetch(petImage.uri);
          const blob = await response.blob();
          formData.append('petImage', blob, petImage.fileName || 'pet.jpg');
        } else {
          formData.append('petImage', {
            uri: petImage.uri,
            name: petImage.fileName || petImage.uri.split('/').pop() || 'pet.jpg',
            type: petImage.type || 'image/jpeg',
          } as any);
        }
        const uploadResp = await axios.post(
          `${BASE_API}/uploads/pet`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' },
          }
        );
        petImageFilename = uploadResp.data.filename;
        setPetImageUploading(false);
      }

      // Tenta criar a consulta no backend
      const userUid = auth.currentUser ? auth.currentUser.uid : null;
      const resp = await axios.post(`${BASE_API}/consultas`, {
        dataHora,
        status: "agendada",
        observacoes: "",
        userId: null,
        userUid,
        veterinarioId: localVet?.id ?? initialVet?.id,
        servicoId: service.id ?? service.id,
        nomeTutor,
        telefoneTutor,
        nomePet,
        petImage: petImageFilename,
      });

      // Usar o registro retornado pelo servidor para manter id e userUid sincronizados
      const created = resp.data;
      console.log("[ScheduleScreen] created reserva:", created);
      addReservationWithId({
        id: String(created.id),
        vetName: created?.Veterinario?.nome || localVet?.nome || initialVet?.nome,
        serviceName: created?.Servico?.nome || service.name,
        dateISO,
        time: time,
        userUid: created.userUid || userUid || undefined,
      });

      // Navega para a aba Calendar substituindo a pilha
      navigation.dispatch(
        StackActions.replace("Main", {
          screen: "Calendar",
        })
      );
    } catch (err) {
      setPetImageUploading(false);
      console.error("Erro ao criar reserva:", err);
      // Mostrar resposta do servidor quando disponível
      if (axios.isAxiosError(err) && err.response) {
        console.warn('Server response:', err.response.data);
        if (err.response.status === 409) {
          alert("Esse horário já está reservado.");
          return;
        }
        const serverMsg = err.response.data && err.response.data.error ? err.response.data.error : JSON.stringify(err.response.data);
        alert(`Falha ao criar reserva: ${serverMsg}`);
        return;
      }

      alert("Não foi possível criar a reserva no servidor. Tente novamente.");
    }
  };

  // Função para selecionar a imagem do pet
  const pickPetImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Permissão de acesso à galeria negada.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.7 });
    if (!result) return;
    if (result.canceled) return;
    const asset = Array.isArray(result.assets) ? result.assets[0] : result;
    setPetImage(asset);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors[appTheme].background }]}> 
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
            <FontAwesome5 name="arrow-left" size={24} color={theme.colors[appTheme].primaryDark} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.colors[appTheme].primaryDark }]}>Fazer uma reserva</Text>
        </View>
        <View style={styles.content}>
          <Text style={[styles.vetTitle, { color: theme.colors[appTheme].text }]}>{localVet?.nome || initialVet?.nome}</Text>

          {/* Campos extras do tutor/pet */}
          <TextInput
            placeholder="Seu nome completo"
            value={nomeTutor}
            onChangeText={setNomeTutor}
            style={[styles.input, { color: theme.colors[appTheme].text }]}
            placeholderTextColor={theme.colors[appTheme].gray}
          />
          <TextInput
            placeholder="Telefone para contato"
            value={telefoneTutor}
            onChangeText={setTelefoneTutor}
            style={[styles.input, { color: theme.colors[appTheme].text }]}
            keyboardType="phone-pad"
            placeholderTextColor={theme.colors[appTheme].gray}
          />
          <TextInput
            placeholder="Nome do pet"
            value={nomePet}
            onChangeText={setNomePet}
            style={[styles.input, { color: theme.colors[appTheme].text }]}
            autoCorrect={false}
            autoCapitalize="words"
            placeholderTextColor={theme.colors[appTheme].gray}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <TouchableOpacity onPress={pickPetImage} style={{ padding: 8, backgroundColor: theme.colors[appTheme].primary, borderRadius: 8, marginRight: 12 }}>
              <Text style={{ color: '#fff' }}>{petImage ? 'Trocar foto do pet' : 'Selecionar foto do pet'}</Text>
            </TouchableOpacity>
            {petImageUploading && <ActivityIndicator size="small" color={theme.colors[appTheme].primary} />}
            {petImage && petImage.uri && (
              <Image source={{ uri: petImage.uri }} style={{ width: 56, height: 56, borderRadius: 8 }} />
            )}
          </View>

          <View style={[styles.calendarCard, { 
            backgroundColor: theme.colors[appTheme].surface,
            shadowColor: appTheme === 'dark' ? '#000' : '#000',
          }]}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={goToPreviousMonth} disabled={isPastMonth}>
                <FontAwesome5 name="chevron-left" size={18} color={isPastMonth ? theme.colors[appTheme].grayLight : theme.colors[appTheme].gray} />
              </TouchableOpacity>
              <Text style={[styles.month, { color: theme.colors[appTheme].gray }]}>
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </Text>
              <TouchableOpacity onPress={goToNextMonth}>
                <FontAwesome5 name="chevron-right" size={18} color={theme.colors[appTheme].gray} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.weekDaysRow}>
              {WEEK_DAYS.map((day, index) => (
                <Text key={index} style={[styles.weekDayText, { color: theme.colors[appTheme].gray }]}>{day}</Text>
              ))}
            </View>

            <View style={styles.grid}>
              {days.map((d, index) => {
                const available = d !== null && isDayAvailable(d);
                const isSelected = selectedDay === d;
                return (
                  <TouchableOpacity
                    key={index}
                    onPress={() => setSelectedDay(d)}
                    disabled={!available}
                    style={[
                      styles.day,
                      d === null && styles.dayHidden,
                      available && !isSelected ? {
                          borderWidth: 1,
                          borderColor: theme.colors[appTheme].primaryDark,
                        }
                        : null,
                      available && isSelected ? {
                          backgroundColor: theme.colors[appTheme].primaryDark,
                          shadowColor: "#000",
                          shadowOpacity: 0.12,
                          elevation: 3,
                        }
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        !available ? styles.dayTextUnavailable : null,
                        isSelected ? styles.dayTextActive : null,
                        isSelected ? { color: 'white' } : null,
                        { color: !available ? theme.colors[appTheme].gray : theme.colors[appTheme].text }
                      ]}
                    >
                      {d}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={[styles.sectionLabel, { color: theme.colors[appTheme].gray }]}>Horário</Text>
          <View style={styles.timesRow}>
            {!selectedDay && (
              <Text style={{ color: theme.colors[appTheme].gray, marginBottom: 8 }}>Selecione um dia no calendário para ver horários disponíveis.</Text>
            )}

            {selectedDay && (() => {
              const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), selectedDay);
              const dayOfWeek = date.getDay();
              const timesListRaw = localVet?.availableTimes ?? localVet?.available_times ?? [];
              const timesList = Array.isArray(timesListRaw)
                ? timesListRaw
                : typeof timesListRaw === 'string'
                  ? timesListRaw.split(',').map((t:any) => String(t).trim()).filter(Boolean)
                  : [];
              const availableDaysCheck = localVet?.availableDays || localVet?.available_days || [];
              let allowed = true;
              if (Array.isArray(availableDaysCheck) && availableDaysCheck.length > 0) {
                if (typeof availableDaysCheck[0] === 'number') allowed = availableDaysCheck.includes(dayOfWeek);
                else {
                  const DAY_NAMES = ['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
                  allowed = availableDaysCheck.map((d:any)=>String(d).toLowerCase()).includes(DAY_NAMES[dayOfWeek]);
                }
              }

              if (!allowed) {
                return <Text style={{ color: theme.colors[appTheme].gray }}>Nenhum horário disponível para o dia selecionado.</Text>;
              }

              return timesList.length === 0 ? (
                <Text style={{ color: theme.colors[appTheme].gray }}>Nenhum horário configurado pelo veterinário.</Text>
              ) : (
                timesList.map((t: string, index: number) => {
                  const disabled = false; // já filtramos por dia
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.timePill,
                        time === t ? styles.timePillActive : null,
                        {
                          backgroundColor: time === t ? theme.colors[appTheme].primaryDark : theme.colors[appTheme].surface,
                          borderColor: appTheme === 'dark' ? theme.colors[appTheme].border : '#eee',
                          opacity: disabled ? 0.5 : 1,
                        },
                      ]}
                      onPress={() => !disabled && setTime(t)}
                    >
                      <Text
                        style={[
                          styles.timeText,
                          time === t ? styles.timeTextActive : null,
                          { color: time === t ? 'white' : theme.colors[appTheme].text },
                        ]}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              );
            })()}
          </View>
        </View>

        <View style={styles.footer}>
          <PrimaryButton
            title="Confirmar reserva"
            onPress={confirm}
            disabled={selectedDay === null || selectedDay === undefined || !time}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: "transparent",
  },
  back: { position: "absolute", left: 16, top: 18, padding: 8 },
  headerTitle: {
    fontWeight: "800",
    fontSize: theme.typography.h2,
  },
  content: { flex: 1, padding: 16 },
  vetTitle: { fontWeight: "700", marginBottom: 12 },
  calendarCard: {
    borderRadius: 12,
    padding: 14,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  month: { fontWeight: "700", fontSize: 16 },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 10,
  },
  weekDayText: {
    fontWeight: 'bold',
    fontSize: 12,
    flex: 1,
    textAlign: 'center',
  },
  grid: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
  },
  day: {
    width: "14.28%",
    aspectRatio: 1,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  dayHidden: {
    opacity: 0,
  },
  dayText: {},
  dayTextActive: { fontWeight: "700" },
  dayTextUnavailable: {},
  sectionLabel: {
    marginTop: 18,
    marginBottom: 8,
    fontWeight: "700",
  },
  timesRow: { flexDirection: "row", flexWrap: "wrap" },
  timePill: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginRight: 10,
    marginBottom: 10,
    borderWidth: 1,
  },
  timePillActive: {},
  timeText: {},
  timeTextActive: { fontWeight: "700" },
  footer: { padding: 16, backgroundColor: "transparent" },
  input: {
    height: 48,
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
});