import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ReportBackupModal } from '@/components/ReportBackupModal';
import { SiteHeader } from '@/components/SiteHeader';
import { Card, PrimaryButton, SectionTitle } from '@/components/ui';
import { useSite } from '@/context/SiteContext';
import { COLORS } from '@/theme/colors';
import { formatCurrency, formatNumber } from '@/utils/format';

export default function OverviewScreen() {
  const { loading, data, activeSite, selectedDate } = useSite();
  const [reportOpen, setReportOpen] = useState(false);

  const summary = useMemo(() => {
    const sid = activeSite.id;
    const workers = data.workers.filter((w) => w.siteId === sid && w.active);
    const workerMap = new Map(data.workers.map((w) => [w.id, w]));

    const dayAtt = data.attendance.filter((a) => a.siteId === sid && a.date === selectedDate);
    const present = dayAtt.filter((a) => a.status === 'present').length;
    const half = dayAtt.filter((a) => a.status === 'half').length;
    const dayWages = dayAtt.reduce((sum, rec) => {
      const w = workerMap.get(rec.workerId);
      if (!w) return sum;
      const mult = rec.status === 'present' ? 1 : rec.status === 'half' ? 0.5 : 0;
      return sum + w.dailyWage * mult;
    }, 0);

    const allCivil = data.civilWorks.filter((c) => c.siteId === sid);
    const dayCivil = allCivil.filter((c) => c.date === selectedDate);
    const dayCcCut = dayCivil
      .filter((c) => c.category === 'cc_cutting')
      .reduce((s, c) => s + c.meters, 0);
    const dayCcBreak = dayCivil
      .filter((c) => c.category === 'cc_breaking')
      .reduce((s, c) => s + c.meters, 0);
    const totalCcCut = allCivil
      .filter((c) => c.category === 'cc_cutting')
      .reduce((s, c) => s + c.meters, 0);
    const totalCcBreak = allCivil
      .filter((c) => c.category === 'cc_breaking')
      .reduce((s, c) => s + c.meters, 0);

    const allPipes = data.pipeLayings.filter((p) => p.siteId === sid);
    const dayPipes = allPipes.filter((p) => p.date === selectedDate);
    const dayPipeMeters = dayPipes.reduce((s, p) => s + p.meters, 0);
    const totalPipeMeters = allPipes.reduce((s, p) => s + p.meters, 0);

    const allConns = data.connections.filter((c) => c.siteId === sid);
    const dayConns = allConns.filter((c) => c.date === selectedDate);
    const dayConnCount = dayConns.reduce((s, c) => s + c.count, 0);
    const totalConnCount = allConns.reduce((s, c) => s + c.count, 0);

    const allJcbRun = data.jcbRunning.filter((j) => j.siteId === sid);
    const dayJcbRun = allJcbRun.filter((j) => j.date === selectedDate);
    const dayJcbHours = dayJcbRun.reduce((s, j) => s + j.hours, 0);
    const totalJcbHours = allJcbRun.reduce((s, j) => s + j.hours, 0);

    const allDiesel = data.jcbDiesel.filter((d) => d.siteId === sid);
    const dayDiesel = allDiesel.filter((d) => d.date === selectedDate);
    const dayDieselLiters = dayDiesel.reduce((s, d) => s + d.liters, 0);
    const dayDieselAmt = dayDiesel.reduce((s, d) => s + d.totalAmount, 0);
    const totalDieselLiters = allDiesel.reduce((s, d) => s + d.liters, 0);

    const allLedger = data.ledger.filter((l) => l.siteId === sid);
    const dayLedger = allLedger.filter((l) => l.date === selectedDate);
    const dayCredit = dayLedger
      .filter((l) => l.type === 'credit')
      .reduce((s, l) => s + l.amount, 0);
    const dayDebit = dayLedger
      .filter((l) => l.type === 'debit')
      .reduce((s, l) => s + l.amount, 0);
    const totalCredit = allLedger
      .filter((l) => l.type === 'credit')
      .reduce((s, l) => s + l.amount, 0);
    const totalDebit = allLedger
      .filter((l) => l.type === 'debit')
      .reduce((s, l) => s + l.amount, 0);

    return {
      totalActiveWorkers: workers.length,
      present,
      half,
      dayWages,
      dayCcCut,
      dayCcBreak,
      totalCcCut,
      totalCcBreak,
      dayPipes,
      dayPipeMeters,
      totalPipeMeters,
      dayConnCount,
      totalConnCount,
      dayJcbHours,
      totalJcbHours,
      dayDieselLiters,
      dayDieselAmt,
      totalDieselLiters,
      dayCredit,
      dayDebit,
      netBalance: totalCredit - totalDebit,
      totalCredit,
      totalDebit,
    };
  }, [activeSite.id, data, selectedDate]);

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={COLORS.amber} />
        <Text style={styles.loadingText}>Loading Site Records...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <SiteHeader subtitle={`${activeSite.clientName} • ${activeSite.location}`} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionTitle title={`Daily Snapshot (${selectedDate})`} />

        {/* 2x2 Quick Navigation Module Cards */}
        <View style={styles.grid}>
          <Pressable
            onPress={() => router.push('/(tabs)/attendance')}
            style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.88 : 1 }]}
          >
            <View style={styles.tileHead}>
              <View style={[styles.tileIcon, { backgroundColor: COLORS.greenBg }]}>
                <Ionicons name="people" size={18} color={COLORS.green} />
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </View>
            <Text style={styles.tileLabel}>Attendance</Text>
            <Text style={styles.tilePrimary}>
              {summary.present}P / {summary.half}H{' '}
              <Text style={styles.tileSubVal}>of {summary.totalActiveWorkers}</Text>
            </Text>
            <Text style={styles.tileFooter}>Wage: {formatCurrency(summary.dayWages)}</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/work')}
            style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.88 : 1 }]}
          >
            <View style={styles.tileHead}>
              <View style={[styles.tileIcon, { backgroundColor: COLORS.blueBg }]}>
                <Ionicons name="hammer" size={18} color={COLORS.blue} />
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </View>
            <Text style={styles.tileLabel}>Work & Pipes</Text>
            <Text style={styles.tilePrimary}>{formatNumber(summary.dayPipeMeters)} m Pipe</Text>
            <Text style={styles.tileFooter}>
              CC: {formatNumber(summary.dayCcCut)}m / {formatNumber(summary.dayCcBreak)}m •{' '}
              {summary.dayConnCount} Conn
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/jcb')}
            style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.88 : 1 }]}
          >
            <View style={styles.tileHead}>
              <View style={[styles.tileIcon, { backgroundColor: COLORS.amberBg }]}>
                <Ionicons name="speedometer" size={18} color={COLORS.amber} />
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </View>
            <Text style={styles.tileLabel}>JCB & Diesel</Text>
            <Text style={styles.tilePrimary}>{formatNumber(summary.dayJcbHours)} hrs</Text>
            <Text style={styles.tileFooter}>
              Diesel: {formatNumber(summary.dayDieselLiters)} L ({formatCurrency(summary.dayDieselAmt)})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/ledger')}
            style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.88 : 1 }]}
          >
            <View style={styles.tileHead}>
              <View style={[styles.tileIcon, { backgroundColor: COLORS.purpleBg }]}>
                <Ionicons name="wallet" size={18} color={COLORS.purple} />
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </View>
            <Text style={styles.tileLabel}>Cashbook</Text>
            <Text
              style={[
                styles.tilePrimary,
                { color: summary.netBalance >= 0 ? COLORS.green : COLORS.red },
              ]}
            >
              {formatCurrency(summary.netBalance)}
            </Text>
            <Text style={styles.tileFooter}>
              +{formatCurrency(summary.dayCredit)} / -{formatCurrency(summary.dayDebit)}
            </Text>
          </Pressable>
        </View>

        {/* Pipe Diameter Details Today */}
        {summary.dayPipes.length > 0 ? (
          <Card>
            <SectionTitle title="Pipes Laid on Selected Date" />
            {summary.dayPipes.map((p) => (
              <View key={p.id} style={styles.lineItem}>
                <Text style={styles.lineLeft}>
                  {p.diameterLabel} ({p.material})
                  {p.chainage ? ` • ${p.chainage}` : ''}
                </Text>
                <Text style={styles.lineRight}>{formatNumber(p.meters)} m</Text>
              </View>
            ))}
          </Card>
        ) : null}

        {/* Cumulative Site Progress */}
        <SectionTitle title="Overall Site Totals (All Dates)" />
        <Card>
          <View style={styles.lineItem}>
            <Text style={styles.lineLeft}>Total CC Cutting</Text>
            <Text style={styles.lineRight}>{formatNumber(summary.totalCcCut)} m</Text>
          </View>
          <View style={[styles.lineItem, styles.lineBorder]}>
            <Text style={styles.lineLeft}>Total CC Breaking</Text>
            <Text style={styles.lineRight}>{formatNumber(summary.totalCcBreak)} m</Text>
          </View>
          <View style={[styles.lineItem, styles.lineBorder]}>
            <Text style={styles.lineLeft}>Total Pipe Laying</Text>
            <Text style={[styles.lineRight, { color: COLORS.blue }]}>
              {formatNumber(summary.totalPipeMeters)} m
            </Text>
          </View>
          <View style={[styles.lineItem, styles.lineBorder]}>
            <Text style={styles.lineLeft}>Total Connections</Text>
            <Text style={[styles.lineRight, { color: COLORS.green }]}>
              {summary.totalConnCount} nos
            </Text>
          </View>
          <View style={[styles.lineItem, styles.lineBorder]}>
            <Text style={styles.lineLeft}>Total JCB Running / Diesel</Text>
            <Text style={styles.lineRight}>
              {formatNumber(summary.totalJcbHours)} hrs • {formatNumber(summary.totalDieselLiters)} L
            </Text>
          </View>
          <View style={[styles.lineItem, styles.lineBorder]}>
            <Text style={styles.lineLeft}>Credits / Debits</Text>
            <Text style={styles.lineRight}>
              <Text style={{ color: COLORS.green }}>+{formatCurrency(summary.totalCredit)}</Text>
              {' / '}
              <Text style={{ color: COLORS.red }}>-{formatCurrency(summary.totalDebit)}</Text>
            </Text>
          </View>
        </Card>

        <View style={styles.reportCtaWrap}>
          <PrimaryButton
            label="WhatsApp Daily Report, Excel CSV & Backup"
            icon="logo-whatsapp"
            color="#16A34A"
            onPress={() => setReportOpen(true)}
          />
        </View>
      </ScrollView>

      <ReportBackupModal visible={reportOpen} onClose={() => setReportOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  tile: {
    width: '48.4%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  tilePrimary: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 3,
  },
  tileSubVal: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tileFooter: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 5,
    fontWeight: '600',
  },
  lineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 8,
  },
  lineBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  lineLeft: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
  },
  lineRight: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  reportCtaWrap: {
    marginTop: 4,
  },
});
