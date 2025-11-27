import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Image } from 'react-native';
import axios from 'axios';
import { useRoute, useNavigation } from '@react-navigation/native';
import { BASE_API } from '../config/apiConfig';
import { useTheme } from '../components/ThemeContext';
import { auth } from '../lib/firebaseConfig';
import { FontAwesome5 } from '@expo/vector-icons';
import { theme } from '../lib/theme';

export default function VetAppointments() {
  const route: any = useRoute();
  const navigation: any = useNavigation();
  const { vetId } = route.params ?? {};
  const { theme: appTheme, toggleTheme } = useTheme();
    // Função de logout
    const handleLogout = async () => {
      try {
        await auth.signOut();
        navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
      } catch (e) {
        alert('Erro ao sair da conta.');
      }
    };
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!vetId) return;
    setLoading(true);
    try {
      const resp = await axios.get(`${BASE_API}/consultas?veterinarioId=${vetId}`);
      setAppointments(resp.data || []);
    } catch (err) {
      console.error('Erro ao carregar consultas do vet:', err);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [vetId]);

  useEffect(() => { load(); }, [load]);

  const renderItem = ({ item }: { item: any }) => {
    const dt = new Date(item.dataHora);
    const dateStr = dt.toLocaleDateString();
    const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userName = item.nomeTutor || item.User?.nome || '';
    const userPhone = item.telefoneTutor || item.User?.telefone || '';
    const nomePet = item.nomePet || '';
    const petImage = item.petImage ? `${BASE_API.replace(/\/api\/?$/, '')}/uploads/${item.petImage}` : null;
    const serviceName = item.Servico?.nome || 'Serviço';
    const status = item.status || (item.status && item.status.toUpperCase()) || 'agendada';

    return (
      <View style={[styles.card, { backgroundColor: theme.colors[appTheme].surface, borderColor: theme.colors[appTheme].border }]}> 
        <View style={styles.cardHeader}>
          <Text style={[styles.cardDate, { color: theme.colors[appTheme].text }]}>{dateStr}</Text>
          <Text style={[styles.cardTime, { color: theme.colors[appTheme].primary }]}>{timeStr}</Text>
        </View>
        <Text style={[styles.cardService, { color: theme.colors[appTheme].text }]}>{serviceName}</Text>
        <View style={styles.cardUserRow}>
          {petImage && (
            <Image source={{ uri: petImage }} style={{ width: 56, height: 56, borderRadius: 8, marginRight: 10 }} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: theme.colors[appTheme].text }}>
              Tutor: {userName || 'Usuário'}
            </Text>
            {userPhone ? <Text style={{ color: theme.colors[appTheme].gray }}>Telefone: {userPhone}</Text> : null}
            {nomePet ? <Text style={{ color: theme.colors[appTheme].gray }}>Pet: {nomePet}</Text> : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: theme.colors[appTheme].gray }}>{status}</Text>
          </View>
        </View>
        {item.observacoes ? <Text style={{ marginTop: 8, color: theme.colors[appTheme].text }}>{item.observacoes}</Text> : null}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors[appTheme].background }]}> 
      <View style={[styles.headerRow, { paddingTop: 28, paddingBottom: 6 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { padding: 12, marginTop: 12 }]}> 
          <Text style={{ color: theme.colors[appTheme].primary }}>Voltar</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors[appTheme].text }]}>Consultas agendadas</Text>
        {/* Botão de alternância de tema */}
        <TouchableOpacity onPress={toggleTheme} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name={appTheme === 'dark' ? 'sun' : 'moon'} size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
        {/* Botão de logout */}
        <TouchableOpacity onPress={handleLogout} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name="sign-out-alt" size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
      </View>

      {appointments.length === 0 && !loading ? (
        <Text style={{ color: theme.colors[appTheme].gray, marginTop:12 }}>Nenhuma consulta encontrada.</Text>
      ) : (
        <FlatList
          data={appointments}
          keyExtractor={(i) => String(i.id)}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, padding:16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  backBtn: { padding: 8, marginRight: 8 },
  title: { fontSize:18, fontWeight:'700', flex: 1 },
  row: { padding:12, borderRadius:8, marginTop:12, borderWidth:1 },
  card: { padding:12, borderRadius:10, marginTop:12, borderWidth:1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardDate: { fontSize:14, fontWeight:'700' },
  cardTime: { fontSize:14, fontWeight:'700' },
  cardService: { fontSize:16, marginBottom:6 },
  cardUserRow: { flexDirection: 'row', alignItems: 'center' },
  userAvatar: { width:40, height:40, borderRadius:20, marginRight:8 },
});
