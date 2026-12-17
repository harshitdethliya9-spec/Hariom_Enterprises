import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
  CREDIT_CATEGORIES,
  DEBIT_CATEGORIES,
  LedgerType,
  PAYMENT_MODES,
  PaymentMode,
} from '@/types/site';
import { formatCurrency, parsePositiveNumber } from '@/utils/format';

type TypeFilter = 'all' | 'credit' | 'debit';
type ScopeFilter = 'all_dates' | 'selected_date';

export default function LedgerScreen() {
  const { data, activeSite, selectedDate, addLedgerEntry, deleteLedgerEntry } = useSite();

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all_dates');
  const [search, setSearch] = useState('');

  // Add Credit / Debit Modal
  const [modalType, setModalType] = useState<LedgerType | null>(null);
  const [category, setCategory] = useState('');
  const [partyName, setPartyName] = useState('');
  const [amount, setAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('Cash');
  const [note, setNote] = useState('');

  const siteLedger = useMemo(
    () =>
      data.ledger
        .filter((l) => l.siteId === activeSite.id)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [data.ledger, activeSite.id]
  );

  const totals = useMemo(() => {
    let totalCredit = 0;
    let totalDebit = 0;
    let dayCredit = 0;
    let dayDebit = 0;

    for (const item of siteLedger) {
      if (item.type === 'credit') {
        totalCredit += item.amount;
        if (item.date === selectedDate) dayCredit += item.amount;
      } else {
        totalDebit += item.amount;
        if (item.date === selectedDate) dayDebit += item.amount;
      }
    }
    return {
      totalCredit,
      totalDebit,
      balance: totalCredit - totalDebit,
      dayCredit,
      dayDebit,
    };
  }, [siteLedger, selectedDate]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return siteLedger.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (scopeFilter === 'selected_date' && item.date !== selectedDate) return false;
      if (q) {
        const hay = `${item.partyName} ${item.category} ${item.note || ''} ${item.paymentMode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [siteLedger, typeFilter, scopeFilter, selectedDate, search]);

  const openModal = (type: LedgerType) => {
    setModalType(type);
    setCategory(type === 'credit' ? CREDIT_CATEGORIES[0] : DEBIT_CATEGORIES[0]);
    setPartyName('');
    setAmount('');
    setPayMode('Cash');
    setNote('');
  };

  const handleSave = () => {
    if (!modalType) return;
    const amt = parsePositiveNumber(amount);
    if (amt <= 0) {
      Alert.alert('Enter Amount', 'Please enter an amount greater than 0.');
      return;
    }
    if (!partyName.trim()) {
      Alert.alert('Party / Person Required', 'Enter who paid or received the amount.');
      return;
    }
    addLedgerEntry({
      date: selectedDate,
      type: modalType,
      category: category || (modalType === 'credit' ? 'Other Credit' : 'Other Expense'),
      partyName: partyName.trim(),
      amount: amt,
      paymentMode: payMode,
      note: note.trim() || undefined,
    });
    setModalType(null);
  };

  return (
    <View style={styles.screen}>
      <SiteHeader subtitle="Site Credits, Debits & Cashbook" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Overall Balance Card */}
        <Card style={styles.balanceCard}>
          <View style={styles.balanceTop}>
            <View>
              <Text style={styles.balanceLbl}>Site Net Balance (All Dates)</Text>
              <Text
                style={[
                  styles.balanceVal,
                  { color: totals.balance >= 0 ? COLORS.green : COLORS.red },
                ]}
              >
                {formatCurrency(totals.balance)}
              </Text>
            </View>
            <View style={styles.dayBadgeBox}>
              <Text style={styles.dayBadgeTitle}>On {selectedDate}</Text>
              <Text style={styles.dayCreditText}>+ {formatCurrency(totals.dayCredit)}</Text>
              <Text style={styles.dayDebitText}>- {formatCurrency(totals.dayDebit)}</Text>
            </View>
          </View>

          <View style={styles.creditDebitRow}>
            <View style={[styles.cdBox, { backgroundColor: COLORS.greenBg }]}>
              <Text style={[styles.cdLabel, { color: COLORS.green }]}>TOTAL CREDITS (+)</Text>
              <Text style={[styles.cdVal, { color: COLORS.green }]}>
                {formatCurrency(totals.totalCredit)}
              </Text>
            </View>
            <View style={[styles.cdBox, { backgroundColor: COLORS.redBg }]}>
              <Text style={[styles.cdLabel, { color: COLORS.red }]}>TOTAL DEBITS (-)</Text>
              <Text style={[styles.cdVal, { color: COLORS.red }]}>
                {formatCurrency(totals.totalDebit)}
              </Text>
            </View>
          </View>
        </Card>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => openModal('credit')}
            style={[styles.actionBtn, { backgroundColor: COLORS.green }]}
          >
            <Ionicons name="arrow-down-circle-outline" size={18} color={COLORS.white} />
            <Text style={styles.actionBtnText}>+ Credit (In)</Text>
          </Pressable>
          <Pressable
            onPress={() => openModal('debit')}
            style={[styles.actionBtn, { backgroundColor: COLORS.red }]}
          >
            <Ionicons name="arrow-up-circle-outline" size={18} color={COLORS.white} />
            <Text style={styles.actionBtnText}>+ Debit (Out)</Text>
          </Pressable>
        </View>

        <SegmentedControl
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { label: 'All', value: 'all' },
            { label: 'Credits (+)', value: 'credit' },
            { label: 'Debits (-)', value: 'debit' },
          ]}
        />

        <View style={styles.filterRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search party, category, bill..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
          </View>
          <Pressable
            onPress={() =>
              setScopeFilter((s) => (s === 'all_dates' ? 'selected_date' : 'all_dates'))
            }
            style={[
              styles.scopePill,
              scopeFilter === 'selected_date' && styles.scopePillActive,
            ]}
          >
            <Text
              style={[
                styles.scopePillText,
                scopeFilter === 'selected_date' && styles.scopePillTextActive,
              ]}
            >
              {scopeFilter === 'selected_date' ? 'Selected Date' : 'All Dates'}
            </Text>
          </Pressable>
        </View>

        <SectionTitle title={`Transactions (${filteredEntries.length})`} />

        {filteredEntries.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No Ledger Transactions Found"
            subtitle="Tap '+ Credit (In)' or '+ Debit (Out)' to record payments, bills, or site expenses."
          />
        ) : (
          filteredEntries.map((item) => {
            const isCredit = item.type === 'credit';
            return (
              <Card key={item.id} style={styles.txCard}>
                <View style={styles.txRow}>
                  <View
                    style={[
                      styles.txIcon,
                      { backgroundColor: isCredit ? COLORS.greenBg : COLORS.redBg },
                    ]}
                  >
                    <Ionicons
                      name={isCredit ? 'arrow-down' : 'arrow-up'}
                      size={16}
                      color={isCredit ? COLORS.green : COLORS.red}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.txParty}>{item.partyName}</Text>
                    <Text style={styles.txMeta}>
                      {item.category} • {item.paymentMode} • {item.date}
                    </Text>
                    {item.note ? <Text style={styles.txNote}>{item.note}</Text> : null}
                  </View>

                  <View style={styles.txRight}>
                    <Text
                      style={[
                        styles.txAmount,
                        { color: isCredit ? COLORS.green : COLORS.red },
                      ]}
                    >
                      {isCredit ? '+' : '-'}
                      {formatCurrency(item.amount)}
                    </Text>
                    <Pressable onPress={() => deleteLedgerEntry(item.id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>

      {/* Add Credit / Debit Modal */}
      <FormModal
        visible={modalType !== null}
        title={
          modalType === 'credit'
            ? `Add Credit / Receipt (${selectedDate})`
            : `Add Debit / Expense (${selectedDate})`
        }
        onClose={() => setModalType(null)}
      >
        <ChipSelector
          label="Category"
          options={modalType === 'credit' ? CREDIT_CATEGORIES : DEBIT_CATEGORIES}
          value={category}
          onChange={setCategory}
        />
        <LabeledInput
          label={modalType === 'credit' ? 'Received From (Party / Client) *' : 'Paid To (Vendor / Person) *'}
          value={partyName}
          onChangeText={setPartyName}
          placeholder={modalType === 'credit' ? 'e.g., Head Office / Client Bill' : 'e.g., Balaji Hardware / Ramu'}
        />
        <LabeledInput
          label="Amount (₹) *"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="e.g., 5000"
        />
        <ChipSelector
          label="Payment Mode"
          options={PAYMENT_MODES}
          value={payMode}
          onChange={(v) => setPayMode(v as PaymentMode)}
        />
        <LabeledInput
          label="Bill No. / Description (Optional)"
          value={note}
          onChangeText={setNote}
          placeholder="e.g., Bill #204, 160mm couplers & cement"
        />
        <PrimaryButton
          label={modalType === 'credit' ? 'Save Credit (+)' : 'Save Debit (-)'}
          icon="checkmark-circle"
          color={modalType === 'credit' ? COLORS.green : COLORS.red}
          onPress={handleSave}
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
  balanceCard: {
    padding: 14,
  },
  balanceTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  balanceLbl: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  balanceVal: {
    fontSize: 24,
    fontWeight: '900',
    marginTop: 2,
  },
  dayBadgeBox: {
    alignItems: 'flex-end',
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayBadgeTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  dayCreditText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.green,
  },
  dayDebitText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.red,
  },
  creditDebitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cdBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
  },
  cdLabel: {
    fontSize: 10,
    fontWeight: '800',
  },
  cdVal: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  actionBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
  },
  scopePill: {
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopePillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  scopePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  scopePillTextActive: {
    color: COLORS.white,
  },
  txCard: {
    padding: 12,
    marginBottom: 8,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txParty: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  txMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  txNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
});
