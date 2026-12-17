import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SiteHeader } from '@/components/SiteHeader';
import {
  Card,
  ChipSelector,
  EmptyState,
  FormModal,
  LabeledInput,
  PrimaryButton,
  SectionTitle,
  SegmentedControl,
} from '@/components/ui';
import { useSite } from '@/context/SiteContext';
import { COLORS } from '@/theme/colors';
import {
  AttendanceRecord,
  AttendanceStatus,
  WORKER_ROLES,
  Worker,
  WorkerRole,
} from '@/types/site';
import { formatCurrency, formatNumber, parsePositiveNumber } from '@/utils/format';

type TabMode = 'sheet' | 'summary' | 'workers';

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthTitle(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export default function AttendanceScreen() {
  const {
    data,
    activeSite,
    selectedDate,
    addWorker,
    updateWorker,
    deleteWorker,
    setAttendanceForWorker,
    markAllPresent,
  } = useSite();

  const [mode, setMode] = useState<TabMode>('sheet');
  const [summaryMonth, setSummaryMonth] = useState<string>(() => selectedDate.slice(0, 7));

  // Add/Edit Worker Modal
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [wName, setWName] = useState('');
  const [wRole, setWRole] = useState<WorkerRole>('Helper');
  const [wWage, setWWage] = useState('600');
  const [wPhone, setWPhone] = useState('');

  // OT & Advance Modal
  const [extraModalWorker, setExtraModalWorker] = useState<Worker | null>(null);
  const [otDraft, setOtDraft] = useState('0');
  const [advDraft, setAdvDraft] = useState('0');
  const [noteDraft, setNoteDraft] = useState('');

  const siteWorkers = useMemo(
    () => data.workers.filter((w) => w.siteId === activeSite.id),
    [data.workers, activeSite.id]
  );

  const activeWorkers = useMemo(
    () => siteWorkers.filter((w) => w.active),
    [siteWorkers]
  );

  const dayAttendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of data.attendance) {
      if (rec.siteId === activeSite.id && rec.date === selectedDate) {
        map.set(rec.workerId, rec);
      }
    }
    return map;
  }, [data.attendance, activeSite.id, selectedDate]);

  const dayStats = useMemo(() => {
    let present = 0;
    let half = 0;
    let absent = 0;
    let wages = 0;
    let advances = 0;

    for (const w of activeWorkers) {
      const rec = dayAttendanceMap.get(w.id);
      if (rec?.status === 'present') {
        present += 1;
        wages += w.dailyWage;
      } else if (rec?.status === 'half') {
        half += 1;
        wages += w.dailyWage * 0.5;
      } else if (rec?.status === 'absent') {
        absent += 1;
      }
      advances += rec?.advancePaid ?? 0;
    }
    return {
      present,
      half,
      absent,
      manDays: present + half * 0.5,
      wages,
      advances,
    };
  }, [activeWorkers, dayAttendanceMap]);

  const monthlySummary = useMemo(() => {
    const monthRecords = data.attendance.filter(
      (a) => a.siteId === activeSite.id && a.date.startsWith(summaryMonth)
    );
    return siteWorkers.map((w) => {
      const recs = monthRecords.filter((r) => r.workerId === w.id);
      const present = recs.filter((r) => r.status === 'present').length;
      const half = recs.filter((r) => r.status === 'half').length;
      const manDays = present + half * 0.5;
      const overtime = recs.reduce((s, r) => s + (r.overtimeHours || 0), 0);
      const earned = manDays * w.dailyWage;
      const advance = recs.reduce((s, r) => s + (r.advancePaid || 0), 0);
      return {
        worker: w,
        present,
        half,
        manDays,
        overtime,
        earned,
        advance,
        netPayable: earned - advance,
      };
    });
  }, [data.attendance, activeSite.id, siteWorkers, summaryMonth]);

  const openAddWorker = () => {
    setEditingWorker(null);
    setWName('');
    setWRole('Helper');
    setWWage('600');
    setWPhone('');
    setWorkerModalOpen(true);
  };

  const openEditWorker = (w: Worker) => {
    setEditingWorker(w);
    setWName(w.name);
    setWRole(w.role);
    setWWage(String(w.dailyWage));
    setWPhone(w.phone || '');
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = () => {
    if (!wName.trim()) {
      Alert.alert('Name Required', 'Enter the worker name.');
      return;
    }
    const wage = parsePositiveNumber(wWage);
    if (editingWorker) {
      updateWorker({
        ...editingWorker,
        name: wName.trim(),
        role: wRole,
        dailyWage: wage,
        phone: wPhone.trim() || undefined,
      });
    } else {
      addWorker({
        name: wName.trim(),
        role: wRole,
        dailyWage: wage,
        phone: wPhone.trim() || undefined,
        active: true,
      });
    }
    setWorkerModalOpen(false);
  };

  const handleDeleteWorker = (w: Worker) => {
    if (Platform.OS === 'web') {
      deleteWorker(w.id);
      return;
    }
    Alert.alert(
      'Delete Worker?',
      `Remove ${w.name} and their attendance records on this site?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteWorker(w.id) },
      ]
    );
  };

  const openExtraModal = (w: Worker) => {
    const rec = dayAttendanceMap.get(w.id);
    setExtraModalWorker(w);
    setOtDraft(String(rec?.overtimeHours ?? 0));
    setAdvDraft(String(rec?.advancePaid ?? 0));
    setNoteDraft(rec?.note ?? '');
  };

  const handleSaveExtras = () => {
    if (!extraModalWorker) return;
    const rec = dayAttendanceMap.get(extraModalWorker.id);
    const status: AttendanceStatus = rec?.status ?? 'present';
    setAttendanceForWorker(
      extraModalWorker.id,
      status,
      parsePositiveNumber(otDraft),
      parsePositiveNumber(advDraft),
      noteDraft.trim() || undefined
    );
    setExtraModalWorker(null);
  };

  return (
    <View style={styles.screen}>
      <SiteHeader subtitle="Labour Attendance & Wage Sheet" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { label: 'Daily Sheet', value: 'sheet' },
            { label: 'Monthly Sheet', value: 'summary' },
            { label: `Workers (${siteWorkers.length})`, value: 'workers' },
          ]}
        />

        {mode === 'sheet' ? (
          <>
            <Card style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: COLORS.green }]}>{dayStats.present}</Text>
                  <Text style={styles.statLbl}>Present</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: COLORS.amber }]}>{dayStats.half}</Text>
                  <Text style={styles.statLbl}>Half Day</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: COLORS.red }]}>{dayStats.absent}</Text>
                  <Text style={styles.statLbl}>Absent</Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[styles.statVal, { color: COLORS.navy }]}>
                    {formatNumber(dayStats.manDays)}
                  </Text>
                  <Text style={styles.statLbl}>Man-days</Text>
                </View>
              </View>
              <View style={styles.wageStrip}>
                <Text style={styles.wageStripText}>
                  Est. Day Wage: <Text style={styles.bold}>{formatCurrency(dayStats.wages)}</Text>
                </Text>
                <Text style={styles.wageStripText}>
                  Advance: <Text style={styles.bold}>{formatCurrency(dayStats.advances)}</Text>
                </Text>
              </View>
            </Card>

            <View style={styles.actionBar}>
              <Pressable onPress={markAllPresent} style={styles.quickOutlineBtn}>
                <Ionicons name="checkmark-done" size={16} color={COLORS.green} />
                <Text style={[styles.quickOutlineText, { color: COLORS.green }]}>
                  Mark All Present
                </Text>
              </Pressable>
              <Pressable onPress={openAddWorker} style={styles.quickSolidBtn}>
                <Ionicons name="person-add" size={15} color={COLORS.white} />
                <Text style={styles.quickSolidText}>Add Worker</Text>
              </Pressable>
            </View>

            {activeWorkers.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="No Active Workers on This Site"
                subtitle="Tap 'Add Worker' to build your site labour roster and mark daily attendance."
              />
            ) : (
              activeWorkers.map((worker) => {
                const rec = dayAttendanceMap.get(worker.id);
                const status = rec?.status;
                return (
                  <Card key={worker.id} style={styles.workerCard}>
                    <View style={styles.workerTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.workerName}>{worker.name}</Text>
                        <Text style={styles.workerMeta}>
                          {worker.role} • {formatCurrency(worker.dailyWage)}/day
                        </Text>
                      </View>
                      <Pressable onPress={() => openExtraModal(worker)} style={styles.extraBtn}>
                        <Ionicons name="cash-outline" size={14} color={COLORS.navy} />
                        <Text style={styles.extraBtnText}>OT / Adv</Text>
                      </Pressable>
                    </View>

                    <View style={styles.statusRow}>
                      {(
                        [
                          { key: 'present', label: 'Present (P)', color: COLORS.green, bg: COLORS.greenBg },
                          { key: 'half', label: 'Half (H)', color: COLORS.amber, bg: COLORS.amberBg },
                          { key: 'absent', label: 'Absent (A)', color: COLORS.red, bg: COLORS.redBg },
                        ] as const
                      ).map((opt) => {
                        const selected = status === opt.key;
                        return (
                          <Pressable
                            key={opt.key}
                            onPress={() => setAttendanceForWorker(worker.id, opt.key)}
                            style={[
                              styles.statusPill,
                              selected
                                ? { backgroundColor: opt.bg, borderColor: opt.color }
                                : undefined,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                selected ? { color: opt.color } : undefined,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {(rec?.overtimeHours || rec?.advancePaid || rec?.note) ? (
                      <View style={styles.extraBadgeRow}>
                        {rec.overtimeHours > 0 ? (
                          <Text style={styles.extraTag}>OT: {rec.overtimeHours} hrs</Text>
                        ) : null}
                        {rec.advancePaid > 0 ? (
                          <Text style={styles.extraTag}>
                            Adv: {formatCurrency(rec.advancePaid)}
                          </Text>
                        ) : null}
                        {rec.note ? <Text style={styles.extraNote}>{rec.note}</Text> : null}
                      </View>
                    ) : null}
                  </Card>
                );
              })
            )}
          </>
        ) : null}

        {mode === 'summary' ? (
          <>
            <Card>
              <View style={styles.monthHeader}>
                <Pressable
                  onPress={() => setSummaryMonth((m) => shiftMonth(m, -1))}
                  style={styles.monthArrow}
                >
                  <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
                </Pressable>
                <Text style={styles.monthTitle}>{formatMonthTitle(summaryMonth)}</Text>
                <Pressable
                  onPress={() => setSummaryMonth((m) => shiftMonth(m, 1))}
                  style={styles.monthArrow}
                >
                  <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
                </Pressable>
              </View>
            </Card>

            {monthlySummary.length === 0 ? (
              <EmptyState
                icon="calendar-outline"
                title="No Workers Yet"
                subtitle="Add workers to see monthly attendance and wage calculations."
              />
            ) : (
              monthlySummary.map((row) => (
                <Card key={row.worker.id}>
                  <View style={styles.workerTop}>
                    <View>
                      <Text style={styles.workerName}>{row.worker.name}</Text>
                      <Text style={styles.workerMeta}>
                        {row.worker.role} • {formatCurrency(row.worker.dailyWage)}/day
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.netPayLabel}>Net Payable</Text>
                      <Text style={styles.netPayVal}>{formatCurrency(row.netPayable)}</Text>
                    </View>
                  </View>
                  <View style={styles.monthlyGrid}>
                    <Text style={styles.monthlyStat}>
                      Days: <Text style={styles.bold}>{formatNumber(row.manDays)}</Text> ({row.present}P, {row.half}H)
                    </Text>
                    <Text style={styles.monthlyStat}>
                      Earned: <Text style={styles.bold}>{formatCurrency(row.earned)}</Text>
                    </Text>
                    <Text style={styles.monthlyStat}>
                      Advance: <Text style={[styles.bold, { color: COLORS.red }]}>{formatCurrency(row.advance)}</Text>
                    </Text>
                    {row.overtime > 0 ? (
                      <Text style={styles.monthlyStat}>
                        OT: <Text style={styles.bold}>{formatNumber(row.overtime)} hrs</Text>
                      </Text>
                    ) : null}
                  </View>
                </Card>
              ))
            )}
          </>
        ) : null}

        {mode === 'workers' ? (
          <>
            <SectionTitle
              title="Site Worker Roster"
              right={
                <Pressable onPress={openAddWorker} style={styles.quickSolidBtn}>
                  <Ionicons name="add" size={16} color={COLORS.white} />
                  <Text style={styles.quickSolidText}>New Worker</Text>
                </Pressable>
              }
            />
            {siteWorkers.length === 0 ? (
              <EmptyState
                icon="person-add-outline"
                title="No Workers Added"
                subtitle="Tap 'New Worker' to add masons, fitters, helpers, plumbers, or operators."
              />
            ) : (
              siteWorkers.map((w) => (
                <Card key={w.id}>
                  <View style={styles.workerTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.workerName}>
                        {w.name} {!w.active ? '(Inactive)' : ''}
                      </Text>
                      <Text style={styles.workerMeta}>
                        {w.role} • {formatCurrency(w.dailyWage)}/day
                        {w.phone ? ` • ${w.phone}` : ''}
                      </Text>
                    </View>
                    <View style={styles.iconActionRow}>
                      <Pressable
                        onPress={() => updateWorker({ ...w, active: !w.active })}
                        style={styles.iconSquareBtn}
                      >
                        <Ionicons
                          name={w.active ? 'pause-circle-outline' : 'play-circle-outline'}
                          size={19}
                          color={w.active ? COLORS.amber : COLORS.green}
                        />
                      </Pressable>
                      <Pressable onPress={() => openEditWorker(w)} style={styles.iconSquareBtn}>
                        <Ionicons name="create-outline" size={19} color={COLORS.blue} />
                      </Pressable>
                      <Pressable onPress={() => handleDeleteWorker(w)} style={styles.iconSquareBtn}>
                        <Ionicons name="trash-outline" size={19} color={COLORS.red} />
                      </Pressable>
                    </View>
                  </View>
                </Card>
              ))
            )}
          </>
        ) : null}
      </ScrollView>

      {/* Add / Edit Worker Modal */}
      <FormModal
        visible={workerModalOpen}
        title={editingWorker ? 'Edit Worker' : 'Add Worker to Site'}
        onClose={() => setWorkerModalOpen(false)}
      >
        <LabeledInput
          label="Worker Full Name *"
          value={wName}
          onChangeText={setWName}
          placeholder="e.g., Ramesh Kumar"
        />
        <ChipSelector
          label="Trade / Role"
          options={WORKER_ROLES}
          value={wRole}
          onChange={(v) => setWRole(v as WorkerRole)}
        />
        <LabeledInput
          label="Daily Wage (₹) *"
          value={wWage}
          onChangeText={setWWage}
          keyboardType="decimal-pad"
          placeholder="600"
        />
        <LabeledInput
          label="Phone Number (Optional)"
          value={wPhone}
          onChangeText={setWPhone}
          keyboardType="phone-pad"
          placeholder="10-digit mobile"
        />
        <PrimaryButton
          label={editingWorker ? 'Save Changes' : 'Add Worker'}
          icon="checkmark-circle"
          onPress={handleSaveWorker}
        />
      </FormModal>

      {/* OT / Advance Modal */}
      <FormModal
        visible={Boolean(extraModalWorker)}
        title={`OT & Advance: ${extraModalWorker?.name ?? ''}`}
        onClose={() => setExtraModalWorker(null)}
      >
        <LabeledInput
          label="Overtime Hours"
          value={otDraft}
          onChangeText={setOtDraft}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <LabeledInput
          label="Advance Paid Today (₹)"
          value={advDraft}
          onChangeText={setAdvDraft}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        <LabeledInput
          label="Note (Optional)"
          value={noteDraft}
          onChangeText={setNoteDraft}
          placeholder="e.g., Paid cash for food/travel"
        />
        <PrimaryButton
          label="Save OT & Advance"
          icon="checkmark-circle"
          onPress={handleSaveExtras}
        />
      </FormModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  summaryCard: {
    padding: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLbl: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  wageStrip: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  wageStripText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  bold: {
    fontWeight: '800',
    color: COLORS.text,
  },
  actionBar: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  quickOutlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.greenBg,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  quickOutlineText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickSolidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
  },
  quickSolidText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  workerCard: {
    padding: 12,
  },
  workerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  workerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  workerMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  extraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  extraBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  extraBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  extraTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.amber,
    backgroundColor: COLORS.amberBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  extraNote: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthArrow: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  netPayLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  netPayVal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.green,
  },
  monthlyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  monthlyStat: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  iconActionRow: {
    flexDirection: 'row',
    gap: 6,
  },
  iconSquareBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
