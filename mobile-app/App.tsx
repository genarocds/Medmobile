import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { base64ToBytes, DocumentError, importDocument, LIMITS } from "./src/documents";
import type { DocumentErrorCode, ImportWarning } from "./src/documents";
import { createNativeEngine, OcrError, recognizeImage } from "./src/ocr";
import type { OcrErrorCode } from "./src/ocr";
import { analyzeLocally, applyRedactions } from "./src/processing/engine";
import type { Finding, ProcessingResult } from "./src/processing/engine";

type Screen = "home" | "workspace" | "history" | "settings";
type Language = "en" | "es";
type HistoryItem = { id: string; name: string; date: string; piiCount: number; clinicalCount: number; sourceText: string; redactedText: string; findings: Finding[] };

const COPY = {
  en: {
    greeting: "Your documents, handled with care.",
    subtitle: "A private workspace for reviewing and preparing health information.",
    newDocument: "New document",
    importText: "Import a document",
    pasteText: "Paste or type text",
    sample: "Load sample",
    analyze: "Analyze text",
    analyzing: "Analyzing…",
    result: "Review results",
    redacted: "Redacted preview",
    findings: "Findings",
    identifiers: "Identifiers",
    clinical: "Clinical terms",
    share: "Share redacted copy",
    clear: "Clear workspace",
    home: "Home",
    workspace: "Workspace",
    history: "History",
    settings: "Settings",
    recent: "Recent work",
    noHistory: "Your processed documents will appear here.",
    language: "Language",
    privacy: "Privacy & safety",
    local: "Local preview",
    localBody: "This prototype analyzes text on this device. Nothing is uploaded to a Medmobile server. The current rules engine is not OpenMed and is not a validated de-identification tool.",
    limitation: "Prototype only — do not enter real patient information.",
    textPlaceholder: "Paste a synthetic or non-sensitive note here…",
    importHint: "Import .txt, .pdf or .docx files (up to 10 MB). Photos can be read with on-device text recognition. Scanned PDFs are not supported yet.",
    noFindings: "No matching patterns found. This does not mean the text is free of personal or medical information.",
    noResult: "Add text and run an analysis to see a review here.",
    empty: "No document loaded",
    ready: "Ready for review",
    basicEngine: "Basic local rules",
    notOpenMed: "Not OpenMed AI",
    source: "Source document",
    processed: "Processed",
    all: "All",
    continue: "Continue",
    exportTitle: "Redacted copy",
    exportError: "Could not create the shareable file. Please try again.",
    importError: "Could not read this file. Please choose a .txt, .pdf or .docx file.",
    scanCamera: "Scan with camera",
    scanPhoto: "Read a photo",
    ocrNoticeTitle: "Read text on this device",
    ocrNoticeIos: "The photo is read by Apple's on-device text recognition. It is not uploaded and Medmobile does not keep a copy after reading it.",
    ocrNoticeAndroid: "The photo is read on this device by Google ML Kit. It is not uploaded and Medmobile does not keep a copy after reading it. Google Play services may download the text-recognition model the first time, which needs an internet connection.",
    ocrContinue: "Continue",
    ocrCancel: "Cancel",
    ocrCheckTitle: "Check the text",
    ocrCheckBody: "Text recognition can make mistakes, especially with handwriting, low light or small print. Read it against the original and correct it before analyzing.",
    ocrPhotoName: "Scanned photo",
    redactionOn: "IN REDACTED COPY · TAP TO KEEP",
    redactionOff: "KEPT · TAP TO REDACT",
    errOcrUnavailable: "Text recognition is not available in this build. Use a development build of the app, not Expo Go, on a supported device.",
    errOcrNoText: "No text was found in this photo. Try better light, hold the camera steady, and fill the frame with the page.",
    errOcrFailed: "The photo could not be read. Please try again.",
    errOcrTooLarge: "This photo is too large to read. Try a smaller one.",
    errCameraDenied: "Camera access is off. You can turn it on in your device settings.",
    errTooLarge: "This file is too large. The limit is 10 MB.",
    errUnsupported: "This file type is not supported. Choose a .txt, .pdf or .docx file.",
    errCorrupt: "This file looks damaged and could not be read.",
    errEncrypted: "This file is password-protected or in an older Office format. Remove the protection or save it as .docx, then try again.",
    errEmpty: "No text was found in this file.",
    errNoText: "This PDF has no text layer, so it is probably a scan. Scanned documents need OCR, which is not available yet.",
    errUnavailable: "PDF reading is not available in this build.",
    warnComments: "This Word file has comments that were not read. They may contain personal information, so review them in Word.",
    warnDeletions: "This Word file has tracked deletions. The deleted text was not read but is still stored in the file.",
    warnTitle: "Review before sharing",
    fileName: "Imported text",
    noShare: "Sharing is not available on this device.",
    category: "Category",
    detected: "Detected text",
    reviewNote: "Clinical terms are suggestions and must be checked by a qualified professional.",
    appName: "Medmobile",
    version: "MVP preview · 0.2.0",
    audience: "Designed for patients, care teams, clinics and researchers.",
    start: "Start a review",
    seeAll: "View all",
    welcomeTitle: "A clearer way to work with health documents",
    welcomeBody: "Bring in text, review detected information and prepare a redacted copy — with transparent limitations.",
  },
  es: {
    greeting: "Tus documentos, con el cuidado que merecen.",
    subtitle: "Un espacio privado para revisar y preparar información de salud.",
    newDocument: "Nuevo documento",
    importText: "Importar un documento",
    pasteText: "Pega o escribe el texto",
    sample: "Cargar ejemplo",
    analyze: "Analizar texto",
    analyzing: "Analizando…",
    result: "Revisar resultados",
    redacted: "Vista del texto redactado",
    findings: "Hallazgos",
    identifiers: "Identificadores",
    clinical: "Términos clínicos",
    share: "Compartir copia redactada",
    clear: "Limpiar espacio",
    home: "Inicio",
    workspace: "Documento",
    history: "Historial",
    settings: "Ajustes",
    recent: "Actividad reciente",
    noHistory: "Tus documentos procesados aparecerán aquí.",
    language: "Idioma",
    privacy: "Privacidad y seguridad",
    local: "Vista local",
    localBody: "Este prototipo analiza el texto en este dispositivo. No se carga a un servidor de Medmobile. El motor actual usa reglas básicas; no es OpenMed ni una herramienta validada de desidentificación.",
    limitation: "Solo prototipo: no ingreses información real de pacientes.",
    textPlaceholder: "Pega aquí una nota sintética o sin datos sensibles…",
    importHint: "Importa archivos .txt, .pdf o .docx (hasta 10 MB). Las fotos se pueden leer con reconocimiento de texto en el dispositivo. Los PDF escaneados aún no son compatibles.",
    noFindings: "No se encontraron patrones coincidentes. Esto no significa que el texto esté libre de información personal o médica.",
    noResult: "Añade texto y analiza para ver los resultados aquí.",
    empty: "No hay documento cargado",
    ready: "Listo para revisar",
    basicEngine: "Reglas locales básicas",
    notOpenMed: "No es OpenMed AI",
    source: "Documento original",
    processed: "Procesado",
    all: "Todos",
    continue: "Continuar",
    exportTitle: "Copia redactada",
    exportError: "No se pudo crear el archivo para compartir. Inténtalo de nuevo.",
    importError: "No se pudo leer el archivo. Selecciona un archivo .txt, .pdf o .docx.",
    scanCamera: "Escanear con la cámara",
    scanPhoto: "Leer una foto",
    ocrNoticeTitle: "Leer el texto en este dispositivo",
    ocrNoticeIos: "La foto se lee con el reconocimiento de texto de Apple en el dispositivo. No se sube y Medmobile no guarda una copia después de leerla.",
    ocrNoticeAndroid: "La foto se lee en este dispositivo con Google ML Kit. No se sube y Medmobile no guarda una copia después de leerla. Es posible que Google Play services descargue el modelo de reconocimiento de texto la primera vez, lo que requiere conexión a internet.",
    ocrContinue: "Continuar",
    ocrCancel: "Cancelar",
    ocrCheckTitle: "Revisa el texto",
    ocrCheckBody: "El reconocimiento de texto puede cometer errores, sobre todo con letra manuscrita, poca luz o letra pequeña. Compáralo con el original y corrígelo antes de analizar.",
    ocrPhotoName: "Foto escaneada",
    redactionOn: "EN COPIA REDACTADA · TOCA PARA CONSERVAR",
    redactionOff: "CONSERVADO · TOCA PARA REDACTAR",
    errOcrUnavailable: "El reconocimiento de texto no está disponible en esta versión. Usa una versión de desarrollo de la app, no Expo Go, en un dispositivo compatible.",
    errOcrNoText: "No se encontró texto en esta foto. Prueba con mejor luz, mantén la cámara firme y encuadra la página completa.",
    errOcrFailed: "No se pudo leer la foto. Inténtalo de nuevo.",
    errOcrTooLarge: "La foto es demasiado grande para leerla. Prueba con una más pequeña.",
    errCameraDenied: "El acceso a la cámara está desactivado. Puedes activarlo en los ajustes del dispositivo.",
    errTooLarge: "El archivo es demasiado grande. El límite es de 10 MB.",
    errUnsupported: "Este tipo de archivo no es compatible. Elige un archivo .txt, .pdf o .docx.",
    errCorrupt: "El archivo parece dañado y no se pudo leer.",
    errEncrypted: "El archivo está protegido con contraseña o usa un formato antiguo de Office. Quita la protección o guárdalo como .docx e inténtalo de nuevo.",
    errEmpty: "No se encontró texto en este archivo.",
    errNoText: "Este PDF no tiene capa de texto, probablemente es un escaneo. Los documentos escaneados necesitan OCR, que aún no está disponible.",
    errUnavailable: "La lectura de PDF no está disponible en esta versión.",
    warnComments: "Este archivo de Word tiene comentarios que no se leyeron. Pueden contener información personal; revísalos en Word.",
    warnDeletions: "Este archivo de Word tiene eliminaciones con control de cambios. El texto eliminado no se leyó, pero sigue guardado en el archivo.",
    warnTitle: "Revisa antes de compartir",
    fileName: "Texto importado",
    noShare: "Compartir no está disponible en este dispositivo.",
    category: "Categoría",
    detected: "Texto detectado",
    reviewNote: "Los términos clínicos son sugerencias y deben ser verificados por un profesional cualificado.",
    appName: "Medmobile",
    version: "Vista MVP · 0.2.0",
    audience: "Diseñada para pacientes, equipos de cuidado, clínicas e investigadores.",
    start: "Comenzar revisión",
    seeAll: "Ver todo",
    welcomeTitle: "Una forma más clara de trabajar con documentos de salud",
    welcomeBody: "Importa texto, revisa la información detectada y prepara una copia redactada, con limitaciones transparentes.",
  },
} as const;

