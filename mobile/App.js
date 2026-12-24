// Made by Farbod Yekta.
import React, { useMemo, useState } from "react";
import { SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import db from "./data/nutrition.json";
import { analyzeProduct, FREE_PRESETS } from "./src/engine.js";

export default function App() {
  const [presetId, setPresetId] = useState("frosted-cereal");
  const preset = useMemo(() => db.presets.find((p) => p.id === presetId) || db.presets[0], [presetId]);
  const [customIngredients, setCustomIngredients] = useState(preset.ingredients);

  const analysis = useMemo(() => analyzeProduct({ ...preset, ingredients: customIngredients }, db), [preset, customIngredients]);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>NutritionLabel X-Ray</Text>
        <Text style={styles.sub}>Offline Ingredient &amp; Additive Scanner</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {db.presets.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.chip, presetId === p.id && styles.chipActive]}
              onPress={() => { setPresetId(p.id); setCustomIngredients(p.ingredients); }}
            >
              <Text style={styles.chipText}>{p.name}{FREE_PRESETS.has(p.id) ? "" : " (Pro)"}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.card}>
          <Text style={styles.score}>Score {analysis.score} ({analysis.grade}) · NOVA {analysis.nova.group}</Text>
          <Text style={styles.meta}>
            Sodium: {analysis.sodium.mgPerServing}mg ({analysis.sodium.pctDailyLimitServing}% DV) · Added Sugar: {analysis.sugars.addedSugarG}g ({analysis.sugars.aliasCount} aliases)
          </Text>
          <Text style={styles.meta}>
            Protein Value: {analysis.protein.costPerGramUsd != null ? "$" + analysis.protein.costPerGramUsd.toFixed(3) + "/g" : "N/A"}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ingredients</Text>
          <TextInput style={styles.input} multiline value={customIngredients} onChangeText={setCustomIngredients} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Flagged Additives ({analysis.additives.total})</Text>
          {analysis.additives.items.map((a) => (
            <View key={a.id} style={styles.flagRow}>
              <Text style={styles.flagName}>{a.name} [{a.severity.toUpperCase()}]</Text>
              <Text style={styles.flagWhy}>{a.why}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#091117" },
  container: { padding: 16, gap: 12 },
  title: { color: "#f8fafc", fontSize: 22, fontWeight: "800" },
  sub: { color: "#8fa9be", fontSize: 13 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: "#132432", marginRight: 8, borderWidth: 1, borderColor: "#2b4760" },
  chipActive: { borderColor: "#22c55e", backgroundColor: "#0f2e22" },
  chipText: { color: "#e6f0f7", fontSize: 12, fontWeight: "700" },
  card: { backgroundColor: "#0e1a24", borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#1d3244" },
  score: { color: "#22c55e", fontSize: 18, fontWeight: "800", marginBottom: 6 },
  meta: { color: "#cbd5e1", fontSize: 12.5, marginTop: 3 },
  cardTitle: { color: "#f8fafc", fontSize: 14, fontWeight: "700", marginBottom: 8 },
  input: { color: "#e6f0f7", backgroundColor: "#09131b", borderRadius: 8, padding: 10, minHeight: 72, borderWidth: 1, borderColor: "#2b4760" },
  flagRow: { marginBottom: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#1d3244" },
  flagName: { color: "#fca5a5", fontWeight: "700", fontSize: 13 },
  flagWhy: { color: "#94a3b8", fontSize: 12, marginTop: 2 },
});
