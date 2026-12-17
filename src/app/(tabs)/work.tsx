import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  CONNECTION_TYPES,
  PIPE_DIAMETERS_MM,
  PIPE_MATERIALS,
  PipeMaterial,
} from '@/types/site';
import { formatNumber, parsePositiveNumber } from '@/utils/format';

type WorkViewMode = 'daily' | 'totals';

export default function WorkScreen() {
  const {
    data,
    activeSite,
    selectedDate,
    addCivilWork,
    deleteCivilWork,
    addPipeLaying,
    deletePipeLaying,
    addConnection,
    deleteConnection,
  } = useSite();

  const [viewMode, setViewMode] = useState<WorkViewMode>('daily');

  // CC Cutting / Breaking Modal
  const [civilModalType, setCivilModalType] = useState<'cc_cutting' | 'cc_breaking' | null>(null);
  const [cwMeters, setCwMeters] = useState('');
  const [cwChainage, setCwChainage] = useState('');
  const [cwNote, setCwNote] = useState('');

  // Pipe Laying Modal
  const [pipeModalOpen, setPipeModalOpen] = useState(false);
  const [selectedDia, setSelectedDia] = useState<string>('160 mm');
  const [customDia, setCustomDia] = useState('');
  const [pipeMaterial, setPipeMaterial] = useState<PipeMaterial>('HDPE');
  const [pipeMeters, setPipeMeters] = useState('');
  const [pipeChainage, setPipeChainage] = useState('');
  const [pipeNote, setPipeNote] = useState('');

  // Connection Modal
  const [connModalOpen, setConnModalOpen] = useState(false);
  const [connType, setConnType] = useState<string>(CONNECTION_TYPES[0]);
  const [customConnType, setCustomConnType] = useState('');
  const [connDia, setConnDia] = useState('');
  const [connCount, setConnCount] = useState('1');
  const [connNote, setConnNote] = useState('');

  const siteCivil = useMemo(
    () => data.civilWorks.filter((c) => c.siteId === activeSite.id),
    [data.civilWorks, activeSite.id]
  );
  const sitePipes = useMemo(
    () => data.pipeLayings.filter((p) => p.siteId === activeSite.id),
    [data.pipeLayings, activeSite.id]
  );
  const siteConns = useMemo(
    () => data.connections.filter((c) => c.siteId === activeSite.id),
    [data.connections, activeSite.id]
  );

  const dayCivil = useMemo(
    () => siteCivil.filter((c) => c.date === selectedDate),
    [siteCivil, selectedDate]
  );
  const dayPipes = useMemo(
    () => sitePipes.filter((p) => p.date === selectedDate),
    [sitePipes, selectedDate]
  );
  const dayConns = useMemo(
    () => siteConns.filter((c) => c.date === selectedDate),
    [siteConns, selectedDate]
  );

  const dayTotals = useMemo(() => {
    const ccCut = dayCivil
      .filter((c) => c.category === 'cc_cutting')
      .reduce((s, c) => s + c.meters, 0);
    const ccBreak = dayCivil
      .filter((c) => c.category === 'cc_breaking')
      .reduce((s, c) => s + c.meters, 0);
    const pipeM = dayPipes.reduce((s, p) => s + p.meters, 0);
    const connCnt = dayConns.reduce((s, c) => s + c.count, 0);
    return { ccCut, ccBreak, pipeM, connCnt };
  }, [dayCivil, dayPipes, dayConns]);

  const cumulativeTotals = useMemo(() => {
    const ccCut = siteCivil
      .filter((c) => c.category === 'cc_cutting')
      .reduce((s, c) => s + c.meters, 0);
    const ccBreak = siteCivil
      .filter((c) => c.category === 'cc_breaking')
      .reduce((s, c) => s + c.meters, 0);

    const pipeMap = new Map<string, { label: string; material: string; meters: number }>();
    let totalPipeM = 0;
    for (const p of sitePipes) {
      totalPipeM += p.meters;
      const key = `${p.diameterLabel}|${p.material}`;
      const existing = pipeMap.get(key);
      if (existing) {
        existing.meters += p.meters;
      } else {
        pipeMap.set(key, { label: p.diameterLabel, material: p.material, meters: p.meters });
      }
    }

    const connMap = new Map<string, number>();
    let totalConns = 0;
    for (const c of siteConns) {
      totalConns += c.count;
      connMap.set(c.connectionType, (connMap.get(c.connectionType) || 0) + c.count);
    }

    return {
      ccCut,
      ccBreak,
      totalPipeM,
      pipeBreakdown: Array.from(pipeMap.values()),
      totalConns,
      connBreakdown: Array.from(connMap.entries()),
    };
  }, [siteCivil, sitePipes, siteConns]);

  const handleSaveCivil = () => {
    if (!civilModalType) return;
    const meters = parsePositiveNumber(cwMeters);
    if (meters <= 0) {
      Alert.alert('Enter Meters', 'Please enter meters greater than 0.');
      return;
    }
    addCivilWork({
      date: selectedDate,
      category: civilModalType,
      meters,
      chainage: cwChainage.trim() || undefined,
      note: cwNote.trim() || undefined,
    });
    setCwMeters('');
    setCwChainage('');
    setCwNote('');
    setCivilModalType(null);
  };

  const handleSavePipe = () => {
    const meters = parsePositiveNumber(pipeMeters);
    if (meters <= 0) {
      Alert.alert('Enter Meters', 'Please enter pipe length in meters.');
      return;
    }
    const isCustom = selectedDia === 'Custom';
    const label = isCustom ? customDia.trim() : selectedDia;
    if (!label) {
      Alert.alert('Diameter Required', 'Enter custom pipe diameter (e.g., 225 mm or 4 inch).');
      return;
    }
    const numericDia = parsePositiveNumber(label);
    addPipeLaying({
      date: selectedDate,
      diameterMm: numericDia,
      diameterLabel: label,
      material: pipeMaterial,
      meters,
      chainage: pipeChainage.trim() || undefined,
      note: pipeNote.trim() || undefined,
    });
    setPipeMeters('');
    setPipeChainage('');
    setPipeNote('');
    setPipeModalOpen(false);
  };

  const handleSaveConn = () => {
    const count = Math.round(parsePositiveNumber(connCount));
    if (count <= 0) {
      Alert.alert('Enter Count', 'Please enter number of connections (1 or more).');
      return;
    }
    const finalType = connType === 'Other' ? customConnType.trim() || 'Other Connection' : connType;
    addConnection({
      date: selectedDate,
      connectionType: finalType,
      diameterLabel: connDia.trim() || undefined,
      count,
      note: connNote.trim() || undefined,
    });
    setConnCount('1');
    setConnDia('');
    setConnNote('');
    setCustomConnType('');
    setConnModalOpen(false);
  };

  const diameterOptions = [...PIPE_DIAMETERS_MM.map((d) => `${d} mm`), 'Custom'];

  return (
    <View style={styles.screen}>
      <SiteHeader subtitle="CC Work, Pipe Laying & Connections" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SegmentedControl
          value={viewMode}
          onChange={setViewMode}
          options={[
            { label: `Date Log (${selectedDate})`, value: 'daily' },
            { label: 'Cumulative Site Totals', value: 'totals' },
          ]}
        />

        {/* 4 Quick Entry Buttons */}
        <View style={styles.quickGrid}>
          <Pressable
            onPress={() => setCivilModalType('cc_cutting')}
            style={[styles.quickTile, { borderColor: '#FDBA74', backgroundColor: '#FFF7ED' }]}
          >
            <Ionicons name="cut-outline" size={18} color={COLORS.orange} />
            <Text style={[styles.quickTileText, { color: COLORS.orange }]}>+ CC Cutting</Text>
          </Pressable>
          <Pressable
            onPress={() => setCivilModalType('cc_breaking')}
            style={[styles.quickTile, { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' }]}
          >
            <Ionicons name="hammer-outline" size={18} color={COLORS.red} />
            <Text style={[styles.quickTileText, { color: COLORS.red }]}>+ CC Breaking</Text>
          </Pressable>
          <Pressable
            onPress={() => setPipeModalOpen(true)}
            style={[styles.quickTile, { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' }]}
          >
            <Ionicons name="git-commit-outline" size={18} color={COLORS.blue} />
            <Text style={[styles.quickTileText, { color: COLORS.blue }]}>+ Pipe Laying</Text>
          </Pressable>
          <Pressable
            onPress={() => setConnModalOpen(true)}
            style={[styles.quickTile, { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' }]}
          >
            <Ionicons name="git-network-outline" size={18} color={COLORS.green} />
            <Text style={[styles.quickTileText, { color: COLORS.green }]}>+ Connection</Text>
          </Pressable>
        </View>

        {viewMode === 'daily' ? (
          <>
            <Card>
              <View style={styles.kpiRow}>
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiVal, { color: COLORS.orange }]}>
                    {formatNumber(dayTotals.ccCut)} m
                  </Text>
                  <Text style={styles.kpiLbl}>CC Cutting</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiVal, { color: COLORS.red }]}>
                    {formatNumber(dayTotals.ccBreak)} m
                  </Text>
                  <Text style={styles.kpiLbl}>CC Breaking</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiVal, { color: COLORS.blue }]}>
                    {formatNumber(dayTotals.pipeM)} m
                  </Text>
                  <Text style={styles.kpiLbl}>Pipe Laid</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                    {dayTotals.connCnt}
                  </Text>
                  <Text style={styles.kpiLbl}>Connections</Text>
                </View>
              </View>
            </Card>

            <SectionTitle title="CC Cutting & Breaking Entries" />
            {dayCivil.length === 0 ? (
              <EmptyState
                icon="construct-outline"
                title="No CC Work Logged for This Date"
                subtitle="Tap '+ CC Cutting' or '+ CC Breaking' above to log meters completed."
              />
            ) : (
              dayCivil.map((cw) => (
                <Card key={cw.id} style={styles.entryCard}>
                  <View style={styles.entryRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.badgeLine}>
                        <Text
                          style={[
                            styles.badge,
                            cw.category === 'cc_cutting' ? styles.badgeOrange : styles.badgeRed,
                          ]}
                        >
                          {cw.category === 'cc_cutting' ? 'CC CUTTING' : 'CC BREAKING'}
                        </Text>
                        {cw.chainage ? <Text style={styles.chainageText}>{cw.chainage}</Text> : null}
                      </View>
                      <Text style={styles.entryValue}>{formatNumber(cw.meters)} meters</Text>
                      {cw.note ? <Text style={styles.entryNote}>{cw.note}</Text> : null}
                    </View>
                    <Pressable onPress={() => deleteCivilWork(cw.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}

            <SectionTitle title="Pipe Laying (By Diameter)" />
            {dayPipes.length === 0 ? (
              <EmptyState
                icon="git-commit-outline"
                title="No Pipe Laying Logged"
                subtitle="Tap '+ Pipe Laying' to log meters by pipe diameter (e.g. 110mm, 160mm, 200mm)."
              />
            ) : (
              dayPipes.map((p) => (
                <Card key={p.id} style={styles.entryCard}>
                  <View style={styles.entryRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.badgeLine}>
                        <Text style={[styles.badge, styles.badgeBlue]}>
                          {p.diameterLabel} • {p.material}
                        </Text>
                        {p.chainage ? <Text style={styles.chainageText}>{p.chainage}</Text> : null}
                      </View>
                      <Text style={styles.entryValue}>{formatNumber(p.meters)} meters</Text>
                      {p.note ? <Text style={styles.entryNote}>{p.note}</Text> : null}
                    </View>
                    <Pressable onPress={() => deletePipeLaying(p.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}

            <SectionTitle title="Connections & Fittings" />
            {dayConns.length === 0 ? (
              <EmptyState
                icon="git-network-outline"
                title="No Connections Logged"
                subtitle="Tap '+ Connection' to record house connections, valves, tees, or chambers."
              />
            ) : (
              dayConns.map((c) => (
                <Card key={c.id} style={styles.entryCard}>
                  <View style={styles.entryRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.badgeLine}>
                        <Text style={[styles.badge, styles.badgeGreen]}>{c.connectionType}</Text>
                        {c.diameterLabel ? (
                          <Text style={styles.chainageText}>{c.diameterLabel}</Text>
                        ) : null}
                      </View>
                      <Text style={styles.entryValue}>{c.count} nos.</Text>
                      {c.note ? <Text style={styles.entryNote}>{c.note}</Text> : null}
                    </View>
                    <Pressable onPress={() => deleteConnection(c.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          <>
            <SectionTitle title="Cumulative Civil Work (All Dates)" />
            <Card>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total CC Cutting</Text>
                <Text style={[styles.totalVal, { color: COLORS.orange }]}>
                  {formatNumber(cumulativeTotals.ccCut)} m
                </Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total CC Breaking</Text>
                <Text style={[styles.totalVal, { color: COLORS.red }]}>
                  {formatNumber(cumulativeTotals.ccBreak)} m
                </Text>
              </View>
            </Card>

            <SectionTitle
              title={`Total Pipe Laid (${formatNumber(cumulativeTotals.totalPipeM)} m)`}
            />
            {cumulativeTotals.pipeBreakdown.length === 0 ? (
              <EmptyState
                icon="git-commit-outline"
                title="No Pipes Laid Yet"
                subtitle="Cumulative diameter-wise totals appear here once entries are added."
              />
            ) : (
              <Card>
                {cumulativeTotals.pipeBreakdown.map((item, idx) => (
                  <View
                    key={`${item.label}-${item.material}-${idx}`}
                    style={[styles.totalRow, idx > 0 && styles.totalDivider]}
                  >
                    <Text style={styles.totalLabel}>
                      {item.label} ({item.material})
                    </Text>
                    <Text style={[styles.totalVal, { color: COLORS.blue }]}>
                      {formatNumber(item.meters)} m
                    </Text>
                  </View>
                ))}
              </Card>
            )}

            <SectionTitle title={`Total Connections (${cumulativeTotals.totalConns} nos)`} />
            {cumulativeTotals.connBreakdown.length === 0 ? (
              <EmptyState
                icon="git-network-outline"
                title="No Connections Yet"
                subtitle="Cumulative connection totals appear here."
              />
            ) : (
              <Card>
                {cumulativeTotals.connBreakdown.map(([type, count], idx) => (
                  <View key={type} style={[styles.totalRow, idx > 0 && styles.totalDivider]}>
                    <Text style={styles.totalLabel}>{type}</Text>
                    <Text style={[styles.totalVal, { color: COLORS.green }]}>{count} nos</Text>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {/* CC Cutting / Breaking Modal */}
      <FormModal
        visible={civilModalType !== null}
        title={civilModalType === 'cc_cutting' ? 'Log CC Cutting Work' : 'Log CC Breaking Work'}
        onClose={() => setCivilModalType(null)}
      >
        <LabeledInput
          label={`Meters Completed (${selectedDate}) *`}
          value={cwMeters}
          onChangeText={setCwMeters}
          keyboardType="decimal-pad"
          placeholder="e.g., 45.5"
        />
        <LabeledInput
          label="Chainage / Street / Ward"
          value={cwChainage}
          onChangeText={setCwChainage}
          placeholder="e.g., CH 120m - 165m or Lane 2"
        />
        <LabeledInput
          label="Remarks (Optional)"
          value={cwNote}
          onChangeText={setCwNote}
          placeholder="Width, depth, or road condition"
        />
        <PrimaryButton
          label="Save Work Entry"
          icon="checkmark-circle"
          color={civilModalType === 'cc_cutting' ? COLORS.orange : COLORS.red}
          onPress={handleSaveCivil}
        />
      </FormModal>

      {/* Pipe Laying Modal */}
      <FormModal
        visible={pipeModalOpen}
        title="Log Pipe Laying"
        onClose={() => setPipeModalOpen(false)}
      >
        <ChipSelector
          label="Pipe Diameter *"
          options={diameterOptions}
          value={selectedDia}
          onChange={setSelectedDia}
        />
        {selectedDia === 'Custom' ? (
          <LabeledInput
            label="Custom Diameter *"
            value={customDia}
            onChangeText={setCustomDia}
            placeholder="e.g., 225 mm or 4 inch"
          />
        ) : null}
        <ChipSelector
          label="Pipe Material"
          options={PIPE_MATERIALS}
          value={pipeMaterial}
          onChange={(v) => setPipeMaterial(v as PipeMaterial)}
        />
        <LabeledInput
          label={`Length Laid in Meters (${selectedDate}) *`}
          value={pipeMeters}
          onChangeText={setPipeMeters}
          keyboardType="decimal-pad"
          placeholder="e.g., 60"
        />
        <LabeledInput
          label="Location / Chainage"
          value={pipeChainage}
          onChangeText={setPipeChainage}
          placeholder="e.g., Lane 4 / Main Road"
        />
        <LabeledInput
          label="Remarks (Optional)"
          value={pipeNote}
          onChangeText={setPipeNote}
          placeholder="Jointing, bedding, hydro-test notes"
        />
        <PrimaryButton
          label="Save Pipe Entry"
          icon="checkmark-circle"
          color={COLORS.blue}
          onPress={handleSavePipe}
        />
      </FormModal>

      {/* Connections Modal */}
      <FormModal
        visible={connModalOpen}
        title="Log Connections / Fittings"
        onClose={() => setConnModalOpen(false)}
      >
        <ChipSelector
          label="Connection Type *"
          options={CONNECTION_TYPES}
          value={connType}
          onChange={setConnType}
        />
        {connType === 'Other' ? (
          <LabeledInput
            label="Custom Connection Type *"
            value={customConnType}
            onChangeText={setCustomConnType}
            placeholder="e.g., Flow Meter Chamber"
          />
        ) : null}
        <LabeledInput
          label={`Count (No. of Connections on ${selectedDate}) *`}
          value={connCount}
          onChangeText={setConnCount}
          keyboardType="number-pad"
          placeholder="1"
        />
        <LabeledInput
          label="Pipe / Fitting Size (Optional)"
          value={connDia}
          onChangeText={setConnDia}
          placeholder="e.g., 20 mm / 110 mm"
        />
        <LabeledInput
          label="Location / House Numbers / Note"
          value={connNote}
          onChangeText={setConnNote}
          placeholder="e.g., House #12 to #19"
        />
        <PrimaryButton
          label="Save Connection Entry"
          icon="checkmark-circle"
          color={COLORS.green}
          onPress={handleSaveConn}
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
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  quickTile: {
    width: '48.7%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickTileText: {
    fontSize: 13,
    fontWeight: '800',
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
    gap: 8,
    marginBottom: 4,
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  badgeOrange: {
    backgroundColor: '#FFEDD5',
    color: COLORS.orange,
  },
  badgeRed: {
    backgroundColor: COLORS.redBg,
    color: COLORS.red,
  },
  badgeBlue: {
    backgroundColor: COLORS.blueBg,
    color: COLORS.blue,
  },
  badgeGreen: {
    backgroundColor: COLORS.greenBg,
    color: COLORS.green,
  },
  chainageText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  entryValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  entryNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  totalDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    flex: 1,
  },
  totalVal: {
    fontSize: 15,
    fontWeight: '800',
  },
});
