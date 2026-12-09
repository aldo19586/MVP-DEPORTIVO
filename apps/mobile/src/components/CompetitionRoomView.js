import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Share,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

const MONO_FONT = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const formatCaptainShort = (fullName) => {
  if (!fullName) return 'Por asignar';
  const parts = String(fullName).trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
};

const getRoomStatusMeta = (status) => {
  switch (status) {
    case 'CANCELLED':
      return {
        label: 'CANCELADA',
        bg: THEME.colors.dangerLight,
        text: THEME.colors.danger,
        dot: THEME.colors.danger,
      };
    case 'IN_PROGRESS':
      return {
        label: 'EN JUEGO',
        bg: THEME.colors.primaryLight,
        text: THEME.colors.primary,
        dot: THEME.colors.accent,
      };
    case 'RESULT_PENDING':
      return {
        label: 'CONFIRMANDO MARCADOR',
        bg: THEME.colors.warningLight,
        text: THEME.colors.warning,
        dot: THEME.colors.warning,
      };
    case 'DISPUTED':
      return {
        label: 'EN DISPUTA',
        bg: THEME.colors.goldLight,
        text: THEME.colors.goldDark,
        dot: THEME.colors.gold,
      };
    case 'FINISHED':
      return {
        label: 'FINALIZADO',
        bg: THEME.colors.successLight,
        text: THEME.colors.primary,
        dot: THEME.colors.success,
      };
    case 'FULL':
      return {
        label: 'CUPOS COMPLETOS',
        bg: THEME.colors.primaryLight,
        text: THEME.colors.primary,
        dot: THEME.colors.accent,
      };
    default:
      return {
        label: 'SALA DE ESPERA',
        bg: THEME.colors.primaryLight,
        text: THEME.colors.primary,
        dot: THEME.colors.accent,
      };
  }
};

function RoomActionButton({ title, onPress, disabled, variant = 'secondary', icon }) {
  const isPrimary = variant === 'primary';
  const isSoft = variant === 'soft';
  const isDanger = variant === 'danger';
  const isReadyActive = variant === 'readyActive';

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionBtn,
        isPrimary && styles.actionBtnPrimary,
        isSoft && styles.actionBtnSoft,
        isDanger && styles.actionBtnDanger,
        isReadyActive && styles.actionBtnReadyActive,
        variant === 'secondary' && styles.actionBtnSecondary,
        pressed && !disabled && { opacity: 0.9 },
        disabled && { opacity: 0.48 },
      ]}
    >
      {!!icon && (
        <Text
          style={[
            styles.actionBtnIcon,
            isPrimary && styles.actionBtnTextPrimary,
            isSoft && styles.actionBtnTextSoft,
            isDanger && styles.actionBtnTextDanger,
            isReadyActive && styles.actionBtnTextSoft,
          ]}
        >
          {icon}
        </Text>
      )}
      <Text
        style={[
          styles.actionBtnText,
          isPrimary && styles.actionBtnTextPrimary,
          isSoft && styles.actionBtnTextSoft,
          isDanger && styles.actionBtnTextDanger,
          isReadyActive && styles.actionBtnTextSoft,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

function RoomField({ label, ...props }) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={THEME.colors.textMuted}
        style={styles.fieldInput}
        {...props}
      />
    </View>
  );
}