const ocrEngine = createNativeEngine();

const SAMPLE = "Patient: Maria Example\nDOB: 02/14/1980\nEmail: maria.example@example.test\nPhone: (787) 555-0142\nMRN: MRN-12345678\nHistory: Patient has hypertension and takes lisinopril 10 mg daily. Follow-up in 30 days.";

function ActionButton({ label, onPress, secondary = false, disabled = false }: { label: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionButton, secondary && styles.secondaryButton, disabled && styles.disabledButton, pressed && !disabled && styles.pressed]}>
      <Text style={[styles.actionButtonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ children, trailing }: { children: string; trailing?: string }) {
  return <View style={styles.sectionTitleRow}><Text style={styles.sectionTitle}>{children}</Text>{trailing ? <Text style={styles.sectionTrailing}>{trailing}</Text> : null}</View>;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [language, setLanguage] = useState<Language>("en");
  const [documentText, setDocumentText] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const t = COPY[language];

  const openWorkspace = () => setScreen("workspace");
  const clearWorkspace = () => {
    setDocumentText("");
    setDocumentName("");
    setResult(null);
  };

  const importErrorMessage = (code: DocumentErrorCode): string => {
    switch (code) {
      case "too_large": return t.errTooLarge;
      case "unsupported_format": return t.errUnsupported;
      case "corrupt": return t.errCorrupt;
      case "encrypted": return t.errEncrypted;
      case "empty": return t.errEmpty;
      case "no_text": return t.errNoText;
      case "extractor_unavailable": return t.errUnavailable;
    }
  };

  const warningMessage = (warning: ImportWarning): string => (warning === "comments_not_extracted" ? t.warnComments : t.warnDeletions);

  const importText = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      // Check the reported size first so a huge file is never read into memory.
      if (typeof asset.size === "number" && asset.size > LIMITS.maxFileBytes) {
        Alert.alert(t.errTooLarge);
        return;
      }
      const encoded = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      const bytes = base64ToBytes(encoded);
      if (!bytes) {
        Alert.alert(t.errCorrupt);
        return;
      }
      const imported = await importDocument(bytes, asset.name);
      setDocumentText(imported.text);
      setDocumentName(asset.name);
      setResult(null);
      setScreen("workspace");
      if (imported.warnings.length) Alert.alert(t.warnTitle, imported.warnings.map(warningMessage).join("\n\n"));
    } catch (error) {
      Alert.alert(error instanceof DocumentError ? importErrorMessage(error.code) : t.importError);
    }
  };

  const ocrErrorMessage = (code: OcrErrorCode): string => {
    switch (code) {
      case "unavailable": return t.errOcrUnavailable;
      case "no_text": return t.errOcrNoText;
      case "too_large": return t.errOcrTooLarge;
      case "failed": return t.errOcrFailed;
    }
  };

  const confirmOcr = () =>
    new Promise<boolean>((resolve) => {
      Alert.alert(t.ocrNoticeTitle, Platform.OS === "ios" ? t.ocrNoticeIos : t.ocrNoticeAndroid, [
        { text: t.ocrCancel, style: "cancel", onPress: () => resolve(false) },
        { text: t.ocrContinue, onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    });

  const readPhoto = async (source: "camera" | "library") => {
    if (!ocrEngine.isSupported()) {
      Alert.alert(t.errOcrUnavailable);
      return;
    }
    if (!(await confirmOcr())) return;
    try {
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(t.errCameraDenied);
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, exif: false, base64: false, allowsEditing: false };
      const picked = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const text = await recognizeImage(ocrEngine, asset.uri, {
        sizeBytes: asset.fileSize,
        // The picker hands back a copy in the app cache; remove it as soon as it has been read.
        cleanup: async () => {
          if (FileSystem.cacheDirectory && asset.uri.startsWith(FileSystem.cacheDirectory)) {
            await FileSystem.deleteAsync(asset.uri, { idempotent: true });
          }
        },
      });
      setDocumentText(text);
      setDocumentName(t.ocrPhotoName);
      setResult(null);
      setScreen("workspace");
      Alert.alert(t.ocrCheckTitle, t.ocrCheckBody);
    } catch (error) {
      Alert.alert(error instanceof OcrError ? ocrErrorMessage(error.code) : t.errOcrFailed);
    }
  };

  const runAnalysis = () => {
    if (!documentText.trim()) {
      Alert.alert(language === "en" ? "Add text first" : "Añade texto primero", t.textPlaceholder);
      return;
    }
    // Keep this synchronous local preview clearly separate from a future OpenMed runtime.
    const next = analyzeLocally(documentText);
    setResult(next);
    const item: HistoryItem = {
      id: `${Date.now()}`,
      name: documentName || (language === "en" ? "Untitled note" : "Nota sin título"),
      date: new Date().toLocaleString(language === "en" ? "en-US" : "es-PR", { dateStyle: "medium", timeStyle: "short" }),
      piiCount: next.piiCount,
      clinicalCount: next.clinicalCount,
      sourceText: documentText,
      redactedText: next.redactedText,
      findings: next.findings,
    };
    setHistory((previous) => [item, ...previous].slice(0, 20));
  };

  const toggleFinding = (findingId: string) => {
    setResult((current) => {
      if (!current) return current;
      const findings = current.findings.map((item) => item.id === findingId ? { ...item, redact: !item.redact } : item);
      return { ...current, findings, redactedText: applyRedactions(documentText, findings) };
    });
  };

  const shareRedacted = async () => {
    if (!result) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(t.noShare);
        return;
      }
      if (!FileSystem.cacheDirectory) throw new Error("App cache directory is unavailable");
      const uri = `${FileSystem.cacheDirectory}medmobile-redacted-${Date.now()}.txt`;
      await FileSystem.writeAsStringAsync(uri, result.redactedText, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(uri, { mimeType: "text/plain", dialogTitle: t.exportTitle });
    } catch {
      Alert.alert(t.exportError);
    }
  };

  const loadSample = () => {
    setDocumentText(SAMPLE);
    setDocumentName(language === "en" ? "Sample synthetic note.txt" : "Ejemplo sintético.txt");
    setResult(null);
    setScreen("workspace");
  };

  const showHistoryItem = (item: HistoryItem) => {
    setDocumentName(item.name);
    setDocumentText(item.sourceText);
    setResult({ findings: item.findings, redactedText: item.redactedText, piiCount: item.piiCount, clinicalCount: item.clinicalCount, engine: "local-rules" });
    setScreen("workspace");
  };

  const navItems: Array<{ id: Screen; label: string; glyph: string }> = [
    { id: "home", label: t.home, glyph: "⌂" },
    { id: "workspace", label: t.workspace, glyph: "▤" },
    { id: "history", label: t.history, glyph: "◷" },
    { id: "settings", label: t.settings, glyph: "⚙" },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.appShell}>
        <View style={styles.topBar}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>M</Text></View>
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>Medmobile</Text>
            <Text style={styles.brandTag}>HEALTH DOCUMENT WORKSPACE</Text>
          </View>
          <Pressable onPress={() => setLanguage(language === "en" ? "es" : "en")} style={styles.languagePill} accessibilityLabel={t.language}>
            <Text style={styles.languageText}>{language.toUpperCase()}</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
          {screen === "home" && (
            <>
              <View style={styles.hero}>
                <Text style={styles.eyebrow}>MEDMOBILE · MVP</Text>
                <Text style={styles.heroTitle}>{t.welcomeTitle}</Text>
                <Text style={styles.heroBody}>{t.welcomeBody}</Text>
                <View style={styles.heroActions}>
                  <ActionButton label={t.start} onPress={openWorkspace} />
                  <ActionButton label={t.importText} onPress={importText} secondary />
                  <ActionButton label={t.scanCamera} onPress={() => readPhoto("camera")} secondary />
                </View>
                <View style={styles.heroFooter}><View style={styles.statusDot} /><Text style={styles.heroFooterText}>{t.local} · {t.basicEngine}</Text></View>
              </View>

              <SectionTitle>{t.newDocument}</SectionTitle>
              <View style={styles.quickGrid}>
                <Pressable style={styles.quickCard} onPress={openWorkspace}>
                  <Text style={styles.quickGlyph}>✎</Text>
                  <Text style={styles.quickTitle}>{t.pasteText}</Text>
                  <Text style={styles.quickDescription}>{language === "en" ? "Start with a blank workspace" : "Comienza con un espacio en blanco"}</Text>
                </Pressable>
                <Pressable style={styles.quickCard} onPress={loadSample}>
                  <Text style={styles.quickGlyph}>▧</Text>
                  <Text style={styles.quickTitle}>{t.sample}</Text>
                  <Text style={styles.quickDescription}>{language === "en" ? "Try synthetic sample data" : "Prueba con datos sintéticos"}</Text>
                </Pressable>
              </View>

              <SectionTitle trailing={history.length ? t.seeAll : undefined}>{t.recent}</SectionTitle>
              {history.length === 0 ? (
                <View style={styles.emptyCard}><Text style={styles.emptyIcon}>◷</Text><Text style={styles.emptyTitle}>{t.noHistory}</Text></View>
              ) : history.slice(0, 3).map((item) => (
                <Pressable key={item.id} style={styles.historyRow} onPress={() => showHistoryItem(item)}>
                  <View style={styles.fileIcon}><Text>TXT</Text></View>
                  <View style={styles.historyCopy}><Text style={styles.historyName} numberOfLines={1}>{item.name}</Text><Text style={styles.historyDate}>{item.date}</Text></View>
                  <Text style={styles.historyCount}>{item.piiCount} PII</Text>
                </Pressable>
              ))}
              <View style={styles.audienceNote}><Text style={styles.audienceIcon}>✦</Text><Text style={styles.audienceText}>{t.audience}</Text></View>
            </>
          )}

          {screen === "workspace" && (
            <>
              <Text style={styles.pageEyebrow}>{t.workspace.toUpperCase()}</Text>
              <Text style={styles.pageTitle}>{t.newDocument}</Text>
              <Text style={styles.pageSubtitle}>{t.importHint}</Text>
              <View style={styles.documentHeader}>
                <View style={styles.documentBadge}><Text style={styles.documentBadgeText}>TXT</Text></View>
                <View style={styles.documentHeaderCopy}><Text style={styles.documentTitle}>{documentName || t.empty}</Text><Text style={styles.documentSubtitle}>{documentText.length.toLocaleString()} {language === "en" ? "characters" : "caracteres"}</Text></View>
                <Pressable onPress={clearWorkspace} accessibilityLabel={t.clear}><Text style={styles.clearIcon}>×</Text></Pressable>
              </View>
              <TextInput
                accessibilityLabel={t.pasteText}
                multiline
                value={documentText}
                onChangeText={(value) => { setDocumentText(value); setResult(null); }}
                placeholder={t.textPlaceholder}
                placeholderTextColor="#94A3B8"
                textAlignVertical="top"
                style={styles.documentInput}
              />
              <View style={styles.inlineActions}>
                <ActionButton label={t.importText} onPress={importText} secondary />
                <ActionButton label={t.sample} onPress={loadSample} secondary />
              </View>
              <View style={styles.inlineActions}>
                <ActionButton label={t.scanCamera} onPress={() => readPhoto("camera")} secondary />
                <ActionButton label={t.scanPhoto} onPress={() => readPhoto("library")} secondary />
              </View>
              <ActionButton label={t.analyze} onPress={runAnalysis} disabled={!documentText.trim()} />
              <View style={styles.engineNotice}>
                <Text style={styles.noticeIcon}>ⓘ</Text>
                <View style={styles.noticeCopy}><Text style={styles.noticeTitle}>{t.basicEngine} · {t.notOpenMed}</Text><Text style={styles.noticeBody}>{t.localBody}</Text></View>
              </View>

              <SectionTitle>{t.result}</SectionTitle>
              {result ? (
                <>
                  <View style={styles.metricGrid}>
                    <View style={styles.metricCard}><Text style={styles.metricNumber}>{result.piiCount}</Text><Text style={styles.metricLabel}>{t.identifiers}</Text></View>
                    <View style={styles.metricCard}><Text style={styles.metricNumber}>{result.clinicalCount}</Text><Text style={styles.metricLabel}>{t.clinical}</Text></View>
                    <View style={styles.metricCard}><Text style={styles.metricNumber}>{result.findings.length}</Text><Text style={styles.metricLabel}>{t.findings}</Text></View>
                  </View>
                  {result.findings.length === 0 ? <Text style={styles.helperText}>{t.noFindings}</Text> : (
                    <View style={styles.findingsCard}>
                      {result.findings.map((item: Finding) => (
                        <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.redact ? t.redactionOn : t.redactionOff} onPress={() => toggleFinding(item.id)} style={styles.findingRow}>
                          <View style={[styles.findingDot, ["name", "address", "email", "phone", "ssn", "date", "record"].includes(item.category) ? styles.piiDot : styles.clinicalDot]} />
                          <View style={styles.findingCopy}><Text style={styles.findingValue}>{item.value}</Text><Text style={styles.findingCategory}>{item.category.toUpperCase()}</Text><Text style={styles.findingAction}>{item.redact ? t.redactionOn : t.redactionOff}</Text></View>
                          <Text style={styles.findingStatus}>{item.redact ? "✓" : "＋"}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  <Text style={styles.fieldLabel}>{t.redacted}</Text>
                  <Text selectable style={styles.redactedPreview}>{result.redactedText}</Text>
                  <Text style={styles.helperText}>{t.reviewNote}</Text>
                  <ActionButton label={t.share} onPress={shareRedacted} />
                </>
              ) : <View style={styles.emptyCard}><Text style={styles.emptyIcon}>⌕</Text><Text style={styles.emptyTitle}>{t.noResult}</Text></View>}
            </>
          )}

          {screen === "history" && (
            <>
              <Text style={styles.pageEyebrow}>{t.history.toUpperCase()}</Text>
              <Text style={styles.pageTitle}>{t.recent}</Text>
              <Text style={styles.pageSubtitle}>{language === "en" ? "Recent items stay in memory only during this session." : "Los elementos recientes permanecen en memoria solo durante esta sesión."}</Text>
              {history.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyIcon}>◷</Text><Text style={styles.emptyTitle}>{t.noHistory}</Text><ActionButton label={t.start} onPress={openWorkspace} /></View> : history.map((item) => (
                <Pressable key={item.id} style={styles.historyRowLarge} onPress={() => showHistoryItem(item)}>
                  <View style={styles.fileIcon}><Text>TXT</Text></View>
                  <View style={styles.historyCopy}><Text style={styles.historyName}>{item.name}</Text><Text style={styles.historyDate}>{item.date}</Text><Text style={styles.historyMeta}>{item.piiCount} {t.identifiers.toLowerCase()} · {item.clinicalCount} {t.clinical.toLowerCase()}</Text></View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              ))}
              <ActionButton label={t.clear} onPress={() => { setHistory([]); clearWorkspace(); }} secondary disabled={history.length === 0} />
            </>
          )}

          {screen === "settings" && (
            <>
              <Text style={styles.pageEyebrow}>{t.settings.toUpperCase()}</Text>
              <Text style={styles.pageTitle}>{t.privacy}</Text>
              <View style={styles.settingsCard}>
                <Text style={styles.settingsTitle}>{t.language}</Text>
                <View style={styles.languageOptions}>
                  <Pressable onPress={() => setLanguage("en")} style={[styles.languageOption, language === "en" && styles.languageOptionActive]}><Text style={[styles.languageOptionText, language === "en" && styles.languageOptionTextActive]}>English</Text></Pressable>
                  <Pressable onPress={() => setLanguage("es")} style={[styles.languageOption, language === "es" && styles.languageOptionActive]}><Text style={[styles.languageOptionText, language === "es" && styles.languageOptionTextActive]}>Español</Text></Pressable>
                </View>
              </View>
              <View style={styles.settingsCard}>
                <View style={styles.settingIcon}><Text>⌂</Text></View>
                <Text style={styles.settingsTitle}>{t.local}</Text>
                <Text style={styles.settingsBody}>{t.localBody}</Text>
              </View>
              <View style={styles.warningCard}>
                <Text style={styles.warningTitle}>⚠ {t.limitation}</Text>
                <Text style={styles.settingsBody}>{language === "en" ? "This preview does not provide medical advice, diagnosis, or treatment. Results can be incomplete or incorrect. Do not use it to make patient-care decisions." : "Esta vista no ofrece consejos médicos, diagnósticos ni tratamientos. Los resultados pueden ser incompletos o incorrectos. No la uses para tomar decisiones de atención al paciente."}</Text>
              </View>
              <View style={styles.settingsCard}>
                <Text style={styles.settingsTitle}>{t.appName}</Text>
                <Text style={styles.settingsBody}>{t.version}</Text>
                <Text style={styles.settingsBody}>iOS · Android · Expo / React Native</Text>
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.bottomNav}>
          {navItems.map((item) => (
            <Pressable key={item.id} onPress={() => setScreen(item.id)} style={styles.navItem} accessibilityRole="button" accessibilityState={{ selected: screen === item.id }}>
              <Text style={[styles.navGlyph, screen === item.id && styles.navGlyphActive]}>{item.glyph}</Text>
              <Text style={[styles.navLabel, screen === item.id && styles.navLabelActive]}>{item.label}</Text>
              {screen === item.id ? <View style={styles.navIndicator} /> : null}
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F5F8FC" },
  appShell: { flex: 1, backgroundColor: "#F5F8FC" },
  topBar: { height: 68, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#E8EEF5", backgroundColor: "#FFFFFF" },
  brandMark: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#0E7490", alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: "#FFFFFF", fontSize: 21, fontWeight: "800" },
  brandCopy: { marginLeft: 10, flex: 1 },
  brandName: { fontSize: 17, fontWeight: "800", color: "#12243A", letterSpacing: -0.4 },
  brandTag: { fontSize: 8, fontWeight: "700", color: "#7B8BA0", letterSpacing: 1.2, marginTop: 2 },
  languagePill: { borderWidth: 1, borderColor: "#DCE5EF", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  languageText: { color: "#31506C", fontSize: 11, fontWeight: "800" },
  content: { flex: 1 },
  contentContainer: { padding: 20, paddingBottom: 32 },
  hero: { backgroundColor: "#10283F", borderRadius: 24, padding: 22, marginBottom: 26, overflow: "hidden" },
  eyebrow: { color: "#6EE7D8", fontSize: 10, fontWeight: "800", letterSpacing: 1.6, marginBottom: 14 },
  heroTitle: { color: "#FFFFFF", fontSize: 28, lineHeight: 34, fontWeight: "800", letterSpacing: -0.8 },
  heroBody: { color: "#C1D3E2", fontSize: 13, lineHeight: 20, marginTop: 10, maxWidth: 310 },
  heroActions: { marginTop: 20, gap: 9 },
  actionButton: { backgroundColor: "#0E8794", borderRadius: 13, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 12 },
  actionButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCE5EF" },
  secondaryButtonText: { color: "#25445E" },
  disabledButton: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  heroFooter: { flexDirection: "row", alignItems: "center", marginTop: 18, gap: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#6EE7D8" },
  heroFooterText: { color: "#AFC4D6", fontSize: 10, fontWeight: "600" },
  sectionTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 3, marginBottom: 12 },
  sectionTitle: { fontSize: 16, color: "#152B41", fontWeight: "800", letterSpacing: -0.3 },
  sectionTrailing: { color: "#0E8794", fontSize: 11, fontWeight: "700" },
  quickGrid: { flexDirection: "row", gap: 10, marginBottom: 25 },
  quickCard: { flex: 1, minHeight: 142, backgroundColor: "#FFFFFF", borderRadius: 17, borderWidth: 1, borderColor: "#E5ECF3", padding: 14 },
  quickGlyph: { color: "#0E8794", fontSize: 22, marginBottom: 12 },
  quickTitle: { color: "#1D344A", fontSize: 13, fontWeight: "800", lineHeight: 18 },
  quickDescription: { color: "#7B8BA0", fontSize: 10, lineHeight: 15, marginTop: 5 },
  emptyCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5ECF3", borderRadius: 17, padding: 22, alignItems: "center", marginBottom: 20, gap: 10 },
  emptyIcon: { fontSize: 27, color: "#91A5B8" },
  emptyTitle: { color: "#718398", fontSize: 12, textAlign: "center", lineHeight: 19 },
  historyRow: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 14, borderWidth: 1, borderColor: "#E5ECF3", padding: 12, marginBottom: 8 },
  historyRowLarge: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 15, borderWidth: 1, borderColor: "#E5ECF3", padding: 14, marginBottom: 9 },
  fileIcon: { width: 38, height: 42, borderRadius: 9, backgroundColor: "#E6F4F4", alignItems: "center", justifyContent: "center" },
  fileIconText: { color: "#0E8794", fontSize: 9, fontWeight: "900" },
  historyCopy: { flex: 1, marginLeft: 11 },
  historyName: { color: "#243B52", fontSize: 12, fontWeight: "700" },
  historyDate: { color: "#93A1B1", fontSize: 10, marginTop: 4 },
  historyCount: { color: "#0E8794", fontSize: 10, fontWeight: "800" },
  historyMeta: { color: "#8394A6", fontSize: 10, marginTop: 5 },
  audienceNote: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 22, paddingHorizontal: 4 },
  audienceIcon: { color: "#0E8794", fontSize: 17 },
  audienceText: { flex: 1, color: "#8090A1", fontSize: 10, lineHeight: 15 },
  pageEyebrow: { color: "#0E8794", fontSize: 10, fontWeight: "800", letterSpacing: 1.5, marginTop: 5 },
  pageTitle: { color: "#142B42", fontSize: 27, fontWeight: "800", letterSpacing: -0.8, marginTop: 7 },
  pageSubtitle: { color: "#7D8DA0", fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 18 },
  documentHeader: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderTopLeftRadius: 15, borderTopRightRadius: 15, borderWidth: 1, borderColor: "#E3EAF2", padding: 12 },
  documentBadge: { backgroundColor: "#E6F4F4", width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  documentBadgeText: { color: "#0E8794", fontSize: 10, fontWeight: "900" },
  documentHeaderCopy: { flex: 1, marginLeft: 10 },
  documentTitle: { color: "#243B52", fontSize: 12, fontWeight: "700" },
  documentSubtitle: { color: "#91A0B0", fontSize: 10, marginTop: 3 },
  clearIcon: { color: "#8B9BAA", fontSize: 24, paddingHorizontal: 5 },
  documentInput: { minHeight: 190, maxHeight: 300, backgroundColor: "#FFFFFF", borderColor: "#E3EAF2", borderWidth: 1, borderTopWidth: 0, borderBottomLeftRadius: 15, borderBottomRightRadius: 15, padding: 15, color: "#243B52", fontSize: 13, lineHeight: 21, marginBottom: 11 },
  inlineActions: { flexDirection: "row", gap: 9, marginBottom: 11 },
  engineNotice: { flexDirection: "row", backgroundColor: "#EDF7F8", borderColor: "#D6ECEE", borderWidth: 1, borderRadius: 14, padding: 13, marginTop: 13, marginBottom: 24, gap: 9 },
  noticeIcon: { color: "#0E8794", fontSize: 17 },
  noticeCopy: { flex: 1 },
  noticeTitle: { color: "#22556A", fontSize: 11, fontWeight: "800" },
  noticeBody: { color: "#58798A", fontSize: 10, lineHeight: 15, marginTop: 4 },
  metricGrid: { flexDirection: "row", gap: 8, marginBottom: 13 },
  metricCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 14, borderWidth: 1, borderColor: "#E5ECF3", padding: 13 },
  metricNumber: { color: "#0E8794", fontSize: 23, fontWeight: "800" },
  metricLabel: { color: "#8191A2", fontSize: 9, fontWeight: "700", marginTop: 4 },
  findingsCard: { backgroundColor: "#FFFFFF", borderRadius: 15, borderWidth: 1, borderColor: "#E5ECF3", paddingHorizontal: 13, marginBottom: 17 },
  findingRow: { flexDirection: "row", alignItems: "center", paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#F0F3F7" },
  findingDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  piiDot: { backgroundColor: "#D97757" },
  clinicalDot: { backgroundColor: "#3986B5" },
  findingCopy: { flex: 1 },
  findingValue: { color: "#2C4055", fontSize: 12, fontWeight: "700" },
  findingCategory: { color: "#8B9AAA", fontSize: 9, letterSpacing: 0.8, marginTop: 3 },
  findingStatus: { color: "#7A9B9B", fontSize: 15, fontWeight: "800" },
  findingAction: { color: "#0E8794", fontSize: 8, fontWeight: "800", letterSpacing: 0.35, marginTop: 4 },
  fieldLabel: { color: "#253E55", fontSize: 12, fontWeight: "800", marginBottom: 8 },
  redactedPreview: { backgroundColor: "#F0F5F8", borderRadius: 13, borderWidth: 1, borderColor: "#E0E9EF", padding: 14, color: "#40566B", fontSize: 11, lineHeight: 18, marginBottom: 9 },
  helperText: { color: "#8998A8", fontSize: 10, lineHeight: 15, marginBottom: 13 },
  bottomNav: { height: 68, backgroundColor: "#FFFFFF", borderTopWidth: 1, borderTopColor: "#E6ECF2", flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 7, paddingTop: 7 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  navGlyph: { fontSize: 19, color: "#9BA9B8" },
  navGlyphActive: { color: "#0E8794" },
  navLabel: { fontSize: 9, color: "#9BA9B8", fontWeight: "600" },
  navLabelActive: { color: "#0E8794", fontWeight: "800" },
  navIndicator: { position: "absolute", top: -7, width: 22, height: 3, borderRadius: 2, backgroundColor: "#0E8794" },
  settingsCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5ECF3", borderRadius: 16, padding: 16, marginBottom: 12 },
  settingsTitle: { color: "#243B52", fontSize: 13, fontWeight: "800", marginBottom: 8 },
  settingsBody: { color: "#75879A", fontSize: 11, lineHeight: 17, marginTop: 3 },
  languageOptions: { flexDirection: "row", gap: 8 },
  languageOption: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: "#E2EAF1", paddingVertical: 10, alignItems: "center" },
  languageOptionActive: { backgroundColor: "#E8F5F5", borderColor: "#9BD1D1" },
  languageOptionText: { color: "#718398", fontSize: 11, fontWeight: "700" },
  languageOptionTextActive: { color: "#0E7480" },
  settingIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: "#E7F4F4", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  warningCard: { backgroundColor: "#FFF8EC", borderWidth: 1, borderColor: "#F3E1BB", borderRadius: 16, padding: 16, marginBottom: 12 },
  warningTitle: { color: "#9A6420", fontSize: 12, fontWeight: "800", lineHeight: 18, marginBottom: 5 },
  chevron: { color: "#A1AFBC", fontSize: 24, paddingLeft: 8 },
});
