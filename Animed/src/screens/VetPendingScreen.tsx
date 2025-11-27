import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../components/ThemeContext';
import { theme } from '../lib/theme';

export default function VetPendingScreen() {
  const { theme: appTheme } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors[appTheme].background }]}> 
      <Text style={[styles.title, { color: theme.colors[appTheme].primaryDark }]}>Cadastro em análise</Text>
      <Text style={[styles.text, { color: theme.colors[appTheme].textSecondary }]}>Seu cadastro como veterinário está em análise. Aguarde a aprovação do administrador.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 12 },
  text: { fontSize: 16, textAlign: 'center' },
});
