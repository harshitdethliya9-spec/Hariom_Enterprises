import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ReportBackupModal } from '@/components/ReportBackupModal';
import { FormModal, LabeledInput, PrimaryButton } from '@/components/ui';
import { useSite } from '@/context/SiteContext';
import { COLORS } from '@/theme/colors';
import { formatDisplayDate, getTodayISO, isValidISODate, shiftDateISO } from '@/utils/format';

export function SiteHeader({ subtitle }: { subtitle?: string }) {
  const {
    data,
    activeSite,
    selectedDate,
    setSelectedDate,
    setActiveSiteId,
    addSite,
    deleteSite,
    syncStatus,
    hasPendingChanges,
  } = useSite();

  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [dateInputOpen, setDateInputOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState(selectedDate);

  const [addingSite, setAddingSite] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [clientName, setClientName] = useState('');

  const isToday = selectedDate === getTodayISO();

  const handleSaveSite = () => {
    if (!siteName.trim()) {
      Alert.alert('Site Name Required', 'Please enter a construction site name.');
      return;
    }
    addSite({
      name: siteName.trim(),
      location: siteLocation.trim() || 'Main Site',
      clientName: clientName.trim() || 'Hariom Enterprises',
      startDate: getTodayISO(),
      status: 'active',
    });
    setSiteName('');
    setSiteLocation('');
    setClientName('');
    setAddingSite(false);
    setSiteModalOpen(false);
  };

  const handleDeleteSite = (id: string, name: string) => {
    if (data.sites.length <= 1) {
      Alert.alert('Cannot Delete', 'At least one construction site must remain.');
      return;
    }
    if (Platform.OS === 'web') {
      deleteSite(id);
      return;
    }
    Alert.alert(
      'Delete Site?',
      `Delete "${name}" and all its attendance, work, JCB, and cashbook records?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSite(id) },
      ]
    );
  };

  const handleApplyDateDraft = () => {
    const trimmed = dateDraft.trim();
    if (!isValidISODate(trimmed)) {
      Alert.alert('Invalid Date', 'Please enter date as YYYY-MM-DD (e.g., 2026-12-17).');
      return;
    }
    setSelectedDate(trimmed);
    setDateInputOpen(false);
  };

  return (
    <>
      <SafeAreaView edges={['top']} style={styles.safeTop}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => setSiteModalOpen(true)}
            style={({ pressed }) => [styles.siteBtn, { opacity: pressed ? 0.85 : 1 }]}
          >
            <View style={styles.siteIconBadge}>
              <Ionicons name="construct" size={16} color={COLORS.navy} />
            </View>
            <View style={styles.siteInfo}>
              <View style={styles.siteNameRow}>
                <Text style={styles.siteName} numberOfLines={1}>
                  {activeSite.name}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#CBD5E1" />
              </View>
              <Text style={styles.siteMeta} numberOfLines={1}>
                {subtitle || activeSite.location}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setReportModalOpen(true)}
            style={({ pressed }) => [styles.reportBtn, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Ionicons
              name={
                syncStatus === 'synced' && !hasPendingChanges
                  ? 'cloud-done-outline'
                  : syncStatus === 'syncing'
                  ? 'sync-outline'
                  : syncStatus === 'offline' || hasPendingChanges
                  ? 'cloud-offline-outline'
                  : 'share-outline'
              }
              size={16}
              color={
                syncStatus === 'synced' && !hasPendingChanges
                  ? '#4ADE80'
                  : syncStatus === 'offline' || hasPendingChanges
                  ? '#FBBF24'
                  : COLORS.white
              }
            />
            <Text style={styles.reportBtnText}>Report</Text>
          </Pressable>
        </View>

        <View style={styles.dateBar}>
          <Pressable
            onPress={() => setSelectedDate(shiftDateISO(selectedDate, -1))}
            style={styles.dateArrow}
            hitSlop={8}
          >
            <Ionicons name="chevron-back" size={18} color={COLORS.white} />
          </Pressable>

          <Pressable
            onPress={() => {
              setDateDraft(selectedDate);
              setDateInputOpen(true);
            }}
            style={styles.dateCenter}
          >
            <Ionicons name="calendar-outline" size={15} color="#FBBF24" />
            <Text style={styles.dateText}>{formatDisplayDate(selectedDate)}</Text>
            {isToday ? <Text style={styles.todayBadge}>TODAY</Text> : null}
          </Pressable>

          {!isToday ? (
            <Pressable
              onPress={() => setSelectedDate(getTodayISO())}
              style={styles.jumpTodayBtn}
            >
              <Text style={styles.jumpTodayText}>Today</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setSelectedDate(shiftDateISO(selectedDate, 1))}
            style={styles.dateArrow}
            hitSlop={8}
          >
            <Ionicons name="chevron-forward" size={18} color={COLORS.white} />
          </Pressable>
        </View>
      </SafeAreaView>

      {/* Site Switcher & Add Site Modal */}
      <FormModal
        visible={siteModalOpen}
        title={addingSite ? 'Add New Construction Site' : 'Switch or Manage Sites'}
        onClose={() => {
          setAddingSite(false);
          setSiteModalOpen(false);
        }}
      >
        {addingSite ? (
          <>
            <LabeledInput
              label="Site / Project Name *"
              value={siteName}
              onChangeText={setSiteName}
              placeholder="e.g., Ward 14 Water Supply Line"
            />
            <LabeledInput
              label="Location / Area"
              value={siteLocation}
              onChangeText={setSiteLocation}
              placeholder="e.g., Gandhi Nagar, Jaipur"
            />
            <LabeledInput
              label="Client / Department"
              value={clientName}
              onChangeText={setClientName}
              placeholder="e.g., PHED / Municipal Corp"
            />
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setAddingSite(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Back</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <PrimaryButton label="Create Site" icon="add-circle" onPress={handleSaveSite} />
              </View>
            </View>
          </>
        ) : (
          <>
            {data.sites.map((site) => {
              const isCurrent = site.id === activeSite.id;
              return (
                <View
                  key={site.id}
                  style={[styles.siteRow, isCurrent && styles.siteRowActive]}
                >
                  <Pressable
                    style={styles.siteRowMain}
                    onPress={() => {
                      setActiveSiteId(site.id);
                      setSiteModalOpen(false);
                    }}
                  >
                    <Ionicons
                      name={isCurrent ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={isCurrent ? COLORS.amber : COLORS.textMuted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.siteRowTitle}>{site.name}</Text>
                      <Text style={styles.siteRowSub}>
                        {site.location} • {site.clientName}
                      </Text>
                    </View>
                  </Pressable>
                  {data.sites.length > 1 ? (
                    <Pressable
                      onPress={() => handleDeleteSite(site.id, site.name)}
                      hitSlop={8}
                      style={styles.deleteIconBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}

            <View style={{ marginTop: 10 }}>
              <PrimaryButton
                label="Add New Construction Site"
                icon="add-circle-outline"
                onPress={() => setAddingSite(true)}
              />
            </View>
          </>
        )}
      </FormModal>

      {/* Direct Date Jump Modal */}
      <FormModal
        visible={dateInputOpen}
        title="Jump to Date"
        onClose={() => setDateInputOpen(false)}
      >
        <LabeledInput
          label="Enter Date (YYYY-MM-DD)"
          value={dateDraft}
          onChangeText={setDateDraft}
          placeholder="2026-12-17"
          autoCapitalize="none"
        />
        <View style={styles.modalBtnRow}>
          <Pressable
            onPress={() => {
              setSelectedDate(getTodayISO());
              setDateInputOpen(false);
            }}
            style={styles.cancelBtn}
          >
            <Text style={styles.cancelBtnText}>Today</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="Go to Date" icon="calendar" onPress={handleApplyDateDraft} />
          </View>
        </View>
      </FormModal>

      <ReportBackupModal visible={reportModalOpen} onClose={() => setReportModalOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  siteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  siteIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  siteInfo: {
    flex: 1,
  },
  siteNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  siteName: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
    flexShrink: 1,
  },
  siteMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 1,
  },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navyLight,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  reportBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navyLight,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 6,
  },
  dateArrow: {
    width: 32,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#334155',
  },
  dateCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dateText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  todayBadge: {
    backgroundColor: COLORS.amber,
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  jumpTodayBtn: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  jumpTodayText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  siteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: COLORS.surfaceMuted,
  },
  siteRowActive: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.amberBg,
  },
  siteRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  siteRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  siteRowSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  deleteIconBtn: {
    padding: 8,
  },
  modalBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
