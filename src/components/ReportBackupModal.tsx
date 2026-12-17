import React, { useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FormModal, LabeledInput, PrimaryButton } from '@/components/ui';
import { useSite } from '@/context/SiteContext';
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
    replaceAllData,
    resetToEmptySite,
    resetToSampleData,
  } = useSite();
  const [busy, setBusy] = useState(false);
  const [newBlankSiteName, setNewBlankSiteName] = useState('');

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
        `This will replace current device data with ${parsed.sites.length} site(s) from the backup file.`,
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
      `This deletes all sample/existing records and creates a clean empty site "${name}".`,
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

  return (
    <FormModal visible={visible} title="Daily Report & Offline Backup" onClose={onClose}>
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

      <Text style={styles.sectionLabel}>Excel / CSV & Offline Backup</Text>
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
      <View style={styles.btnRow}>
        <Pressable onPress={handleResetBlank} style={[styles.outlineBtn, styles.dangerOutline]}>
          <Ionicons name="trash-outline" size={16} color={COLORS.red} />
          <Text style={[styles.outlineBtnText, { color: COLORS.red }]}>Clear & Start Fresh</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            resetToSampleData();
            onClose();
          }}
          style={styles.outlineBtn}
        >
          <Ionicons name="refresh-outline" size={16} color={COLORS.navy} />
          <Text style={styles.outlineBtnText}>Load Demo Data</Text>
        </Pressable>
      </View>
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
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
