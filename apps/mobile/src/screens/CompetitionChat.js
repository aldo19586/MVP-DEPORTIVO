import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  AppState,
} from 'react-native';
import { createCompetitionChat } from '../../../../shared/competitionChatClient.mjs';
import { api } from '../services/api';
import { socketService } from '../services/socket';
import { chatOutbox } from '../services/chatOutbox';
import { THEME } from '../theme';

export default function CompetitionChat({ room, user, onBack }) {
  const [state, setState] = useState({ messages: [], pending: [], loading: true, connected: false, error: '' });
  const [draft, setDraft] = useState('');
  const client = useRef(null);
  const active = useRef(true);
  const closed = !['OPEN', 'FULL', 'IN_PROGRESS', 'RESULT_PENDING', 'DISPUTED'].includes(room.status);

  useEffect(() => {
    active.current = true;
    const chat = createCompetitionChat({
      competitionId: room.id,
      senderId: user.id,
      socket: socketService.getSocket(),
      fetchPage: (after) => api.competitionMessages(room.id, after),
      send: (body) => api.sendCompetitionMessage(room.id, body),
      ...chatOutbox(user.id, room.id),
      onChange: setState,
    });
    client.current = chat;
    const subscription = AppState.addEventListener('change', (value) => {
      if (value === 'active') chat.sync();
    });
    return () => {
      active.current = false;
      subscription.remove();
      chat.dispose();
      client.current = null;
    };
  }, [room.id, user.id]);

  const submit = () => {
    const text = draft;
    setDraft('');
    client.current?.sendText(text).catch((e) => {
      if (active.current) {
        setDraft((value) => value || text);
        setState((value) => ({ ...value, error: e.message }));
      }
    });
  };

  const rows = [
    ...state.messages,
    ...state.pending.map((item) => ({
      ...item,
      id: `pending:${item.requestId}`,
      senderId: user.id,
      senderName: 'Tú',
      pending: true,
    })),
  ].reverse();

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver a la convocatoria"
          onPress={onBack}
          style={styles.backBtn}
          activeOpacity={0.75}
        >
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerKicker}>SALA #{room.code || ''}</Text>
          <Text style={styles.title} numberOfLines={1}>Chat de la sala</Text>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Actualizar mensajes"
          onPress={() => client.current?.sync()}
          style={styles.refreshBtn}
          activeOpacity={0.75}
        >
          <Text style={styles.refreshBtnText}>↻</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statusBanner}>
        <View style={[styles.statusDot, state.connected && !closed && styles.statusDotOnline]} />
        <Text style={styles.statusText} numberOfLines={2}>
          {closed
            ? 'Chat cerrado · puedes consultar el historial'
            : state.connected
            ? 'Solo participantes de esta convocatoria'
            : 'Reconectando · tus mensajes pendientes se conservan'}
        </Text>
      </View>

      {!!state.error && (
        <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.error}>⚠️ {state.error}</Text>
        </View>
      )}

      {state.loading && <ActivityIndicator color={THEME.colors.primary} style={{ marginVertical: 8 }} />}

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        inverted
        data={rows}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !state.loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                Todavía no hay mensajes. Coordina aquí con tu equipo y sus rivales.
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const isOwn = item.senderId === user.id;
          return (
            <View style={[styles.message, isOwn ? styles.own : styles.other]}>
              <Text style={[styles.sender, isOwn && styles.senderOwn]}>
                {isOwn ? 'Tú' : item.senderName}
              </Text>
              <Text selectable style={[styles.msgText, isOwn && styles.msgTextOwn]}>
                {item.text}
              </Text>
              <Text style={[styles.timeText, isOwn && styles.timeTextOwn]}>
                {new Date(item.createdAt).toLocaleTimeString('es-PE', {
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'America/Lima',
                })}
                {item.pending ? (item.status === 'sending' ? ' · Enviando…' : ' · No confirmado') : ''}
              </Text>
              {item.pending && item.status === 'error' && !closed && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => client.current?.retry(item.requestId)}
                  style={styles.retryLink}
                >
                  <Text style={styles.retryLinkText}>Reintentar envío</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />

      {!closed && (
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Mensaje para la sala"
            placeholder="Escribe un mensaje..."
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
            multiline
            maxLength={2000}
            value={draft}
            onChangeText={setDraft}
          />
          <Pressable
            accessibilityRole="button"
            disabled={state.loading || !draft.trim()}
            onPress={submit}
            style={[styles.sendBtn, (state.loading || !draft.trim()) && styles.sendBtnDisabled]}
          >
            <Text style={styles.sendBtnText}>Enviar</Text>
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.colors.bgCanvas,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  backBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  headerCenter: {
    flex: 1,
  },
  headerKicker: {
    color: THEME.colors.primary,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.sm,
  },
  refreshBtnText: {
    color: THEME.colors.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.textMuted,
  },
  statusDotOnline: {
    backgroundColor: THEME.colors.success,
  },
  statusText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  errorBox: {
    backgroundColor: THEME.colors.dangerLight,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.28)',
    borderRadius: THEME.radius.md,
    padding: 10,
  },
  error: {
    color: THEME.colors.dangerDark,
    fontSize: 12.5,
    fontWeight: '600',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 6,
  },
  emptyBox: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    padding: 16,
    marginVertical: 12,
  },
  emptyText: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  message: {
    padding: 12,
    marginVertical: 4,
    borderRadius: THEME.radius.md,
    gap: 4,
    maxWidth: '88%',
  },
  other: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  own: {
    alignSelf: 'flex-end',
    backgroundColor: THEME.colors.primary,
  },
  sender: {
    color: THEME.colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  senderOwn: {
    color: THEME.colors.accent,
  },
  msgText: {
    color: THEME.colors.textPrimary,
    fontSize: 14.5,
    lineHeight: 20,
  },
  msgTextOwn: {
    color: THEME.colors.textOnPrimary,
  },
  timeText: {
    color: THEME.colors.textMuted,
    fontSize: 11,
    alignSelf: 'flex-end',
  },
  timeTextOwn: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  retryLink: {
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  retryLinkText: {
    color: '#FEF3C7',
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.lg,
    padding: 8,
    ...THEME.shadows.sm,
  },
  input: {
    flex: 1,
    color: THEME.colors.textPrimary,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    maxHeight: 110,
  },
  sendBtn: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  sendBtnText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 13.5,
    fontWeight: '800',
  },
});
