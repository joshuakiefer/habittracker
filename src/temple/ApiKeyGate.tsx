import { useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

// A quiet first screen. No aggressive onboarding — the gate matches the rest
// of the page: paper, ink, a single field, a single door.
export function ApiKeyGate({ onSubmit }: { onSubmit: (key: string) => void }) {
  const [value, setValue] = useState('');

  const submit = () => {
    const trimmed = value.trim();
    if (trimmed.length === 0) return;
    onSubmit(trimmed);
  };

  return (
    <View style={styles.page}>
      <View style={styles.column}>
        <Text style={styles.chinese}>寒泉寺</Text>
        <Text style={styles.english}>Cold Spring Temple</Text>

        <View style={styles.body}>
          <Text style={styles.prose}>
            A narrow stone path leads up through the pines. The old monk is in the
            garden. To reach him, you'll need a key of your own.
          </Text>

          <Text style={styles.prose}>
            Paste an Anthropic API key below. It stays in this browser — nothing
            is sent anywhere but the model itself.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="sk-ant-..."
            placeholderTextColor="#a39b89"
            value={value}
            onChangeText={setValue}
            autoFocus
            secureTextEntry
            onSubmitEditing={submit}
            onKeyPress={(e) => {
              const ne = e.nativeEvent as unknown as {
                key?: string;
                shiftKey?: boolean;
              };
              if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
                e.preventDefault?.();
                submit();
              }
            }}
          />

          <Pressable
            onPress={submit}
            disabled={value.trim().length === 0}
            style={({ pressed }) => [
              styles.button,
              value.trim().length === 0 && styles.buttonMuted,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>enter</Text>
          </Pressable>

          <Pressable
            onPress={() =>
              Linking.openURL('https://console.anthropic.com/settings/keys')
            }
          >
            <Text style={styles.footnote}>
              No key yet? Take one from console.anthropic.com.
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const INK = '#2b251d';
const PAPER = '#efe8d7';
const PAPER_DEEP = '#e6ddc6';
const MUTED = '#7b6f5a';

const SERIF =
  Platform.OS === 'web'
    ? 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, "Times New Roman", serif'
    : 'Georgia';
const SANS =
  Platform.OS === 'web'
    ? '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
    : 'System';

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: PAPER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: {
    width: '100%',
    maxWidth: 520,
    paddingHorizontal: 28,
  },
  chinese: {
    fontFamily: SERIF,
    fontSize: 28,
    color: INK,
    letterSpacing: 6,
    textAlign: 'center',
  },
  english: {
    fontFamily: SANS,
    fontSize: 11,
    color: MUTED,
    letterSpacing: 3,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 40,
  },
  body: {
    gap: 20,
  },
  prose: {
    fontFamily: SERIF,
    fontSize: 16,
    lineHeight: 26,
    color: INK,
  },
  input: {
    fontFamily: SANS,
    fontSize: 14,
    color: INK,
    backgroundColor: PAPER_DEEP,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 2,
    marginTop: 8,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as object)
      : {}),
  },
  button: {
    alignSelf: 'flex-start',
    paddingHorizontal: 22,
    paddingVertical: 13,
    backgroundColor: INK,
    borderRadius: 2,
  },
  buttonMuted: {
    opacity: 0.4,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    fontFamily: SANS,
    fontSize: 12,
    color: PAPER,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  footnote: {
    fontFamily: SANS,
    fontSize: 12,
    color: MUTED,
    marginTop: 8,
  },
});
