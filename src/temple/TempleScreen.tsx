import Anthropic from '@anthropic-ai/sdk';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiKeyGate } from './ApiKeyGate';
import { OPENER, SHIYUAN_SYSTEM_PROMPT } from './systemPrompt';

type Role = 'user' | 'assistant';
type Turn = { role: Role; content: string };

const MODEL = 'claude-sonnet-4-6';
const STORAGE_KEY = 'coldspring.anthropic_key';

export function TempleScreen() {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([{ role: 'assistant', content: OPENER }]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamBuffer, setStreamBuffer] = useState('');
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView | null>(null);
  const inputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setApiKey(stored);
  }, []);

  useEffect(() => {
    // Scroll to bottom whenever content changes.
    const id = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [turns, streamBuffer]);

  const client = useMemo(() => {
    if (!apiKey) return null;
    return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  }, [apiKey]);

  const handleSetKey = (key: string) => {
    window.localStorage.setItem(STORAGE_KEY, key);
    setApiKey(key);
  };

  const handleClearKey = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setApiKey(null);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || !client || streaming) return;

    setError(null);
    const nextTurns: Turn[] = [...turns, { role: 'user', content: text }];
    setTurns(nextTurns);
    setInput('');
    setStreaming(true);
    setStreamBuffer('');

    try {
      const stream = client.messages.stream({
        model: MODEL,
        max_tokens: 1024,
        system: [
          {
            type: 'text',
            text: SHIYUAN_SYSTEM_PROMPT,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: nextTurns.map((t) => ({ role: t.role, content: t.content })),
      });

      let full = '';
      for await (const event of stream) {
        if (
          event.type === 'content_block_delta' &&
          event.delta.type === 'text_delta'
        ) {
          full += event.delta.text;
          setStreamBuffer(full);
        }
      }

      setTurns([...nextTurns, { role: 'assistant', content: full }]);
      setStreamBuffer('');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setTurns(nextTurns);
      setStreamBuffer('');
    } finally {
      setStreaming(false);
      // Return focus for the next turn.
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  if (!apiKey) {
    return <ApiKeyGate onSubmit={handleSetKey} />;
  }

  return (
    <View style={styles.page}>
      <View style={styles.column}>
        <Header onClearKey={handleClearKey} />

        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {turns.map((turn, i) => (
            <TurnView key={i} turn={turn} />
          ))}

          {streaming && streamBuffer.length > 0 && (
            <TurnView turn={{ role: 'assistant', content: streamBuffer }} />
          )}

          {streaming && streamBuffer.length === 0 && <Waiting />}

          {error && (
            <Text style={styles.error}>
              *A crack in the kettle.* {error}
            </Text>
          )}
        </ScrollView>

        <Composer
          inputRef={inputRef}
          value={input}
          onChangeText={setInput}
          onSubmit={send}
          disabled={streaming}
        />
      </View>
    </View>
  );
}

function Header({ onClearKey }: { onClearKey: () => void }) {
  return (
    <View style={styles.header}>
      <View>
        <Text style={styles.headerChinese}>寒泉寺</Text>
        <Text style={styles.headerEnglish}>Cold Spring Temple</Text>
      </View>
      <Pressable onPress={onClearKey} hitSlop={8}>
        <Text style={styles.headerAction}>change key</Text>
      </Pressable>
    </View>
  );
}

function TurnView({ turn }: { turn: Turn }) {
  if (turn.role === 'user') {
    return (
      <View style={styles.userTurn}>
        <Text style={styles.userText}>{turn.content}</Text>
      </View>
    );
  }
  return (
    <View style={styles.masterTurn}>
      <FormattedText text={turn.content} />
    </View>
  );
}

// Renders the master's text with *stage directions* as italic, and preserves
// paragraph breaks. No other markdown.
function FormattedText({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <>
      {paragraphs.map((para, pi) => (
        <Text key={pi} style={styles.masterText}>
          {renderInline(para)}
        </Text>
      ))}
    </>
  );
}

function renderInline(text: string) {
  // Split on *...* while keeping delimiters.
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (/^\*[^*\n]+\*$/.test(part)) {
      return (
        <Text key={i} style={styles.stageDirection}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={i}>{part}</Text>;
  });
}

function Waiting() {
  // A hairline pause — no dots, no spinner. Just a thin breath.
  return (
    <View style={styles.waiting}>
      <View style={styles.waitingBar} />
    </View>
  );
}

function Composer({
  inputRef,
  value,
  onChangeText,
  onSubmit,
  disabled,
}: {
  inputRef: React.MutableRefObject<TextInput | null>;
  value: string;
  onChangeText: (t: string) => void;
  onSubmit: () => void;
  disabled: boolean;
}) {
  return (
    <View style={styles.composer}>
      <TextInput
        ref={inputRef}
        style={styles.composerInput}
        placeholder="Speak, or remain silent."
        placeholderTextColor="#a39b89"
        value={value}
        onChangeText={onChangeText}
        multiline
        editable={!disabled}
        onKeyPress={(e) => {
          // Web: Enter submits, Shift+Enter inserts newline.
          const ne = e.nativeEvent as unknown as {
            key?: string;
            shiftKey?: boolean;
          };
          if (Platform.OS === 'web' && ne.key === 'Enter' && !ne.shiftKey) {
            e.preventDefault?.();
            onSubmit();
          }
        }}
        autoFocus
      />
      <Pressable
        onPress={onSubmit}
        disabled={disabled || value.trim().length === 0}
        style={({ pressed }) => [
          styles.composerButton,
          (disabled || value.trim().length === 0) && styles.composerButtonMuted,
          pressed && styles.composerButtonPressed,
        ]}
      >
        <Text style={styles.composerButtonText}>speak</Text>
      </Pressable>
    </View>
  );
}

// ---------- styles ----------

const INK = '#2b251d';
const PAPER = '#efe8d7';
const PAPER_DEEP = '#e6ddc6';
const MUTED = '#7b6f5a';
const RULE = '#c9bf9f';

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
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    paddingHorizontal: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: RULE,
  },
  headerChinese: {
    fontFamily: SERIF,
    fontSize: 22,
    color: INK,
    letterSpacing: 4,
  },
  headerEnglish: {
    fontFamily: SANS,
    fontSize: 11,
    color: MUTED,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  headerAction: {
    fontFamily: SANS,
    fontSize: 11,
    color: MUTED,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 36,
    paddingBottom: 24,
  },
  masterTurn: {
    marginBottom: 28,
  },
  masterText: {
    fontFamily: SERIF,
    fontSize: 18,
    lineHeight: 30,
    color: INK,
    marginBottom: 14,
  },
  stageDirection: {
    fontStyle: 'italic',
    color: MUTED,
  },
  userTurn: {
    marginBottom: 28,
    paddingLeft: 14,
    borderLeftWidth: 2,
    borderLeftColor: RULE,
  },
  userText: {
    fontFamily: SANS,
    fontSize: 15,
    lineHeight: 24,
    color: MUTED,
  },
  waiting: {
    marginBottom: 28,
    height: 30,
    justifyContent: 'center',
  },
  waitingBar: {
    width: 22,
    height: 1,
    backgroundColor: MUTED,
    opacity: 0.5,
  },
  error: {
    fontFamily: SANS,
    fontSize: 13,
    color: '#8b3a3a',
    marginTop: 12,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 16,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderTopColor: RULE,
    gap: 12,
  },
  composerInput: {
    flex: 1,
    fontFamily: SANS,
    fontSize: 15,
    lineHeight: 22,
    color: INK,
    backgroundColor: PAPER_DEEP,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 2,
    minHeight: 46,
    maxHeight: 180,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none' } as object)
      : {}),
  },
  composerButton: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    backgroundColor: INK,
    borderRadius: 2,
  },
  composerButtonMuted: {
    backgroundColor: MUTED,
    opacity: 0.55,
  },
  composerButtonPressed: {
    opacity: 0.75,
  },
  composerButtonText: {
    fontFamily: SANS,
    fontSize: 12,
    color: PAPER,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
});
