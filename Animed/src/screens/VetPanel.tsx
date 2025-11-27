import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, Image, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { BASE_API } from '../config/apiConfig';
import { auth } from '../lib/firebaseConfig';
import { useTheme } from '../components/ThemeContext';
import { FontAwesome5 } from '@expo/vector-icons';

import { theme } from '../lib/theme';

export default function VetPanel() {


  const { theme: appTheme, toggleTheme } = useTheme();
  const navigation: any = useNavigation();
  const [vet, setVet] = useState<any>(null);
  const [daysText, setDaysText] = useState('');
  const [timesText, setTimesText] = useState('');
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [newTimeText, setNewTimeText] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');

  // Função de logout
  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (e) {
      alert('Erro ao sair da conta.');
    }
  };

  const load = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const resp = await axios.get(`${BASE_API}/users?uid=${user.uid}`);
      const u = resp.data;
      if (u && u.veterinario) {
        // normalizar avatar (pode ser filename, data URI ou URL completa)
        const base = BASE_API.replace(/\/api\/?$/, '');
        let avatarVal = u.veterinario.avatar || null;
        if (avatarVal && typeof avatarVal === 'string') {
          if (avatarVal.startsWith('data:')) {
            // mantém
          } else if (/^https?:\/\//i.test(avatarVal)) {
            // mantém
          } else {
            avatarVal = `${base}/uploads/${avatarVal}`;
          }
        }
        setVet({ ...u.veterinario, avatar: avatarVal });
        // mostrar nomes dos dias se disponíveis forem números
        let ad: any = u.veterinario.available_days ?? u.veterinario.availableDays ?? [];
        if (!Array.isArray(ad)) {
          if (typeof ad === 'string') ad = ad.split(',').map((s:string)=>s.trim()).filter(Boolean);
          else ad = [];
        }
        const DAY_NAMES = ['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
        const daysDisplay = (ad || []).map((d:any) => typeof d === 'number' ? DAY_NAMES[d] : String(d)).join(',');
        setDaysText(daysDisplay);
        // popular selectedDays como índices (0-6)
        const selectedNums: number[] = (ad || []).map((d:any) => {
          if (typeof d === 'number') return d;
          const idx = DAY_NAMES.indexOf(String(d).toLowerCase());
          return idx >= 0 ? idx : -1;
        }).filter((n:any)=>n>=0);
        setSelectedDays(selectedNums);

        let at: any = u.veterinario.available_times ?? u.veterinario.availableTimes ?? [];
        if (!Array.isArray(at)) {
          if (typeof at === 'string') at = at.split(',').map((s:string)=>s.trim()).filter(Boolean);
          else at = [];
        }
        setTimesText((at || []).join(','));
        setAvailableTimes((at || []).map((t:string)=>t));
      }
    } catch (err) {
      console.error('Erro ao carregar vet:', err);
    }
  };

  useEffect(() => { load(); }, []);

  const saveAvailability = async () => {
    if (!vet) return;
    const DAY_MAP: any = {
      'domingo':0,'dom':0,
      'segunda':1,'seg':1,'segunda-feira':1,
      'terca':2,'terça':2,'ter':2,'terca-feira':2,
      'quarta':3,'qua':3,'quarta-feira':3,
      'quinta':4,'qui':4,'quinta-feira':4,
      'sexta':5,'sex':5,'sexta-feira':5,
      'sabado':6,'sábado':6,'sab':6,'sabado-feira':6
    };

    // preferir selectedDays quando presente (UI de botões)
    const days = (selectedDays && selectedDays.length > 0)
      ? selectedDays
      : daysText.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).map(s => {
          if (/^\d+$/.test(s)) return Number(s);
          return DAY_MAP[s] ?? s;
        }).filter(Boolean);

    // usar availableTimes (array) se houver
    const times = (availableTimes && availableTimes.length > 0)
      ? availableTimes.map(t => t.substr(0,5))
      : timesText.split(',').map(s => s.trim()).filter(Boolean).map(t => t.substr(0,5));
    try {
      await axios.put(`${BASE_API}/veterinarios/${vet.id}`, { available_days: days, available_times: times });
      alert('Disponibilidade atualizada');
      load();
    } catch (err) {
      console.error('Erro ao salvar disponibilidade:', err);
      alert('Erro ao salvar');
    }
  };

  const addService = async () => {
    if (!vet) return;
    if (!serviceName) { alert('Digite nome do serviço'); return; }
    try {
      await axios.post(`${BASE_API}/servicos`, { nome: serviceName, preco: Number(servicePrice) || 0, veterinarioId: vet.id });
      setServiceName(''); setServicePrice('');
      load();
    } catch (err) {
      console.error('Erro ao adicionar serviço:', err);
      alert('Erro ao adicionar serviço');
    }
  };

  const toggleDay = (dayIndex: number) => {
    setSelectedDays(prev => {
      if (prev.includes(dayIndex)) return prev.filter(d => d !== dayIndex);
      return [...prev, dayIndex].sort();
    });
  };

  const addTime = () => {
    const t = newTimeText.trim().substr(0,5);
    if (!t) return;
    // validar formato HH:MM simples
    if (!/^\d{1,2}:\d{2}$/.test(t)) { alert('Formato de horário inválido (ex: 14:30)'); return; }
    if (availableTimes.includes(t)) { alert('Horário já adicionado'); setNewTimeText(''); return; }
    setAvailableTimes(prev => [...prev, t].sort());
    setNewTimeText('');
  };

  const removeTime = (t: string) => {
    setAvailableTimes(prev => prev.filter(x => x !== t));
  };

  const pickAndUploadImage = async () => {
    if (!vet) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { alert('Permissão de acesso à galeria negada.'); return; }

    const mediaTypesConst = (ImagePicker as any).MediaType?.Images ?? (ImagePicker as any).MediaTypeOptions?.Images ?? undefined;
    const opts: any = { quality: 0.7 };
    if (mediaTypesConst) opts.mediaTypes = mediaTypesConst;

    const result = await ImagePicker.launchImageLibraryAsync(opts);
    if (!result) return;
    if ((result as any).canceled || (result as any).cancelled) return;

    try {
      const asset = Array.isArray((result as any).assets) ? (result as any).assets[0] : (result as any);
      const uri = asset?.uri || asset?.localUri;
      if (!uri) throw new Error('URI da imagem não disponível');

      const uriParts = uri.split('/');
      const name = uriParts[uriParts.length - 1] || `photo_${Date.now()}.jpg`;
      const match = name.match(/\.([0-9a-z]+)(?:[?#]|$)/i);
      const type = match ? `image/${match[1]}` : 'image/jpeg';


      const formData = new FormData();
      if (typeof window !== 'undefined' && window.File && asset?.uri) {
        // Web: precisa ser File
        const response = await fetch(uri);
        const blob = await response.blob();
        const file = new File([blob], name, { type });
        formData.append('avatar', file);
      } else {
        // Mobile/Native
        // @ts-ignore
        formData.append('avatar', { uri, name, type });
      }

      const token = await auth.currentUser?.getIdToken();
      let resp;
      if (typeof window !== 'undefined' && window?.FormData && window?.fetch) {
        // Web: NÃO definir Content-Type, o navegador faz isso corretamente
        resp = await fetch(`${BASE_API}/veterinarios/${vet.id}/avatar`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData as any,
        });
      } else {
        // Mobile/Native: pode definir Content-Type
        resp = await fetch(`${BASE_API}/veterinarios/${vet.id}/avatar`, {
          method: 'POST',
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`,
          },
          body: formData as any,
        });
      }

      if (resp.status === 401) {
        const newToken = await auth.currentUser?.getIdToken(true);
        resp = await fetch(`${BASE_API}/veterinarios/${vet.id}/avatar`, {
          method: 'POST',
          headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${newToken}` },
          body: formData as any,
        });
      }

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(txt || 'Upload falhou');
      }

      // tentar ler JSON de resposta e atualizar avatar localmente para exibição imediata
      try {
        const json = await resp.json();
        const base = BASE_API.replace(/\/api\/?$/, '');
        if (json && json.avatar) {
          let av = json.avatar;
          if (typeof av === 'string' && !av.startsWith('data:') && !/^https?:\/\//i.test(av)) {
            av = `${base}/uploads/${av}`;
          }
          setVet(prev => ({ ...prev, avatar: av }));
        } else {
          // se não houver campo avatar, usar uri local para exibir imediatamente
          setVet(prev => ({ ...prev, avatar: uri }));
        }
      } catch (_) {
        // se não for JSON, usar uri local
        setVet(prev => ({ ...prev, avatar: uri }));
      }

      alert('Avatar enviado com sucesso');
    } catch (err) {
      console.error('Erro upload avatar:', err);
      alert('Erro ao enviar avatar.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors[appTheme].background }]}> 
      <View style={[styles.header, { backgroundColor: theme.colors[appTheme].surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}> 
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.colors[appTheme].text }]}>Painel Veterinário</Text>
          <Text style={[styles.subtitleSmall, { color: theme.colors[appTheme].gray }]}>Gerencie seu perfil, disponibilidade e serviços</Text>
        </View>
        {/* Botão de alternância de tema */}
        <TouchableOpacity onPress={toggleTheme} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name={appTheme === 'dark' ? 'sun' : 'moon'} size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
        {/* Botão de logout */}
        <TouchableOpacity onPress={handleLogout} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name="sign-out-alt" size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
      </View>
      {!vet && <Text style={{ color: theme.colors[appTheme].textSecondary }}>Nenhum registro de veterinário encontrado.</Text>}
      {vet && (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <View style={{ alignItems: 'center', marginBottom: 16 }}>
            <View style={styles.avatarWrap}>
              <Image
                source={vet.avatar ? { uri: vet.avatar } : require('../img/Logo1.png')}
                style={styles.avatarLarge}
                resizeMode="cover"
              />
            </View>
            <TouchableOpacity onPress={pickAndUploadImage} style={[styles.smallButton, { backgroundColor: theme.colors[appTheme].primary }]}> 
              <Text style={{ color: '#fff', fontWeight: '600' }}>Alterar foto</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.rightCol}>
            <Text
              style={[
                styles.vetName,
                { color: theme.colors.text, textAlign: 'left' },
              ]}
            >
              {vet?.nome || vet?.displayName || 'Veterinário'}
            </Text>
            <Text
              style={[
                styles.vetMeta,
                { color: theme.colors.text, opacity: 0.95, marginTop: 6 },
              ]}
            >
              {`Bem vindo(a) ${vet?.nome || vet?.displayName || ''}`}
            </Text>
          </View>

          {/* Seletor de dias da semana */}
          <Text style={[styles.label, { color: theme.colors[appTheme].textPrimary, marginTop:16 }]}>Dias de atendimento</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginBottom: 8 }}>
            {['Dom','Seg','Ter','Qua','Qui','Sex','Sab'].map((d, idx) => (
              <TouchableOpacity
                key={d}
                onPress={() => toggleDay(idx)}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 16,
                  marginRight: 6,
                  marginBottom: 6,
                  backgroundColor: selectedDays.includes(idx) ? theme.colors[appTheme].primary : theme.colors[appTheme].surface,
                  borderWidth: 1,
                  borderColor: theme.colors[appTheme].border,
                }}
              >
                <Text style={{ color: selectedDays.includes(idx) ? '#fff' : theme.colors[appTheme].text }}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: theme.colors[appTheme].textPrimary, marginTop:12 }]}>Horários disponíveis</Text>
          <View style={{ flexDirection:'row', alignItems:'center', marginTop:8 }}>
            <TextInput placeholder='ex: 14:30' value={newTimeText} onChangeText={setNewTimeText} style={[styles.input, { flex:1, marginRight:8, color: theme.colors[appTheme].textPrimary }]} />
            <TouchableOpacity onPress={addTime} style={[styles.smallButton, { backgroundColor: theme.colors[appTheme].primary }]}>
              <Text style={{ color:'#fff', fontWeight:'600' }}>Adicionar</Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection:'row', flexWrap:'wrap', marginTop:10 }}>
            {availableTimes.map(t => (
              <View key={t} style={{ flexDirection:'row', alignItems:'center', paddingHorizontal:10, paddingVertical:6, margin:4, backgroundColor: theme.colors[appTheme].surface, borderRadius:20, borderWidth:1, borderColor: theme.colors[appTheme].border }}>
                <Text style={{ color: theme.colors[appTheme].text }}>{t}</Text>
                <TouchableOpacity onPress={()=>removeTime(t)} style={{ marginLeft:8 }}>
                  <Text style={{ color: theme.colors[appTheme].primary, fontWeight:'700' }}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
          {/* Removed raw JSON input fields to avoid duplication. Save button moved up under Horários disponíveis. */}
          <View style={styles.section}>
            <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors[appTheme].primary }]} onPress={saveAvailability}>
              <Text style={{color:'#fff'}}>Salvar Disponibilidade</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors[appTheme].surface, borderWidth:1, borderColor: theme.colors[appTheme].border }]} onPress={() => navigation.navigate('VetAppointments', { vetId: vet.id })}>
              <Text style={{color: theme.colors[appTheme].textPrimary}}>Ver Consultas</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.section}>
            <Text style={[styles.subtitle, { color: theme.colors[appTheme].textPrimary }]}>Serviços</Text>

            {(vet.services || []).map((item:any) => (
              <View key={item.id} style={[styles.serviceRow, { backgroundColor: theme.colors[appTheme].surface, borderColor: theme.colors[appTheme].border }]}> 
                <Text style={{color:theme.colors[appTheme].textPrimary}}>{item.nome} — R$ {item.preco}</Text>
              </View>
            ))}

            <TextInput placeholder='Nome do serviço' value={serviceName} onChangeText={setServiceName} style={[styles.input, { color: theme.colors[appTheme].textPrimary }]} />
            <TextInput placeholder='Preço' value={servicePrice} onChangeText={setServicePrice} style={[styles.input, { color: theme.colors[appTheme].textPrimary }]} keyboardType='numeric' />
            <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors[appTheme].primary }]} onPress={addService}><Text style={{color:'#fff'}}>Adicionar Serviço</Text></TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, padding:16 },
  header: { padding:12, borderRadius:8, marginBottom:12, elevation:2 },
  title: { fontSize:20, fontWeight:'700', marginBottom:4 },
  subtitleSmall: { fontSize:12, marginBottom:0 },
  subtitle: { fontSize:16, marginTop:12, marginBottom:8 },
  label: { fontSize:14, marginTop:8 },
  input: { borderWidth:1, borderColor:'#ccc', padding:10, borderRadius:8, marginTop:8, marginBottom:8 },
  button: { padding:12, borderRadius:8, alignItems:'center', marginBottom:12, marginTop:8 },
  serviceRow: { paddingVertical:10, paddingHorizontal:12, borderRadius:8, marginBottom:8, borderWidth:1 },
  profileCard: { flexDirection: 'row', alignItems: 'center', padding:12, borderRadius:10, marginBottom:12, elevation:3 },
  leftCol: { width:140, alignItems:'center' },
  rightCol: { flex:1, paddingLeft:12 },
  avatarWrap: { width:112, height:112, borderRadius:12, overflow:'hidden', marginBottom:8, borderWidth:1 },
  avatarLarge: { width:112, height:112 },
  smallButton: { paddingVertical:8, paddingHorizontal:12, borderRadius:8 },
  vetName: { fontSize:18, fontWeight:'700' },
  vetMeta: { fontSize:13 },
  section: { marginBottom: 12 }
});
