import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FormModal, LabeledInput, PrimaryButton } from '@/components/ui';
import { useSite } from '@/context/SiteContext';
import { CloudSnapshotRow, listCloudSnapshots } from '@/storage/cloudSync';
import {
  exportFullBackupJson,
  exportSiteCsvReport,
  pickAndParseBackupJson,
} from '@/storage/siteStorage';
import { COLORS } from '@/theme/colors';
import { buildWhatsAppDailyReport } from '@/utils/format';

export function ReportBackupModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const {
    data,
    activeSite,
    selectedDate,
    supabaseConfigured,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    hasPendingChanges,
    syncNow,
    saveCloudSnapshot,
    signOut,
    replaceAllData,
    resetToEmptySite,
  } = useSite();

  const [busy, setBusy] = useState(false);
  const [newBlankSiteName, setNewBlankSiteName] = useState('');
  const [snapshots, setSnapshots] = useState<CloudSnapshotRow[] | null>(null);
  const [loadingSnaps, setLoadingSnaps] = useState(false);

  const reportText = useMemo(() => {
    const sid = activeSite.id;
    return buildWhatsAppDailyReport({
      site: activeSite,
      date: selectedDate,
      workers: data.workers.filter((w) => w.siteId === sid),
      attendance: data.attendance.filter((a) => a.siteId === sid && a.date === selectedDate),
      civilWorks: data.civilWorks.filter((c) => c.siteId === sid && c.date === selectedDate),
      pipeLayings: data.pipeLayings.filter((p) => p.siteId === sid && p.date === selectedDate),
      connections: data.connections.filter((c) => c.siteId === sid && c.date === selectedDate),
      jcbRunning: data.jcbRunning.filter((j) => j.siteId === sid && j.date === selectedDate),
      jcbDiesel: data.jcbDiesel.filter((d) => d.siteId === sid && d.date === selectedDate),
      ledgerDay: data.ledger.filter((l) => l.siteId === sid && l.date === selectedDate),
      allSiteLedger: data.ledger.filter((l) => l.siteId === sid),
    });
  }, [activeSite, data, selectedDate]);

  const userMeta = (user?.user_metadata || {}) as { full_name?: string; phone?: string };

  const handleShareWhatsApp = async () => {
    const encoded = encodeURIComponent(reportText);
    const waUrl = `whatsapp://send?text=${encoded}`;
    try {
      const canOpen = await Linking.canOpenURL(waUrl);
      if (canOpen) {
        await Linking.openURL(waUrl);
        return;
      }
    } catch {
      // Fallback to native share sheet
    }
    try {
      await Share.share({ message: reportText });
    } catch (err) {
      Alert.alert('Share Failed', String(err));
    }
  };

  const handleSystemShare = async () => {
    try {
      await Share.share({ message: reportText });
    } catch (err) {
      Alert.alert('Share Failed', String(err));
    }
  };

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      Alert.alert('Action Failed', err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSnapshots = async () => {
    if (!user) return;
    setLoadingSnaps(true);
    try {
      const list = await listCloudSnapshots(user.id);
      setSnapshots(list);
    } catch (err) {
      Alert.alert('Failed to Load Snapshots', err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingSnaps(false);
    }
  };

  const handleRestoreSnapshot = (snap: CloudSnapshotRow) => {
    if (Platform.OS === 'web') {
      replaceAllData(snap.data);
      onClose();
      return;
    }
    Alert.alert(
      'Restore Cloud Snapshot?',
      `Restore backup from ${new Date(snap.created_at).toLocaleString()}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
          onPress: () => {
            replaceAllData(snap.data);
            onClose();
          },
        },
      ]
    );
  };

  const handleImportBackup = () => {
    runAction(async () => {
      const parsed = await pickAndParseBackupJson();
      if (!parsed) return;
      if (Platform.OS === 'web') {
        replaceAllData(parsed);
        onClose();
        return;
      }
      Alert.alert(
        'Restore Backup?',
        `This will replace current data with ${parsed.sites.length} site(s) from the backup file.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: () => {
              replaceAllData(parsed);
              onClose();
            },
          },
        ]
      );
    });
  };

  const handleResetBlank = () => {
    const name = newBlankSiteName.trim() || 'My Construction Site';
    if (Platform.OS === 'web') {
      resetToEmptySite(name);
      setNewBlankSiteName('');
      onClose();
      return;
    }
    Alert.alert(
      'Start Fresh?',
      `This clears all existing records and creates a clean empty site "${name}".`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: () => {
            resetToEmptySite(name);
            setNewBlankSiteName('');
            onClose();
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    const proceed = () => {
      onClose();
      signOut();
    };
    if (Platform.OS === 'web') {
      proceed();
      return;
    }
    Alert.alert(
      'Sign Out?',
      hasPendingChanges
        ? 'You have offline entries waiting to sync. Signing out while offline may keep them unsynced. Continue?'
        : 'Your data is backed up to your email account. Sign in anytime on any phone to restore it.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: proceed },
      ]
    );
  };

  const syncLabel =
    syncStatus === 'synced' && !hasPendingChanges
      ? 'Auto-Synced to Cloud'
      : syncStatus === 'syncing'
      ? 'Syncing...'
      : syncStatus === 'offline' || hasPendingChanges
      ? 'Saved Offline (Pending Sync)'
      : syncStatus === 'unconfigured'
      ? 'Cloud Not Configured'
      : 'Ready';

  return (
    <FormModal visible={visible} title="Reports, Account & Cloud Backup" onClose={onClose}>
      {supabaseConfigured && user ? (
        <>
          <Text style={styles.sectionLabel}>Account & Auto Cloud Backup</Text>
          <View style={styles.accountBox}>
            <View style={styles.accountTop}>
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={18} color={COLORS.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.accountName}>
                  {userMeta.full_name || user.email}
                </Text>
                <Text style={styles.accountMeta}>
                  {user.email}
                  {userMeta.phone ? ` • ${userMeta.phone}` : ''}
                </Text>
              </View>
              <Pressable onPress={handleSignOut} style={styles.signOutPill}>
                <Ionicons name="log-out-outline" size={15} color={COLORS.red} />
                <Text style={styles.signOutText}>Sign Out</Text>
              </Pressable>
            </View>

            <View style={styles.syncRow}>
              <Text style={styles.syncStatusText}>Status: {syncLabel}</Text>
              {lastSyncedAt ? (
                <Text style={styles.syncTimeText}>
                  {new Date(lastSyncedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              ) : null}
            </View>
            {syncError ? <Text style={styles.syncErrText}>{syncError}</Text> : null}

            <View style={[styles.btnRow, { marginTop: 10 }]}>
              <View style={styles.flexOne}>
                <PrimaryButton
                  label="Sync Now"
                  icon="sync-outline"
                  color={COLORS.navy}
                  disabled={busy || syncStatus === 'syncing'}
                  onPress={() => runAction(syncNow)}
                />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton
                  label="Save Snapshot"
                  icon="cloud-upload-outline"
                  color={COLORS.green}
                  disabled={busy}
                  onPress={() =>
                    runAction(async () => {
                      await saveCloudSnapshot(`Backup ${selectedDate}`);
                      Alert.alert('Saved', 'Cloud backup snapshot saved to your account.');
                      if (snapshots !== null) {
                        await handleLoadSnapshots();
                      }
                    })
                  }
                />
              </View>
            </View>

            <Pressable onPress={handleLoadSnapshots} style={styles.snapToggleBtn}>
              <Ionicons name="time-outline" size={15} color={COLORS.blue} />
              <Text style={styles.snapToggleText}>
                {snapshots === null ? 'View Cloud Backup Snapshots' : 'Refresh Snapshots'}
              </Text>
            </Pressable>

            {loadingSnaps ? (
              <ActivityIndicator size="small" color={COLORS.amber} style={{ marginTop: 8 }} />
            ) : snapshots !== null ? (
              snapshots.length === 0 ? (
                <Text style={styles.emptySnapText}>
                  No manual snapshots yet. Your live data still auto-syncs on every edit.
                </Text>
              ) : (
                <View style={styles.snapList}>
                  {snapshots.map((snap) => (
                    <View key={snap.id} style={styles.snapItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.snapLabel}>{snap.label}</Text>
                        <Text style={styles.snapDate}>
                          {new Date(snap.created_at).toLocaleString()}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleRestoreSnapshot(snap)}
                        style={styles.restoreMiniBtn}
                      >
                        <Text style={styles.restoreMiniText}>Restore</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )
            ) : null}
          </View>

          <View style={styles.divider} />
        </>
      ) : null}

      <Text style={styles.sectionLabel}>WhatsApp Daily Report ({selectedDate})</Text>
      <View style={styles.previewBox}>
        <Text style={styles.previewText} selectable>
          {reportText}
        </Text>
      </View>

      <View style={styles.btnRow}>
        <View style={styles.flexOne}>
          <PrimaryButton
            label="WhatsApp"
            icon="logo-whatsapp"
            color="#16A34A"
            onPress={handleShareWhatsApp}
          />
        </View>
        <View style={styles.flexOne}>
          <PrimaryButton
            label="Share Text"
            icon="share-social-outline"
            color={COLORS.navy}
            onPress={handleSystemShare}
          />
        </View>
      </View>

      <View style={styles.divider} />

      <Text style={styles.sectionLabel}>Excel / CSV & Local File Backup</Text>
      <View style={styles.stackGap}>
        <PrimaryButton
          label={busy ? 'Preparing...' : `Export "${activeSite.name}" CSV (Excel)`}
          icon="document-text-outline"
          color={COLORS.blue}
          disabled={busy}
          onPress={() => runAction(() => exportSiteCsvReport(data, activeSite.id))}
        />
        <PrimaryButton
          label="Export Full JSON Backup (All Sites)"
          icon="cloud-download-outline"
          color={COLORS.amber}
          disabled={busy}
          onPress={() => runAction(() => exportFullBackupJson(data))}
        />
        <PrimaryButton
          label="Restore Backup from JSON File"
          icon="folder-open-outline"
          color={COLORS.navyLight}
          disabled={busy}
          onPress={handleImportBackup}
        />
      </View>

      <View style={styles.divider} />

      <Text style={styles.sectionLabel}>Reset / Clean Start</Text>
      <LabeledInput
        label="New Clean Site Name (Optional)"
        value={newBlankSiteName}
        onChangeText={setNewBlankSiteName}
        placeholder="e.g., Sector 9 Pipeline Project"
      />
      <Pressable onPress={handleResetBlank} style={[styles.outlineBtn, styles.dangerOutline]}>
        <Ionicons name="trash-outline" size={16} color={COLORS.red} />
        <Text style={[styles.outlineBtnText, { color: COLORS.red }]}>Clear & Start Fresh</Text>
      </Pressable>
    </FormModal>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  accountBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  accountTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  accountMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  signOutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.red,
  },
  syncRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  syncStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  syncTimeText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  syncErrText: {
    fontSize: 11,
    color: COLORS.red,
    marginTop: 4,
  },
  snapToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
  },
  snapToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.blue,
  },
  emptySnapText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
  },
  snapList: {
    marginTop: 8,
    gap: 6,
  },
  snapItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 8,
  },
  snapLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  snapDate: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  restoreMiniBtn: {
    backgroundColor: COLORS.blueBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  restoreMiniText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.blue,
  },
  previewBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  previewText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.text,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  stackGap: {
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 18,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  dangerOutline: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
});
