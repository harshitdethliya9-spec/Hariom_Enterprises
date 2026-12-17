import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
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
import { PAYMENT_MODES, PaymentMode } from '@/types/site';
import { formatCurrency, formatNumber, parsePositiveNumber } from '@/utils/format';

type JcbViewMode = 'daily' | 'all';

export default function JcbScreen() {
  const {
    data,
    activeSite,
    selectedDate,
    addJcbMachine,
    addJcbRunning,
    deleteJcbRunning,
    addJcbDiesel,
    deleteJcbDiesel,
  } = useSite();

  const [viewMode, setViewMode] = useState<JcbViewMode>('daily');

  // Add Machine Modal
  const [machineModalOpen, setMachineModalOpen] = useState(false);
  const [mName, setMName] = useState('');
  const [mReg, setMReg] = useState('');
  const [mRate, setMRate] = useState('1100');

  // Running Time Modal
  const [runModalOpen, setRunModalOpen] = useState(false);
  const [selectedMachineId, setSelectedMachineId] = useState('');
  const [startHmr, setStartHmr] = useState('');
  const [endHmr, setEndHmr] = useState('');
  const [runHours, setRunHours] = useState('');
  const [runRate, setRunRate] = useState('1100');
  const [operatorName, setOperatorName] = useState('');
  const [workDesc, setWorkDesc] = useState('');

  // Diesel Modal
  const [dieselModalOpen, setDieselModalOpen] = useState(false);
  const [dMachineId, setDMachineId] = useState('');
  const [dLiters, setDLiters] = useState('');
  const [dRate, setDRate] = useState('94.5');
  const [dTotal, setDTotal] = useState('');
  const [dHmr, setDHmr] = useState('');
  const [dPayMode, setDPayMode] = useState<PaymentMode>('Cash');
  const [dVendor, setDVendor] = useState('');
  const [syncToLedger, setSyncToLedger] = useState(true);

  const siteMachines = useMemo(
    () => data.jcbMachines.filter((m) => m.siteId === activeSite.id),
    [data.jcbMachines, activeSite.id]
  );

  const siteRunning = useMemo(
    () => data.jcbRunning.filter((r) => r.siteId === activeSite.id),
    [data.jcbRunning, activeSite.id]
  );

  const siteDiesel = useMemo(
    () => data.jcbDiesel.filter((d) => d.siteId === activeSite.id),
    [data.jcbDiesel, activeSite.id]
  );

  const shownRunning = useMemo(
    () => (viewMode === 'daily' ? siteRunning.filter((r) => r.date === selectedDate) : siteRunning),
    [siteRunning, viewMode, selectedDate]
  );

  const shownDiesel = useMemo(
    () => (viewMode === 'daily' ? siteDiesel.filter((d) => d.date === selectedDate) : siteDiesel),
    [siteDiesel, viewMode, selectedDate]
  );

  const stats = useMemo(() => {
    const hours = shownRunning.reduce((s, r) => s + r.hours, 0);
    const hireCost = shownRunning.reduce((s, r) => s + r.hours * r.hourlyRate, 0);
    const liters = shownDiesel.reduce((s, d) => s + d.liters, 0);
    const dieselCost = shownDiesel.reduce((s, d) => s + d.totalAmount, 0);
    const avgLitersPerHr = hours > 0 && liters > 0 ? liters / hours : 0;
    return { hours, hireCost, liters, dieselCost, avgLitersPerHr };
  }, [shownRunning, shownDiesel]);

  const openRunModal = () => {
    const first = siteMachines[0];
    setSelectedMachineId(first?.id || '');
    setRunRate(String(first?.hourlyRate || 1100));
    setStartHmr('');
    setEndHmr('');
    setRunHours('');
    setOperatorName('');
    setWorkDesc('');
    setRunModalOpen(true);
  };

  const openDieselModal = () => {
    const first = siteMachines[0];
    setDMachineId(first?.id || '');
    setDLiters('');
    setDRate('94.5');
    setDTotal('');
    setDHmr('');
    setDPayMode('Cash');
    setDVendor('');
    setSyncToLedger(true);
    setDieselModalOpen(true);
  };

  const updateHmrAndHours = (nextStart: string, nextEnd: string) => {
    setStartHmr(nextStart);
    setEndHmr(nextEnd);
    const s = parsePositiveNumber(nextStart);
    const e = parsePositiveNumber(nextEnd);
    if (nextStart.trim() && nextEnd.trim() && e >= s) {
      setRunHours(formatNumber(e - s, 2));
    }
  };

  const updateDieselTotals = (nextLiters: string, nextRate: string) => {
    setDLiters(nextLiters);
    setDRate(nextRate);
    const l = parsePositiveNumber(nextLiters);
    const r = parsePositiveNumber(nextRate);
    if (l > 0 && r > 0) {
      setDTotal((l * r).toFixed(2));
    }
  };

  const handleAddMachine = () => {
    if (!mName.trim()) {
      Alert.alert('Machine Name Required', 'e.g., JCB 3DX #2 or Hitachi Excavator');
      return;
    }
    const id = addJcbMachine({
      name: mName.trim(),
      registrationNo: mReg.trim() || undefined,
      hourlyRate: parsePositiveNumber(mRate) || 1100,
    });
    setSelectedMachineId(id);
    setDMachineId(id);
    setMName('');
    setMReg('');
    setMRate('1100');
    setMachineModalOpen(false);
  };

  const handleSaveRun = () => {
    const machine = siteMachines.find((m) => m.id === selectedMachineId) || siteMachines[0];
    if (!machine) {
      Alert.alert('Add Machine First', 'Tap "+ Machine" to register your JCB.');
      return;
    }
    const hrs = parsePositiveNumber(runHours);
    if (hrs <= 0) {
      Alert.alert('Running Hours Required', 'Enter start/end HMR or running hours.');
      return;
    }
    addJcbRunning({
      date: selectedDate,
      machineId: machine.id,
      machineName: machine.name,
      startHmr: startHmr.trim() ? parsePositiveNumber(startHmr) : undefined,
      endHmr: endHmr.trim() ? parsePositiveNumber(endHmr) : undefined,
      hours: hrs,
      hourlyRate: parsePositiveNumber(runRate) || machine.hourlyRate,
      operatorName: operatorName.trim() || undefined,
      workDescription: workDesc.trim() || undefined,
    });
    setRunModalOpen(false);
  };

  const handleSaveDiesel = () => {
    const machine = siteMachines.find((m) => m.id === dMachineId) || siteMachines[0];
    if (!machine) {
      Alert.alert('Add Machine First', 'Tap "+ Machine" to register your JCB.');
      return;
    }
    const liters = parsePositiveNumber(dLiters);
    const rate = parsePositiveNumber(dRate);
    const total = parsePositiveNumber(dTotal) || liters * rate;
    if (liters <= 0) {
      Alert.alert('Liters Required', 'Enter diesel quantity in liters.');
      return;
    }
    addJcbDiesel(
      {
        date: selectedDate,
        machineId: machine.id,
        machineName: machine.name,
        liters,
        ratePerLiter: rate,
        totalAmount: total,
        hmrAtFill: dHmr.trim() ? parsePositiveNumber(dHmr) : undefined,
        paymentMode: dPayMode,
        vendorOrSlip: dVendor.trim() || undefined,
      },
      syncToLedger
    );
    setDieselModalOpen(false);
  };

  const machineNames = siteMachines.map((m) => m.name);

  return (
    <View style={styles.screen}>
      <SiteHeader subtitle="JCB Running Hours & Diesel Log" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentedControl
          value={viewMode}
          onChange={setViewMode}
          options={[
            { label: `Date (${selectedDate})`, value: 'daily' },
            { label: 'All Site JCB Logs', value: 'all' },
          ]}
        />

        <Card>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCell}>
              <Text style={[styles.kpiVal, { color: COLORS.amber }]}>
                {formatNumber(stats.hours)} hrs
              </Text>
              <Text style={styles.kpiLbl}>Running Time</Text>
            </View>
            <View style={styles.kpiCell}>
              <Text style={[styles.kpiVal, { color: COLORS.blue }]}>
                {formatNumber(stats.liters)} L
              </Text>
              <Text style={styles.kpiLbl}>Diesel Filled</Text>
            </View>
            <View style={styles.kpiCell}>
              <Text style={[styles.kpiVal, { color: COLORS.red }]}>
                {formatCurrency(stats.dieselCost)}
              </Text>
              <Text style={styles.kpiLbl}>Diesel Cost</Text>
            </View>
          </View>
          <View style={styles.subStrip}>
            <Text style={styles.subStripText}>
              Est. Machine Hire: <Text style={styles.bold}>{formatCurrency(stats.hireCost)}</Text>
            </Text>
            {stats.avgLitersPerHr > 0 ? (
              <Text style={styles.subStripText}>
                Avg: <Text style={styles.bold}>{formatNumber(stats.avgLitersPerHr, 2)} L/hr</Text>
              </Text>
            ) : null}
          </View>
        </Card>

        <View style={styles.actionRow}>
          <Pressable
            onPress={openRunModal}
            style={[styles.actionBtn, { backgroundColor: COLORS.amber }]}
          >
            <Ionicons name="time-outline" size={16} color={COLORS.white} />
            <Text style={styles.actionBtnText}>+ Running Time</Text>
          </Pressable>
          <Pressable
            onPress={openDieselModal}
            style={[styles.actionBtn, { backgroundColor: COLORS.navy }]}
          >
            <Ionicons name="water-outline" size={16} color={COLORS.white} />
            <Text style={styles.actionBtnText}>+ Diesel Fill</Text>
          </Pressable>
          <Pressable onPress={() => setMachineModalOpen(true)} style={styles.machineBtn}>
            <Ionicons name="add" size={16} color={COLORS.navy} />
            <Text style={styles.machineBtnText}>JCB</Text>
          </Pressable>
        </View>

        <SectionTitle title="JCB Running Time Logs" />
        {shownRunning.length === 0 ? (
          <EmptyState
            icon="speedometer-outline"
            title="No Running Time Logged"
            subtitle="Tap '+ Running Time' to record start/end HMR or running hours."
          />
        ) : (
          shownRunning.map((r) => (
            <Card key={r.id} style={styles.entryCard}>
              <View style={styles.entryRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeLine}>
                    <Text style={styles.badgeAmber}>{r.machineName}</Text>
                    <Text style={styles.dateTag}>{r.date}</Text>
                    {r.operatorName ? <Text style={styles.opTag}>Op: {r.operatorName}</Text> : null}
                  </View>
                  <Text style={styles.entryTitle}>
                    {formatNumber(r.hours)} hrs{' '}
                    <Text style={styles.entryCost}>
                      ({formatCurrency(r.hours * r.hourlyRate)})
                    </Text>
                  </Text>
                  {r.startHmr !== undefined && r.endHmr !== undefined ? (
                    <Text style={styles.entrySub}>
                      HMR: {formatNumber(r.startHmr, 1)} → {formatNumber(r.endHmr, 1)}
                    </Text>
                  ) : null}
                  {r.workDescription ? (
                    <Text style={styles.entryNote}>{r.workDescription}</Text>
                  ) : null}
                </View>
                <Pressable onPress={() => deleteJcbRunning(r.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                </Pressable>
              </View>
            </Card>
          ))
        )}

        <SectionTitle title="Diesel Filling Logs" />
        {shownDiesel.length === 0 ? (
          <EmptyState
            icon="water-outline"
            title="No Diesel Filling Logged"
            subtitle="Tap '+ Diesel Fill' to record fuel liters, rate, HMR, and pump details."
          />
        ) : (
          shownDiesel.map((d) => (
            <Card key={d.id} style={styles.entryCard}>
              <View style={styles.entryRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.badgeLine}>
                    <Text style={styles.badgeBlue}>{d.machineName}</Text>
                    <Text style={styles.dateTag}>{d.date}</Text>
                    <Text style={styles.opTag}>{d.paymentMode}</Text>
                  </View>
                  <Text style={styles.entryTitle}>
                    {formatNumber(d.liters)} Liters{' '}
                    <Text style={[styles.entryCost, { color: COLORS.red }]}>
                      ({formatCurrency(d.totalAmount)})
                    </Text>
                  </Text>
                  <Text style={styles.entrySub}>
                    Rate: {formatCurrency(d.ratePerLiter)}/L
                    {d.hmrAtFill !== undefined ? ` • HMR: ${formatNumber(d.hmrAtFill, 1)}` : ''}
                  </Text>
                  {d.vendorOrSlip ? <Text style={styles.entryNote}>{d.vendorOrSlip}</Text> : null}
                </View>
                <Pressable onPress={() => deleteJcbDiesel(d.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                </Pressable>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add Machine Modal */}
      <FormModal
        visible={machineModalOpen}
        title="Add JCB / Machine to Site"
        onClose={() => setMachineModalOpen(false)}
      >
        <LabeledInput
          label="Machine Name *"
          value={mName}
          onChangeText={setMName}
          placeholder="e.g., JCB 3DX #2 or Poclain"
        />
        <LabeledInput
          label="Vehicle / Registration No."
          value={mReg}
          onChangeText={setMReg}
          placeholder="e.g., RJ-14-EA-4821"
        />
        <LabeledInput
          label="Hourly Hire Rate (₹/hr)"
          value={mRate}
          onChangeText={setMRate}
          keyboardType="decimal-pad"
          placeholder="1100"
        />
        <PrimaryButton label="Save Machine" icon="checkmark-circle" onPress={handleAddMachine} />
      </FormModal>

      {/* Running Time Modal */}
      <FormModal
        visible={runModalOpen}
        title={`Log JCB Running Time (${selectedDate})`}
        onClose={() => setRunModalOpen(false)}
      >
        {machineNames.length > 0 ? (
          <ChipSelector
            label="Select Machine"
            options={machineNames}
            value={
              siteMachines.find((m) => m.id === selectedMachineId)?.name || machineNames[0]
            }
            onChange={(name) => {
              const m = siteMachines.find((x) => x.name === name);
              if (m) {
                setSelectedMachineId(m.id);
                setRunRate(String(m.hourlyRate));
              }
            }}
          />
        ) : null}

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Start HMR (Optional)"
              value={startHmr}
              onChangeText={(v) => updateHmrAndHours(v, endHmr)}
              keyboardType="decimal-pad"
              placeholder="e.g., 2410.5"
            />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="End HMR (Optional)"
              value={endHmr}
              onChangeText={(v) => updateHmrAndHours(startHmr, v)}
              keyboardType="decimal-pad"
              placeholder="e.g., 2417.0"
            />
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Running Hours *"
              value={runHours}
              onChangeText={setRunHours}
              keyboardType="decimal-pad"
              placeholder="e.g., 6.5"
            />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Rate (₹ / hr)"
              value={runRate}
              onChangeText={setRunRate}
              keyboardType="decimal-pad"
              placeholder="1100"
            />
          </View>
        </View>

        <LabeledInput
          label="Operator Name (Optional)"
          value={operatorName}
          onChangeText={setOperatorName}
          placeholder="e.g., Karan"
        />
        <LabeledInput
          label="Work Done / Stretch"
          value={workDesc}
          onChangeText={setWorkDesc}
          placeholder="e.g., Trenching Lane 3 & debris loading"
        />
        <PrimaryButton label="Save Running Log" icon="checkmark-circle" onPress={handleSaveRun} />
      </FormModal>

      {/* Diesel Filling Modal */}
      <FormModal
        visible={dieselModalOpen}
        title={`Log Diesel Filling (${selectedDate})`}
        onClose={() => setDieselModalOpen(false)}
      >
        {machineNames.length > 0 ? (
          <ChipSelector
            label="Select Machine"
            options={machineNames}
            value={siteMachines.find((m) => m.id === dMachineId)?.name || machineNames[0]}
            onChange={(name) => {
              const m = siteMachines.find((x) => x.name === name);
              if (m) setDMachineId(m.id);
            }}
          />
        ) : null}

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Diesel Liters (L) *"
              value={dLiters}
              onChangeText={(v) => updateDieselTotals(v, dRate)}
              keyboardType="decimal-pad"
              placeholder="e.g., 45"
            />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Rate (₹ / Liter)"
              value={dRate}
              onChangeText={(v) => updateDieselTotals(dLiters, v)}
              keyboardType="decimal-pad"
              placeholder="94.5"
            />
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="Total Amount (₹)"
              value={dTotal}
              onChangeText={setDTotal}
              keyboardType="decimal-pad"
              placeholder="Auto-calculated"
            />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput
              label="HMR at Fill (Optional)"
              value={dHmr}
              onChangeText={setDHmr}
              keyboardType="decimal-pad"
              placeholder="e.g., 2412.0"
            />
          </View>
        </View>

        <ChipSelector
          label="Payment Mode"
          options={PAYMENT_MODES}
          value={dPayMode}
          onChange={(v) => setDPayMode(v as PaymentMode)}
        />

        <LabeledInput
          label="Fuel Pump / Slip No. / Paid By"
          value={dVendor}
          onChangeText={setDVendor}
          placeholder="e.g., HP Pump #402"
        />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Also add Debit in Cashbook</Text>
            <Text style={styles.switchSub}>
              Automatically adds this diesel expense to Credits & Debits
            </Text>
          </View>
          <Switch value={syncToLedger} onValueChange={setSyncToLedger} />
        </View>

        <PrimaryButton
          label="Save Diesel Entry"
          icon="checkmark-circle"
          color={COLORS.navy}
          onPress={handleSaveDiesel}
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
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 16,
    fontWeight: '800',
  },
  kpiLbl: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  subStrip: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  subStripText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  bold: {
    fontWeight: '800',
    color: COLORS.text,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 10,
  },
  actionBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  machineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  machineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  entryCard: {
    padding: 12,
    marginBottom: 8,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  badgeAmber: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.amber,
    backgroundColor: COLORS.amberBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  badgeBlue: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.blue,
    backgroundColor: COLORS.blueBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  dateTag: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  opTag: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  entryTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  entryCost: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.amber,
  },
  entrySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  entryNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
