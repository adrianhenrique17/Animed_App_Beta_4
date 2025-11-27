import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { auth } from '../lib/firebaseConfig';
import axios from 'axios';
import { BASE_API } from '../config/apiConfig';
import { useTheme } from '../components/ThemeContext';
import { theme } from '../lib/theme';

export default function AdminScreen() {
  const { theme: appTheme, toggleTheme } = useTheme();
    // Função de logout
    const handleLogout = async () => {
      try {
        await auth.signOut();
        // Redireciona para tela de login
        // navigation pode não estar disponível, então use window.location ou ajuste conforme seu fluxo
        if (typeof window !== 'undefined') window.location.reload();
      } catch (e) {
        alert('Erro ao sair da conta.');
      }
    };
  const [pending, setPending] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadPending = async () => {
    setLoading(true);
    try {
      const resp = await axios.get(`${BASE_API}/users?tipo=vet&status_aprovacao=PENDENTE`);
      setPending(Array.isArray(resp.data) ? resp.data : []);
    } catch (err) {
      console.error('Erro ao carregar pendentes:', err.message || err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPending(); }, []);

  const approve = async (id: number) => {
    try {
      await axios.put(`${BASE_API}/users/${id}`, { status_aprovacao: 'APROVADO' });
      loadPending();
    } catch (err) {
      console.error('Erro ao aprovar:', err.message || err);
      alert('Erro ao aprovar usuário');
    }
  };

  const reject = async (id: number) => {
    try {
      await axios.put(`${BASE_API}/users/${id}`, { status_aprovacao: 'RECUSADO' });
      loadPending();
    } catch (err) {
      console.error('Erro ao recusar:', err.message || err);
      alert('Erro ao recusar usuário');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors[appTheme].background }]}> 
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
        <Text style={[styles.title, { color: theme.colors[appTheme].primaryDark, flex: 1 }]}>Painel Admin</Text>
        <TouchableOpacity onPress={toggleTheme} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name={appTheme === 'dark' ? 'sun' : 'moon'} size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={handleLogout} style={{ marginLeft: 8, padding: 8 }}>
          <FontAwesome5 name="sign-out-alt" size={20} color={theme.colors[appTheme].primary} />
        </TouchableOpacity>
      </View>
      <Text style={[styles.subtitle, { color: theme.colors[appTheme].textSecondary }]}>Veterinários pendentes</Text>

      <FlatList
        data={pending}
        keyExtractor={(item) => String(item.id)}
        refreshing={loading}
        onRefresh={loadPending}
        contentContainerStyle={{ paddingBottom: 32 }}
        renderItem={({ item }) => ( 
          <View style={[styles.card, { backgroundColor: theme.colors[appTheme].surface, borderColor: theme.colors[appTheme].border }]}> 
            <View style={styles.cardContent}>
              <Text style={[styles.name, { color: theme.colors[appTheme].textPrimary }]}>{item.nome}</Text>
              <Text style={[styles.meta, { color: theme.colors[appTheme].textSecondary }]} numberOfLines={1} ellipsizeMode="tail">{item.email}</Text>
              {item.veterinario && (
                <>
                  <Text style={styles.metaLine}><Text style={styles.metaLabel}>CRMV:</Text> <Text style={styles.metaValue}>{item.veterinario.crmv}</Text></Text>
                  <Text style={styles.metaLine}><Text style={styles.metaLabel}>Especialidade:</Text> <Text style={styles.metaValue}>{item.veterinario.especialidade}</Text></Text>
                  <Text style={[styles.metaLine, {flexWrap:'wrap'}]}><Text style={styles.metaLabel}>Endereço:</Text> <Text style={styles.metaValue}>{item.veterinario.endereco}</Text></Text>
                  <Text style={styles.metaLine}><Text style={styles.metaLabel}>Telefone:</Text> <Text style={styles.metaValue}>{item.veterinario.telefone}</Text></Text>
                  <Text style={styles.metaLine}><Text style={styles.metaLabel}>Status:</Text> <Text style={styles.metaValue}>{item.status_aprovacao}</Text></Text>
                </>
              )}
            </View>
            <View style={styles.buttonRowWrap}>
              <TouchableOpacity style={[styles.button, styles.buttonApprove, { marginBottom: 8 }]} onPress={() => approve(item.id)}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Aprovar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, styles.buttonReject]} onPress={() => reject(item.id)}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Recusar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  subtitle: { fontSize: 14, marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, elevation: 2 },
  card: {
    flexDirection: 'column',
    alignItems: 'stretch',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    elevation: 2,
    minWidth: 0,
    maxWidth: '100%',
  },
  cardContent: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    marginBottom: 16, // aumentei o espaçamento inferior
    gap: 2,
    minWidth: 0,
    maxWidth: '100%',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  button: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    minWidth: 90,
    alignItems: 'center',
    marginLeft: 0,
  buttonRowWrap: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 0,
    flexWrap: 'wrap',
    width: '100%',
  },
  button: {
    // ...outras propriedades...
    marginBottom: 0,
  },
  name: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  meta: { fontSize: 12, marginBottom: 2, maxWidth: '100%' },
  metaLine: { fontSize: 12, marginBottom: 2, flexWrap: 'wrap', width: '100%' },
    marginBottom: 0,
    flexShrink: 1,
    maxWidth: 120,
  },
  buttonApprove: {
    backgroundColor: '#27ae60',
    marginLeft: 0,
    marginRight: 8,
  },
  buttonReject: {
    backgroundColor: '#e74c3c',
    marginRight: 0,
  },
  metaLabel: { fontSize: 12, fontWeight: 'bold', color: '#888' },
  metaValue: { fontSize: 12, color: '#222' },
});
