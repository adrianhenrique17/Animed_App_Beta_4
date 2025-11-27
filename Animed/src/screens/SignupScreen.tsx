import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Image,
  Linking,
  Platform,
  ScrollView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { theme } from "../lib/theme";
import PrimaryButton from "../components/PrimaryButton";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../lib/firebaseConfig";
import axios from "axios";
import { BASE_API } from "../config/apiConfig";
import { useTheme } from "../components/ThemeContext";

export default function SignupScreen() {
  const navigation: any = useNavigation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isVet, setIsVet] = useState(false);
  const [crmv, setCrmv] = useState("");
  const [telefone, setTelefone] = useState("");
  const [especialidade, setEspecialidade] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const { theme: appTheme } = useTheme();

  const handleSignup = async () => {
    if (!email || !password) {
      alert("Preencha todos os campos");
      return;
    }
    if (!termsAccepted) {
      alert("Você deve aceitar os Termos de Serviço e Políticas de Privacidade.");
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      if (name) {
        await updateProfile(userCredential.user, { displayName: name });
      }
      // Após criar o usuário no Firebase, criar/atualizar registro no backend
      try {
        const uid = userCredential.user.uid;
        const payload: any = {
          nome: name,
          email,
          uid,
        };
        if (isVet) {
          payload.tipo = "vet";
          payload.status_aprovacao = "PENDENTE";
          if (crmv) payload.crmv = crmv;
          if (telefone) payload.telefone = telefone;
          if (especialidade) payload.especialidade = especialidade;
          if (cep) payload.cep = cep;
          if (endereco) payload.endereco = endereco;
        } else {
          payload.tipo = "tutor";
          payload.status_aprovacao = "APROVADO";
        }

        await axios.post(`${BASE_API}/users`, payload);
      } catch (err) {
        console.error("Erro ao criar usuário no backend:", err.message || err);
      }
      console.log("Usuário criado:", userCredential.user);
      navigation.replace("Login");
    } catch (error: any) {
      console.log("Erro ao criar conta:", error.message);
      alert("Erro: " + error.message);
    }
  };

  const handleLinkPress = async () => {
    
    const url = 'https://drive.google.com/file/d/1VMKdHuyyylPJCreyKtB_aTXY3M8KWFGK/view?usp=drive_link';

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        console.log(`Não é possível abrir o link: ${url}`);
        alert("Não foi possível abrir o documento. Verifique sua conexão ou tente novamente mais tarde.");
      }
    } catch (error) {
      console.error("Erro ao abrir o link:", error);
      alert("Ocorreu um erro ao tentar abrir o documento.");
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors[appTheme].background }}
      contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', padding: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.logoContainer}>
        <Image
          source={require("../img/Logo1.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.logoTitle, { color: theme.colors[appTheme].primaryDark }]}>Criar Conta</Text>
      </View>

      <View style={styles.form}>
        <TextInput
          placeholder="Nome"
          placeholderTextColor={theme.colors[appTheme].gray}
          value={name}
          onChangeText={setName}
          style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
        />
        <TextInput
          placeholder="E-mail"
          placeholderTextColor={theme.colors[appTheme].gray}
          value={email}
          onChangeText={setEmail}
          style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextInput
          placeholder="Senha"
          placeholderTextColor={theme.colors[appTheme].gray}
          value={password}
          onChangeText={setPassword}
          style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
          secureTextEntry
        />
        <View style={styles.vetRow}>
          <TouchableOpacity
            style={[styles.checkbox, { borderColor: theme.colors[appTheme].gray }]}
            onPress={() => setIsVet(!isVet)}
          >
            {isVet && <View style={[styles.checkboxInner, { backgroundColor: theme.colors[appTheme].primary }]} />}
          </TouchableOpacity>
          <Text style={{ color: theme.colors[appTheme].textPrimary, marginTop: 2 }}>Sou Veterinário</Text>
        </View>
        {isVet && (
          <>
            <TextInput
              placeholder="CRMV"
              placeholderTextColor={theme.colors[appTheme].gray}
              value={crmv}
              onChangeText={setCrmv}
              style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
            />
            <TextInput
              placeholder="Telefone"
              placeholderTextColor={theme.colors[appTheme].gray}
              value={telefone}
              onChangeText={setTelefone}
              style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
            />
            <TextInput
              placeholder="Especialidade"
              placeholderTextColor={theme.colors[appTheme].gray}
              value={especialidade}
              onChangeText={setEspecialidade}
              style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
            />
            <TextInput
              placeholder="CEP"
              placeholderTextColor={theme.colors[appTheme].gray}
              value={cep}
              onChangeText={setCep}
              style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
              keyboardType="numeric"
              maxLength={9}
            />
            <TextInput
              placeholder="Endereço (Rua, número, bairro)"
              placeholderTextColor={theme.colors[appTheme].gray}
              value={endereco}
              onChangeText={setEndereco}
              style={[styles.input, { color: theme.colors[appTheme].textPrimary }]}
            />
          </>
        )}
        <PrimaryButton title="Criar Conta" onPress={handleSignup} />
      </View>

      <View style={styles.bottomContainer}>
        <View style={styles.termsContainer}>
          <TouchableOpacity
            style={[styles.checkbox, { borderColor: theme.colors[appTheme].gray }]}
            onPress={() => setTermsAccepted(!termsAccepted)}
          >
            {termsAccepted && <View style={[styles.checkboxInner, { backgroundColor: theme.colors[appTheme].primary }]} />}
          </TouchableOpacity>
          <Text style={[styles.termsText, { color: theme.colors[appTheme].textSecondary }]}> 
            Eu aceito os{" "}
            <Text
              style={[styles.linkText, { color: theme.colors[appTheme].primary }]}
              onPress={handleLinkPress}
            >
              Termos de serviço
            </Text>{" "}
            e{"\n"}
            <Text
              style={[styles.linkText, { color: theme.colors[appTheme].primary }]}
              onPress={handleLinkPress}
            >
              Políticas de privacidade
            </Text>
          </Text>
        </View>

        <View style={styles.linkContainer}>
          <Text style={[styles.alreadyHaveAccountText, { color: theme.colors[appTheme].gray }]}>Já tenho conta.</Text>
          <TouchableOpacity onPress={() => navigation.navigate("Login")}> 
            <Text style={[styles.loginLink, { color: theme.colors[appTheme].primary }]}> Fazer login.</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    padding: 24,
    justifyContent: "space-between",
  },
  logoContainer: {
    alignItems: "center",
    marginTop: 40,
    marginBottom: 20,
  },
  logo: {
    width: 150,
    height: 150,
  },
  logoTitle: {
    fontSize: 28,
    fontWeight: "800",
  },
  form: {
    width: "100%",
    marginTop: 30,
  },
  vetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  input: {
    backgroundColor: "transparent",
    padding: 12,
    borderBottomColor: theme.colors.light.accent, 
    borderBottomWidth: 2,
    marginBottom: 24,
  },
  bottomContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  termsContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  termsText: {
    fontSize: 14,
  },
  linkText: {
    fontWeight: "bold",
  },
  linkContainer: {
    flexDirection: "row",
    justifyContent: "center",
  },
  alreadyHaveAccountText: {
    fontSize: 14,
  },
  loginLink: {
    fontWeight: "bold",
    fontSize: 14,
  },
});