export default function CompetitionRoomView({
  room,
  user,
  match,
  own,
  me,
  myTeam,
  isHost,
  isCaptain,
  preparing,
  busy,
  manageRoles,
  setManageRoles,
  scoreA,
  setScoreA,
  scoreB,
  setScoreB,
  disputeReason,
  setDisputeReason,
  reason,
  setReason,
  dateLabel,
  payload,
  command,
  editDetails,
  requireTestAlert,
  onOpenChat,
  onError,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!room) return null;

  const statusMeta = getRoomStatusMeta(room.status);
  const teamAList = room.teamA || [];
  const teamBList = room.teamB || [];
  const teamACount = room.teamACount ?? teamAList.length;
  const teamBCount = room.teamBCount ?? teamBList.length;
  const captainA = teamAList.find((m) => m.id === room.captains?.teamA);
  const captainB = teamBList.find((m) => m.id === room.captains?.teamB);
  const canStartMatch =
    !busy &&
    room.status === 'FULL' &&
    [...teamAList, ...teamBList].every((member) => member.ready) &&
    Date.now() >= Date.parse(room.scheduledAt);

  const handleCopyCode = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    try {
      await Clipboard.setStringAsync(String(room.code || ''));
      setCopiedCode(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCode(false), 1400);
    } catch (e) {
      if (onError) onError(e.message);
    }
  };

  const handleShareInvite = () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
    Share.share({
      message: `MatchSport · Fútbol ${room.formatId?.split('v')[0] || '5'}\n${room.venue?.name || 'Cancha'}, ${room.district || 'Lima'}\n${dateLabel(room.scheduledAt)} (Perú)\nCódigo: ${room.code}`,
    }).catch((e) => {
      if (onError) onError(e.message);
    });
  };

  const renderHiddenSlotRow = (idx, teamKey) => {
    const isTeamA = teamKey === 'teamA';
    return (
      <View key={`hidden-${teamKey}-${idx}`} style={styles.playerRow}>
        <View style={styles.playerRowMain}>
          <View style={styles.playerRowLeft}>
            <View style={isTeamA ? styles.dorsalCircleA : styles.dorsalCircleB}>
              <Text style={isTeamA ? styles.dorsalTextA : styles.dorsalTextB}>
                {String(idx + 1).padStart(2, '0')}
              </Text>
            </View>
            <View style={styles.playerInfoCol}>
              <Text style={styles.playerName} numberOfLines={1}>
                Jugador convocado
              </Text>
              <Text style={styles.playerRoleMeta} numberOfLines={1}>
                Visible al unirte a la sala
              </Text>
            </View>
          </View>
          <View style={[styles.readyBadge, styles.readyBadgeEquipping]}>
            <Text style={[styles.readyBadgeText, styles.readyBadgeTextEquipping]}>
              OCUPADO
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderPlayerRow = (member, idx, teamKey) => {
    const isTeamA = teamKey === 'teamA';
    const isCap = room.captains?.[teamKey] === member.id;
    const isMemberHost = member.id === room.hostUserId;

    return (
      <View key={member.id} style={styles.playerRow}>
        <View style={styles.playerRowMain}>
          <View style={styles.playerRowLeft}>
            <View style={isTeamA ? styles.dorsalCircleA : styles.dorsalCircleB}>
              <Text style={isTeamA ? styles.dorsalTextA : styles.dorsalTextB}>
                {String(idx + 1).padStart(2, '0')}
              </Text>
            </View>

            <View style={styles.playerInfoCol}>
              <View style={styles.playerNameRow}>
                <Text style={styles.playerName} numberOfLines={1}>
                  {member.name}
                </Text>
                {isCap && (
                  <View style={isTeamA ? styles.capBadgeA : styles.capBadgeB}>
                    <Text style={styles.capBadgeText}>CAP</Text>
                  </View>
                )}
              </View>
              <Text style={styles.playerRoleMeta} numberOfLines={1}>
                {isMemberHost ? 'Anfitrión de Sala' : 'Titular Confirmado'}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.readyBadge,
              member.ready ? styles.readyBadgeReady : styles.readyBadgeEquipping,
            ]}
          >
            <Text
              style={[
                styles.readyBadgeText,
                member.ready ? styles.readyBadgeTextReady : styles.readyBadgeTextEquipping,
              ]}
            >
              {member.ready ? '✓ LISTO' : 'EQUIPANDO'}
            </Text>
          </View>
        </View>

        {preparing && manageRoles && member.id !== user.id && (
          <View style={styles.transferRow}>
            {isHost && (
              <TouchableOpacity
                style={styles.transferMiniBtn}
                disabled={busy}
                activeOpacity={0.8}
                onPress={() => command('transferHost', payload({ targetUserId: member.id }))}
              >
                <Text style={styles.transferMiniText}>Dar Host</Text>
              </TouchableOpacity>
            )}
            {room.captains?.[teamKey] === user.id && (
              <TouchableOpacity
                style={styles.transferMiniBtn}
                disabled={busy}
                activeOpacity={0.8}
                onPress={() => command('transferCaptain', payload({ targetUserId: member.id }))}
              >
                <Text style={styles.transferMiniText}>Dar CAP</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.stackContainer}>
      {/* 1. Tarjeta Resumen de la Convocatoria */}
      <View style={styles.summaryCard}>
        {/* Fila superior: modalidad + código copiable */}
        <View style={styles.topChipsRow}>
          <View style={styles.modalityChip}>
            <Text style={styles.modalityChipText}>
              FÚTBOL {room.formatId?.split('v')[0] || '5'}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.copyCodeChip, copiedCode && styles.copyCodeChipCopied]}
            onPress={handleCopyCode}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Copiar código de sala ${room.code}`}
          >
            <Text style={[styles.copyCodeText, copiedCode && styles.copyCodeTextCopied]}>
              {copiedCode ? 'COPIADO' : `#${room.code}`}
            </Text>
            <Text style={[styles.copyCodeIcon, copiedCode && styles.copyCodeTextCopied]}>
              {copiedCode ? '✓' : '❐'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Nombre de cancha y ubicación */}
        <View style={styles.venueBlock}>
          <Text style={styles.venueTitle}>{room.venue?.name || 'Cancha por confirmar'}</Text>
          <View style={styles.locationRow}>
            <Text style={styles.locationPin}>📍</Text>
            <Text style={styles.locationText} numberOfLines={2}>
              {room.venue?.address ? `${room.venue.address} · ` : ''}
              {room.district || 'Lima'}
            </Text>
          </View>
        </View>

        {/* Fila de chips informativos: fecha y estado */}
        <View style={styles.infoChipsRow}>
          <View style={styles.scheduleChip}>
            <Text style={styles.scheduleIcon}>◷</Text>
            <Text style={styles.scheduleText}>{dateLabel(room.scheduledAt)}</Text>
          </View>

          <View style={[styles.statusChip, { backgroundColor: statusMeta.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: statusMeta.dot }]} />
            <Text style={[styles.statusText, { color: statusMeta.text }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>

        {/* Barra inferior interna: Chat táctico + Invitar */}
        <View style={styles.summaryFooterBar}>
          {own ? (
            <TouchableOpacity
              style={styles.chatPrimaryBtn}
              onPress={onOpenChat}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Abrir Canal Táctico / Chat"
            >
              <Text style={styles.chatPrimaryIcon}>💬</Text>
              <Text style={styles.chatPrimaryText} numberOfLines={1}>
                Canal Táctico / Chat
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.guestNoticeWrap}>
              <Text style={styles.guestNoticeText} numberOfLines={2}>
                Únete a un equipo para activar el chat
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.inviteSecondaryBtn}
            onPress={handleShareInvite}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Invitar jugadores a la sala"
          >
            <Text style={styles.inviteSecondaryIcon}>↗</Text>
            <Text style={styles.inviteSecondaryText}>Invitar</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Aviso de Partido Iniciado */}
      {match && (
        <View style={styles.matchNoticeBox}>
          <Text style={styles.matchNoticeText}>
            ⚽ Partido oficial iniciado el {dateLabel(match.startedAt)}. Alineaciones bloqueadas.
          </Text>
        </View>
      )}

      {/* Resultado Final Oficial */}
      {room.status === 'FINISHED' && (
        <View style={[styles.statusSectionCard, styles.statusSectionSuccess]}>
          <Text style={styles.sectionHeading}>🏆 Resultado Oficial Confirmado</Text>
          <Text style={styles.finalScoreBig}>
            {room.finalScore ? `${room.finalScore.teamA} - ${room.finalScore.teamB}` : '-'}
          </Text>
          <Text style={styles.outcomeCenterText}>
            {room.outcome === 'draw'
              ? '🤝 Empate Oficial'
              : room.outcome === 'teamA'
              ? '🏆 Victoria Equipo A'
              : '🏆 Victoria Equipo B'}
          </Text>
          {room.ratingUpdates && room.ratingUpdates[user.id] && (
            <Text style={styles.ratingDeltaText}>
              Tu nuevo rating Glicko-2: {Math.round(room.ratingUpdates[user.id].newRating)} (
              {room.ratingUpdates[user.id].ratingChange >= 0 ? '+' : ''}
              {Math.round(room.ratingUpdates[user.id].ratingChange)} pts)
            </Text>
          )}
          {room.resolvedBy && (
            <Text style={styles.mutedCentered}>
              Dictamen SuperAdmin: {room.resolutionReason}
            </Text>
          )}
        </View>
      )}

      {/* Disputa Arbitral en Revisión */}
      {room.status === 'DISPUTED' && (
        <View style={[styles.statusSectionCard, styles.statusSectionGold]}>
          <Text style={styles.sectionHeading}>⚖️ Disputa Arbitral en Revisión</Text>
          <Text style={styles.bodyText}>
            {room.dispute?.reason || 'Discrepancia en el marcador reportado'}
          </Text>
          <Text style={styles.mutedText}>
            El SuperAdmin está evaluando el acta congelada para emitir el dictamen oficial.
          </Text>
        </View>
      )}

      {/* Marcador Pendiente de Confirmación */}
      {room.status === 'RESULT_PENDING' && (
        <View style={[styles.statusSectionCard, styles.statusSectionInfo]}>
          <Text style={styles.sectionHeading}>⚽ Marcador Reportado</Text>
          <Text style={styles.bodyText}>
            Capitán {room.report?.reportedTeam === 'teamA' ? 'Equipo A' : 'Equipo B'} reportó:{' '}
            {room.report?.score?.teamA} - {room.report?.score?.teamB}
          </Text>
          {isCaptain && room.report?.reportedTeam !== myTeam ? (
            <>
              <RoomActionButton
                title={`✓ Confirmar resultado (${room.report?.score?.teamA} - ${room.report?.score?.teamB})`}
                variant="primary"
                disabled={busy}
                onPress={() =>
                  command('confirmScore', payload({ reportId: room.report?.reportId }))
                }
              />
              <RoomField
                label="MOTIVO SI HAY DISCREPANCIA"
                value={disputeReason}
                onChangeText={setDisputeReason}
                placeholder="Describe el marcador correcto..."
                maxLength={200}
              />
              <RoomActionButton
                title="⚖️ Disputar marcador"
                variant="danger"
                disabled={busy || !disputeReason.trim()}
                onPress={() =>
                  command(
                    'disputeScore',
                    payload({
                      reportId: room.report?.reportId,
                      reason: disputeReason.trim(),
                    })
                  )
                }
              />
            </>
          ) : (
            <Text style={styles.mutedText}>
              {room.report?.reportedTeam === myTeam
                ? 'Esperando confirmación del capitán rival...'
                : 'Esperando validación cruzada de los capitanes.'}
            </Text>
          )}
        </View>
      )}

      {/* Reportar Marcador (Solo Capitán en Partido IN_PROGRESS) */}
      {room.status === 'IN_PROGRESS' && isCaptain && (
        <View style={styles.statusSectionCard}>
          <Text style={styles.sectionHeading}>⚽ Reportar Marcador Final</Text>
          <Text style={styles.mutedText}>
            Como capitán, ingresa los goles al terminar el partido:
          </Text>
          <View style={styles.scoreInputsRow}>
            <View style={{ flex: 1 }}>
              <RoomField
                label="GOLES EQUIPO A"
                value={scoreA}
                onChangeText={setScoreA}
                keyboardType="numeric"
                maxLength={2}
              />
            </View>
            <View style={{ flex: 1 }}>
              <RoomField
                label="GOLES EQUIPO B"
                value={scoreB}
                onChangeText={setScoreB}
                keyboardType="numeric"
                maxLength={2}
              />
            </View>
          </View>
          <RoomActionButton
            title="ENVIAR MARCADOR OFICIAL"
            variant="primary"
            disabled={
              busy ||
              scoreA === '' ||
              scoreB === '' ||
              isNaN(Number(scoreA)) ||
              isNaN(Number(scoreB))
            }
            onPress={() =>
              command(
                'reportScore',
                payload({
                  score: { teamA: Number(scoreA), teamB: Number(scoreB) },
                })
              )
            }
          />
        </View>
      )}

      {/* 2. Tarjeta de Alineaciones / Equipos */}
      <View style={styles.lineupsCard}>
        {/* Bloque Equipo A · Esmeralda */}
        <View style={styles.teamBlock}>
          <View style={styles.teamHeaderA}>
            <View style={styles.teamHeaderLeft}>
              <View style={styles.teamBadgeCircleA}>
                <Text style={styles.teamBadgeCircleText}>A</Text>
              </View>
              <View style={styles.teamTitleCol}>
                <Text style={styles.teamTitle}>Equipo A · Esmeralda</Text>
                <Text style={styles.teamCountA}>
                  {teamACount}/{room.playersPerTeam} convocados
                </Text>
              </View>
            </View>

            <View style={styles.captainCol}>
              <Text style={styles.captainKickerA}>CAPITÁN</Text>
              <Text style={styles.captainNameA} numberOfLines={1}>
                {captainA
                  ? formatCaptainShort(captainA.name)
                  : !own && teamACount > 0
                  ? 'Confirmado'
                  : 'Por asignar'}
              </Text>
            </View>
          </View>

          <View style={styles.playersList}>
            {teamAList.length > 0
              ? teamAList.map((member, idx) => renderPlayerRow(member, idx, 'teamA'))
              : !own && teamACount > 0
              ? Array.from({ length: teamACount }, (_, idx) => renderHiddenSlotRow(idx, 'teamA'))
              : null}
          </View>

          {!own && preparing && teamACount < room.playersPerTeam && (
            <TouchableOpacity
              style={styles.joinSlotBtnA}
              disabled={busy}
              activeOpacity={0.85}
              onPress={() => {
                if (requireTestAlert('unirte a un equipo en la sala')) return;
                command('join', {
                  code: room.code,
                  team: 'teamA',
                  expectedRevision: room.revision,
                });
              }}
            >
              <Text style={styles.joinSlotTextA}>
                + Unirme como Titular al Equipo A ({teamACount}/{room.playersPerTeam})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Divisor central horizontal VS */}
        <View style={styles.vsDividerWrap}>
          <View style={styles.vsDividerLine} />
          <View style={styles.vsDividerPill}>
            <Text style={styles.vsLabelA}>EQ. A</Text>
            <View style={styles.vsCorePill}>
              <Text style={styles.vsCoreText}>VS</Text>
            </View>
            <Text style={styles.vsLabelB}>EQ. B</Text>
          </View>
        </View>

        {/* Bloque Equipo B · Furia Coral */}
        <View style={styles.teamBlock}>
          <View style={styles.teamHeaderB}>
            <View style={styles.teamHeaderLeft}>
              <View style={styles.teamBadgeCircleB}>
                <Text style={styles.teamBadgeCircleText}>B</Text>
              </View>
              <View style={styles.teamTitleCol}>
                <Text style={styles.teamTitle}>Equipo B · Furia Coral</Text>
                <Text style={styles.teamCountB}>
                  {teamBCount}/{room.playersPerTeam} convocados
                </Text>
              </View>
            </View>

            <View style={styles.captainCol}>
              <Text style={styles.captainKickerB}>CAPITÁN</Text>
              <Text style={styles.captainNameB} numberOfLines={1}>
                {captainB
                  ? formatCaptainShort(captainB.name)
                  : !own && teamBCount > 0
                  ? 'Confirmado'
                  : 'Por asignar'}
              </Text>
            </View>
          </View>

          <View style={styles.playersList}>
            {teamBList.length > 0
              ? teamBList.map((member, idx) => renderPlayerRow(member, idx, 'teamB'))
              : !own && teamBCount > 0
              ? Array.from({ length: teamBCount }, (_, idx) => renderHiddenSlotRow(idx, 'teamB'))
              : null}
          </View>

          {!own && preparing && teamBCount < room.playersPerTeam && (
            <TouchableOpacity
              style={styles.joinSlotBtnB}
              disabled={busy}
              activeOpacity={0.85}
              onPress={() => {
                if (requireTestAlert('unirte a un equipo en la sala')) return;
                command('join', {
                  code: room.code,
                  team: 'teamB',
                  expectedRevision: room.revision,
                });
              }}
            >
              <Text style={styles.joinSlotTextB}>
                + Unirme como Titular al Equipo B ({teamBCount}/{room.playersPerTeam})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 3. Panel de Control Inferior */}
      {(room.status === 'CANCELLED' || own || !preparing) && (
        <View style={styles.controlsCard}>
          {room.status === 'CANCELLED' ? (
            <Text style={styles.mutedText}>{room.cancelReason || 'Convocatoria cerrada'}</Text>
          ) : !own ? (
            !preparing ? (
              <Text style={styles.mutedText}>
                El partido ya comenzó. No se admiten más participantes.
              </Text>
            ) : null
          ) : (
            <>
              {preparing && (
                <RoomActionButton
                  title={
                    me?.ready
                      ? 'LISTO PARA JUGAR ✓'
                      : 'MARCAR COMO LISTO PARA JUGAR'
                  }
                  icon={me?.ready ? null : '✓'}
                  variant={me?.ready ? 'readyActive' : 'primary'}
                  disabled={busy}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    } catch (e) {}
                    command('setReady', payload({ ready: !me?.ready }));
                  }}
                />
              )}

              {preparing && isHost && (
                <View style={styles.startMatchBlock}>
                  <RoomActionButton
                    title="INICIAR PARTIDO OFICIAL"
                    icon="⚡"
                    variant="soft"
                    disabled={!canStartMatch}
                    onPress={() =>
                      Alert.alert(
                        'Iniciar partido',
                        'Se confirmarán los equipos y se cerrarán los cupos.',
                        [
                          { text: 'Volver', style: 'cancel' },
                          {
                            text: 'Iniciar',
                            onPress: () => command('start', payload({})),
                          },
                        ]
                      )
                    }
                  />
                  <Text style={styles.startHelperText}>
                    Solo el anfitrión puede iniciar cuando ambos equipos estén listos y desde la hora programada.
                  </Text>
                </View>
              )}

              {preparing && (
                <View style={styles.controlsFooterRow}>
                  <TouchableOpacity
                    style={styles.footerLinkBtn}
                    disabled={busy}
                    activeOpacity={0.75}
                    onPress={() => setManageRoles((val) => !val)}
                  >
                    <Text style={styles.footerLinkSecondary}>
                      {manageRoles ? '▴ Ocultar Opciones' : '⚙ Opciones de Sala'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.footerLinkBtn}
                    disabled={busy}
                    activeOpacity={0.75}
                    onPress={() => command('leave', payload({}))}
                  >
                    <Text style={styles.footerLinkDanger}>↪ Abandonar Sala</Text>
                  </TouchableOpacity>
                </View>
              )}

              {preparing && manageRoles && (
                <View style={styles.manageRolesExpanded}>
                  <RoomActionButton
                    title={`⇄ Cambiar al Equipo ${myTeam === 'teamA' ? 'B' : 'A'}`}
                    variant="secondary"
                    disabled={busy}
                    onPress={() =>
                      command(
                        'switchTeam',
                        payload({ team: myTeam === 'teamA' ? 'teamB' : 'teamA' })
                      )
                    }
                  />
                  {isHost && (
                    <>
                      <RoomActionButton
                        title="✎ Editar cancha, horario o modalidad"
                        variant="secondary"
                        disabled={busy}
                        onPress={editDetails}
                      />
                      <RoomField
                        label="MOTIVO DE CANCELACIÓN (SOLO ANFITRIÓN)"
                        value={reason}
                        onChangeText={setReason}
                        placeholder="Indica el motivo si deseas cancelar la sala..."
                        maxLength={1000}
                      />
                      <RoomActionButton
                        title="Cancelar convocatoria"
                        variant="danger"
                        disabled={busy || !reason.trim()}
                        onPress={() =>
                          Alert.alert(
                            'Cancelar convocatoria',
                            'Se cerrará para todos sus participantes.',
                            [
                              { text: 'Volver', style: 'cancel' },
                              {
                                text: 'Cancelar convocatoria',
                                style: 'destructive',
                                onPress: () => command('cancel', payload({ reason })),
                              },
                            ]
                          )
                        }
                      />
                    </>
                  )}
                </View>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stackContainer: {
    gap: 16,
  },

  // 1. Tarjeta Resumen de la Convocatoria
  summaryCard: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    ...THEME.shadows.sm,
  },
  topChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modalityChip: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  modalityChipText: {
    color: THEME.colors.primary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  copyCodeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  copyCodeChipCopied: {
    backgroundColor: THEME.colors.primaryLight,
    borderColor: THEME.colors.primary,
  },
  copyCodeText: {
    color: THEME.colors.textPrimary,
    fontFamily: MONO_FONT,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  copyCodeTextCopied: {
    color: THEME.colors.primary,
  },
  copyCodeIcon: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  venueBlock: {
    gap: 4,
  },
  venueTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.2,
    fontWeight: '700',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationPin: {
    fontSize: 13,
    color: THEME.colors.primary,
  },
  locationText: {
    flex: 1,
    color: THEME.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  infoChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  scheduleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  scheduleIcon: {
    color: THEME.colors.textSecondary,
    fontSize: 13,
  },
  scheduleText: {
    color: THEME.colors.textPrimary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  summaryFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 8,
  },
  chatPrimaryBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chatPrimaryIcon: {
    fontSize: 14,
  },
  chatPrimaryText: {
    color: THEME.colors.textOnPrimary,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  guestNoticeWrap: {
    flex: 1,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  guestNoticeText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  inviteSecondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  inviteSecondaryIcon: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  inviteSecondaryText: {
    color: THEME.colors.textPrimary,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '700',
  },

  // Avisos / estados especiales del partido
  matchNoticeBox: {
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(15, 92, 51, 0.22)',
  },
  matchNoticeText: {
    color: THEME.colors.primary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  statusSectionCard: {
    backgroundColor: THEME.colors.cardBg,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.sm,
  },
  statusSectionSuccess: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  statusSectionGold: {
    borderColor: THEME.colors.gold,
    borderWidth: 1.5,
  },
  statusSectionInfo: {
    borderColor: '#06b6d4',
    borderWidth: 1.5,
  },
  sectionHeading: {
    color: THEME.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  finalScoreBig: {
    color: THEME.colors.primary,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  outcomeCenterText: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  ratingDeltaText: {
    color: THEME.colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  bodyText: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
  },
  mutedText: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  mutedCentered: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
  },
  scoreInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },

  // 2. Tarjeta de Alineaciones / Equipos
  lineupsCard: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 16,
    ...THEME.shadows.sm,
  },
  teamBlock: {
    gap: 8,
  },
  teamHeaderA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: THEME.colors.primaryLight,
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.primary,
    borderRadius: 12,
    padding: 12,
  },
  teamHeaderB: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: THEME.colors.dangerLight,
    borderLeftWidth: 4,
    borderLeftColor: THEME.colors.danger,
    borderRadius: 12,
    padding: 12,
  },
  teamHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  teamBadgeCircleA: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamBadgeCircleB: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamBadgeCircleText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  teamTitleCol: {
    flex: 1,
  },
  teamTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  teamCountA: {
    color: THEME.colors.primary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  teamCountB: {
    color: THEME.colors.textPrimary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  captainCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  captainKickerA: {
    color: THEME.colors.primary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  captainNameA: {
    color: THEME.colors.primary,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  captainKickerB: {
    color: THEME.colors.textPrimary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  captainNameB: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },

  playersList: {
    gap: 8,
  },
  playerRow: {
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  playerRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  playerRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dorsalCircleA: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dorsalTextA: {
    color: THEME.colors.primary,
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dorsalCircleB: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dorsalTextB: {
    color: '#FFFFFF',
    fontFamily: MONO_FONT,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  playerInfoCol: {
    flex: 1,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerName: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    flexShrink: 1,
  },
  capBadgeA: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  capBadgeB: {
    backgroundColor: THEME.colors.danger,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  capBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  playerRoleMeta: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  readyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
    flexShrink: 0,
  },
  readyBadgeReady: {
    backgroundColor: THEME.colors.successLight,
  },
  readyBadgeEquipping: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  readyBadgeText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  readyBadgeTextReady: {
    color: THEME.colors.primary,
  },
  readyBadgeTextEquipping: {
    color: THEME.colors.textSecondary,
  },
  transferRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderLight,
  },
  transferMiniBtn: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  transferMiniText: {
    color: THEME.colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },

  joinSlotBtnA: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinSlotTextA: {
    color: THEME.colors.primary,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  joinSlotBtnB: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.dangerLight,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinSlotTextB: {
    color: THEME.colors.textPrimary,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Divisor VS
  vsDividerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  vsDividerLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: THEME.colors.border,
  },
  vsDividerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: THEME.colors.cardElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  vsLabelA: {
    color: THEME.colors.primary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  vsCorePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  vsCoreText: {
    color: THEME.colors.textPrimary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  vsLabelB: {
    color: THEME.colors.danger,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  // 3. Panel de Control Inferior
  controlsCard: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    ...THEME.shadows.sm,
  },
  startMatchBlock: {
    gap: 6,
  },
  startHelperText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  controlsFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  footerLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  footerLinkSecondary: {
    color: THEME.colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  footerLinkDanger: {
    color: THEME.colors.danger,
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  manageRolesExpanded: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },

  // Botones y campos internos
  actionBtn: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnPrimary: {
    minHeight: 48,
    backgroundColor: THEME.colors.primary,
  },
  actionBtnSoft: {
    minHeight: 44,
    backgroundColor: THEME.colors.primaryLight,
  },
  actionBtnReadyActive: {
    minHeight: 48,
    backgroundColor: THEME.colors.successLight,
    borderWidth: 1,
    borderColor: THEME.colors.primary,
  },
  actionBtnSecondary: {
    backgroundColor: THEME.colors.cardBg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  actionBtnDanger: {
    backgroundColor: THEME.colors.dangerLight,
    borderWidth: 1,
    borderColor: THEME.colors.danger,
  },
  actionBtnIcon: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  actionBtnText: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  actionBtnTextPrimary: {
    color: THEME.colors.textOnPrimary,
  },
  actionBtnTextSoft: {
    color: THEME.colors.primary,
  },
  actionBtnTextDanger: {
    color: THEME.colors.danger,
  },

  fieldContainer: {
    gap: 4,
  },
  fieldLabel: {
    color: THEME.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  fieldInput: {
    color: THEME.colors.textPrimary,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    backgroundColor: THEME.colors.cardElevated,
  },
});
