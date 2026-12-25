import { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, SafeAreaView, StyleSheet, View } from 'react-native';
import { SplashDone } from '../components/BrandSplash';
import { DbNotConfigured } from '../components/DbNotConfigured';
import { createCompany, myCompany, resetWorkspaceCache } from '../lib/db/index.js';
import { currentYear } from '../lib/financialYear';
import { DEFAULT_INVOICE_SETTINGS, INVOICE_TYPES } from '../lib/invoiceSettings';
import { DEFAULT_ORDER_SETTINGS, ORDER_TYPES } from '../lib/orderSettings';
import { useCompanySettings } from '../lib/useCompanySettings';
import { signInWithPassword, signUpWithPassword } from '../lib/auth';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

// Onboarding flow
import BusinessDetailsScreen from '../screens/BusinessDetailsScreen';
import CategoryRoleScreen from '../screens/CategoryRoleScreen';
import CreateAccountScreen from '../screens/CreateAccountScreen';
import LoginScreen from '../screens/LoginScreen';
import SetupCompleteScreen from '../screens/SetupCompleteScreen';

// Main app - tabs
import DashboardScreen from '../screens/DashboardScreen';
import InvoicesScreen from '../screens/InvoicesScreen';
import InvoiceSettingsScreen from '../screens/InvoiceSettingsScreen';
import PartiesScreen from '../screens/PartiesScreen';
import PartyStatementScreen from '../screens/PartyStatementScreen';
import PaymentsScreen from '../screens/PaymentsScreen';
import SettingsScreen from '../screens/SettingsScreen';

// Main app - pushed screens
import AddBuyerScreen from '../screens/AddBuyerScreen';
import AddSellerScreen from '../screens/AddSellerScreen';
import AddTransporterScreen from '../screens/AddTransporterScreen';
import CreateInvoiceScreen from '../screens/CreateInvoiceScreen';
import CreateLedgerScreen from '../screens/CreateLedgerScreen';
import CreatePaymentScreen from '../screens/CreatePaymentScreen';
import RecordExpenseScreen from '../screens/RecordExpenseScreen';
import ReportsScreen from '../screens/ReportsScreen';
import AddItemScreen from '../screens/AddItemScreen';
import ViewItemsScreen from '../screens/ViewItemsScreen';
import ViewLedgersScreen from '../screens/ViewLedgersScreen';
import ViewLRsScreen from '../screens/ViewLRsScreen';
import AddLRScreen from '../screens/AddLRScreen';
import ViewReturnsScreen from '../screens/ViewReturnsScreen';

import { dataStore } from '../app/utils/dataStore';
import { isReturn, nextDocNumber } from '../app/utils/invoiceHelpers';
import { FinancialYearContext } from '../components/FinancialYear';
import MenuDrawer from '../components/MenuDrawer';
import { ScreenTransition } from '../components/motion';
import CreateOrderScreen from '../screens/CreateOrderScreen';
import ProfileScreen from '../screens/ProfileScreen';
import ViewOrdersScreen from '../screens/ViewOrdersScreen';

export default function App() {
  // ---- Onboarding state ----
  // 'welcome' (login) | 'createAccount' | 'businessDetails' | 'categoryRole' | 'setupComplete' | 'app'
  const splashDone = useContext(SplashDone);
  const [screen, setScreen] = useState('welcome');
  const [history, setHistory] = useState([]);
  const [mobile, setMobile] = useState('');
  const [userName, setUserName] = useState('');
  const [profile, setProfile] = useState(null); // { name, mobile, email, businessName, businessType, city, state, address, gstin, pan, categories, role }
  const [loginEmail, setLoginEmail] = useState(''); // prefills the business email during setup
  const [loginNotice, setLoginNotice] = useState(''); // shown in the login card, e.g. "confirm your email"

  // ---- Main app state ----
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'parties' | 'settings' | 'profile'
  const [stack, setStack] = useState([]); // pushed full screens, last item on top
  const [menuVisible, setMenuVisible] = useState(false); // the side menu opened from the dashboard's ☰
  const [financialYear, setFinancialYear] = useState(currentYear); // the year lists, totals and reports show
  const invoiceSettings = useCompanySettings('invoice_settings', DEFAULT_INVOICE_SETTINGS); // what new invoices start with
  const orderSettings = useCompanySettings('order_settings', DEFAULT_ORDER_SETTINGS); // what new orders start with
  const [editingLedger, setEditingLedger] = useState(null); // the ledger open on the 'editLedger' screen
  const [editingItem, setEditingItem] = useState(null); // the item open on the 'itemForm' screen; null adds a new one
  const [statementParty, setStatementParty] = useState(null); // { id, name, type } on the 'partyStatement' screen

  const stackScreen = stack.length > 0 ? stack[stack.length - 1] : null;

  // ---- Database session: business records need a signed-in Supabase user ----
  const [dbSession, setDbSession] = useState(null);
  const [dbChecked, setDbChecked] = useState(!isSupabaseConfigured);

  // Runs a save; if the database refuses it, tell the person and stay on the form
  const saving = (fn) => async (arg) => {
    try {
      await fn(arg);
    } catch (e) {
      console.error('save failed', e);
      Alert.alert('Could not save', e.message || String(e));
    }
  };

  // ---- Onboarding navigation helpers ----
  const go = (next) => {
    setHistory((h) => [...h, screen]);
    setScreen(next);
  };
  const goBack = () => {
    if (history.length === 0) return false;
    const prev = history[history.length - 1];
    setHistory(history.slice(0, -1));
    setScreen(prev);
    return true;
  };
  const resetTo = (next) => {
    setHistory([]);
    setScreen(next);
  };

  // The profile shown in the app comes from the user's company in the database
  // (role and categories chosen during setup are also kept on this device)
  const applyCompany = async (company) => {
    const stored = await dataStore.profile.get();
    const local = stored && stored.companyId === company.company_id ? stored : {};
    const next = {
      companyId: company.company_id,
      name: company.contact_name || '',
      mobile: company.phone || '',
      email: company.email || '',
      businessName: company.company_name,
      businessType: company.business_type || '',
      city: company.city || '',
      state: company.state || '',
      address: company.address_line1 || '',
      gstin: company.tax_number || '',
      pan: company.pan_number || '',
      categories: company.business_categories || local.categories || [],
      role: local.role || '',
    };
    invoiceSettings.load(company);
    orderSettings.load(company);
    setProfile(next);
    setUserName((next.name || '').split(' ')[0]);
    setMobile(next.mobile);
  };

  // After logging in (or opening the app while still logged in): straight to the app if the user's company
  // exists, otherwise to company setup. Database records can only be saved once the company exists.
  const enterAfterLogin = async (user) => {
    setLoginEmail(user?.email || '');
    const company = await myCompany();
    if (company) {
      await applyCompany(company);
      resetTo('app');
    } else {
      setProfile(null);
      resetTo('businessDetails');
    }
  };

  // ---- Main app navigation helpers ----
  const push = (key) => setStack((s) => [...s, key]);
  const pop = () => setStack((s) => s.slice(0, -1));

  const goToTab = (tabKey) => {
    setStack([]);
    setActiveTab(tabKey);
  };

  // Forget everything about the signed-in person and go back to the welcome screen (only calls state setters,
  // so the copy captured by the auth listener on first render stays correct)
  const clearSignedInState = () => {
    resetWorkspaceCache();
    setProfile(null);
    setUserName('');
    setMobile('');
    setLoginEmail('');
    setMenuVisible(false);
    setFinancialYear(currentYear());
    setStack([]);
    setActiveTab('home');
    resetTo('welcome');
  };

  const handleLogout = () => {
    clearSignedInState();
    if (supabase) supabase.auth.signOut();
  };

  // ---- Database session (placed after the helpers it uses) ----
  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(async ({ data }) => {
      setDbSession(data.session);
      // Still logged in from last time (saved JWT still valid or refreshed): skip the login screens
      if (data.session) {
        try {
          await enterAfterLogin(data.session.user);
        } catch (e) {
          console.error('could not load the company', e);
          Alert.alert('Could not load your company', e.message || String(e));
        }
      }
      setDbChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setDbSession(session);
      // Logged out (here, from Profile, or the session could not be refreshed): back to the welcome screen
      if (event === 'SIGNED_OUT') clearSignedInState();
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- subscribe once; the helpers it calls only use state setters
  }, []);

  // Wipe every saved record and go back to the welcome screen, like a fresh install
  const handleResetData = async () => {
    await dataStore.clearAll();
    handleLogout();
  };

  // ---- Hardware / system back button (Android) ----
  useEffect(() => {
    const onHardwareBack = () => {
      if (screen === 'app') {
        if (menuVisible) {
          setMenuVisible(false);
          return true;
        }
        if (stack.length > 0) {
          pop();
          return true;
        }
        if (activeTab !== 'home') {
          setActiveTab('home');
          return true;
        }
        return false;
      }
      if (screen === 'setupComplete') return true;
      if (goBack()) return true;
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  });

  // Wait for the saved login session before choosing between the welcome screen and the app,
  // and for the splash to finish so the first screen's animation is not played behind it
  const waiting = !splashDone || (screen === 'welcome' && !dbChecked);

  const renderScreen = () => {
    // ---------------------------------------------------------------
    // ONBOARDING SCREENS
    // ---------------------------------------------------------------
    if (waiting) {
      return <SafeAreaView style={gate.safe}><ActivityIndicator style={{ marginTop: 48 }} /></SafeAreaView>;
    }

    if (screen === 'welcome') {
      return (
        <LoginScreen
          initialEmail={loginEmail}
          notice={loginNotice}
          onLogin={async (email, password) => {
            const session = await signInWithPassword(email, password); // errors show in the login card
            setLoginNotice('');
            setDbSession(session);
            await enterAfterLogin(session.user);
          }}
          onCreateAccountPress={() => {
            setLoginNotice('');
            go('createAccount');
          }}
        />
      );
    }

    if (screen === 'createAccount') {
      return (
        <CreateAccountScreen
          onBack={goBack}
          onContinue={async (details) => {
            const session = await signUpWithPassword(details); // errors show on the create-account screen
            if (!session) {
              // "Confirm email" is on in Supabase: no JWT until the emailed link is opened
              setLoginEmail(details.email);
              setLoginNotice(`We sent a link to ${details.email}. Open it to confirm your email, then log in.`);
              resetTo('welcome');
              return;
            }
            setDbSession(session);
            setLoginEmail(details.email);
            resetTo('businessDetails'); // a new login has no company yet: set it up next
          }}
          onLoginPress={() => resetTo('welcome')}
        />
      );
    }

    if (screen === 'businessDetails') {
      return (
        <BusinessDetailsScreen
          initialEmail={(profile && profile.email) || loginEmail}
          onBack={handleLogout} // leaving setup logs out; logging in again comes back here
          onContinue={(details) => {
            setProfile((p) => ({ ...p, ...details, name: details.contactName }));
            go('categoryRole');
          }}
        />
      );
    }

    if (screen === 'categoryRole') {
      return (
        <CategoryRoleScreen
          onBack={goBack}
          onFinishSetup={async (data) => {
            // Creates the company, head-office branch and this login's membership (errors show on the screen)
            const company = await createCompany({ ...profile, categories: data.categories, role: data.role });
            await dataStore.profile.set({ companyId: company.company_id, categories: data.categories, role: data.role });
            await applyCompany(company);
            go('setupComplete');
          }}
        />
      );
    }

    if (screen === 'setupComplete') {
      return <SetupCompleteScreen onGoToDashboard={() => resetTo('app')} />;
    }

    // ---------------------------------------------------------------
    // MAIN APP (screen === 'app')
    // ---------------------------------------------------------------
    // No session yet (or it just ended, and the auth listener is sending them back to the welcome screen)
    if (!dbChecked || (isSupabaseConfigured && !dbSession)) {
      return <SafeAreaView style={gate.safe}><ActivityIndicator style={{ marginTop: 48 }} /></SafeAreaView>;
    }
    if (!isSupabaseConfigured) {
      return (
        <SafeAreaView style={gate.safe}>
          <View style={gate.body}>
            <DbNotConfigured />
          </View>
        </SafeAreaView>
      );
    }

    if (stackScreen === 'createInvoice') {
      return (
        <CreateInvoiceScreen
          settings={invoiceSettings.value}
          onBack={pop}
          onSave={saving(async (saved) => {
            // The screen sends one record per invoice (several when "Without Invoice" has multiple entries)
            const records = Array.isArray(saved) ? saved : [saved];
            for (const record of records) {
              // A Transfer Goods Return is an entry against existing invoices, not an invoice: it has its own store
              if (record.entryType === 'transfer-return') {
                await dataStore.transfers.add(record);
                continue;
              }
              let id = record.id;
              if (!id) {
                const existing = await dataStore.invoices.getAll();
                const billed = record.withInvoice !== false;
                id = isReturn(record)
                  ? nextDocNumber(existing, billed ? 'RET' : 'NBR', 1001)
                  : nextDocNumber(existing, billed ? 'INV' : 'NB', billed ? 10024 : 1001);
              }
              await dataStore.invoices.add({ ...record, id });
            }
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'createLedger') {
      return (
        <CreateLedgerScreen
          onBack={pop}
          onSave={saving(async (ledger) => {
            await dataStore.ledgers.add(ledger);
            const creditDays = Number(ledger.dueDays) || 0;
            // Sundry Debtors = parties who owe you (your Buyers); Sundry Creditors = parties you owe (your Sellers).
            // Registering them here too means they immediately show up on the Parties screen.
            if (ledger.ledgerGroup === 'Sundry Debtors') {
              await dataStore.buyers.add({ name: ledger.ledgerName, mobile: '', gst: ledger.gst, creditDays });
            } else if (ledger.ledgerGroup === 'Sundry Creditors') {
              await dataStore.sellers.add({ name: ledger.ledgerName, mobile: '', gst: ledger.gst, creditDays });
            }
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'partyStatement' && statementParty) {
      return <PartyStatementScreen key={`${statementParty?.type}-${statementParty?.id}`} party={statementParty} onBack={pop} />;
    }

    if (stackScreen === 'viewItems') {
      return (
        <ViewItemsScreen
          onBack={pop}
          onAddItem={() => { setEditingItem(null); push('itemForm'); }}
          onEditItem={(item) => { setEditingItem(item); push('itemForm'); }}
        />
      );
    }

    if (stackScreen === 'itemForm') {
      return (
        <AddItemScreen
          key={editingItem?.id || 'new'}
          initialItem={editingItem}
          onBack={pop}
          onSave={saving(async (item) => {
            if (editingItem) await dataStore.items.update(editingItem.id, item);
            else await dataStore.items.add(item);
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'viewLedgers') {
      return (
        <ViewLedgersScreen
          onBack={pop}
          onAddLedger={() => push('createLedger')}
          onEditLedger={(ledger) => { setEditingLedger(ledger); push('editLedger'); }}
        />
      );
    }

    if (stackScreen === 'editLedger' && editingLedger) {
      return (
        <CreateLedgerScreen
          key={editingLedger?.id}
          initialLedger={editingLedger}
          onBack={pop}
          onSave={saving(async (ledger) => {
            await dataStore.ledgers.update(editingLedger?.id, ledger);
            setEditingLedger(null);
            pop();
          })}
          onDelete={async (ledger) => {
            try {
              await dataStore.ledgers.remove(ledger.id);
              setEditingLedger(null);
              pop();
            } catch (e) {
              Alert.alert('Could not delete', e.message || String(e));
            }
          }}
        />
      );
    }

    if (stackScreen === 'createPayment') {
      return (
        <CreatePaymentScreen
          onBack={pop}
          onSave={saving(async (saved) => {
            // One payment, or several when a multiple-invoice payment has different dates per invoice
            const items = Array.isArray(saved) ? saved : [saved];
            for (const item of items) {
              if (item.entryType === 'settlement' || item.entryType === 'journal') {
                // Settlements are kept apart from payments; each gets a reference number (STL-…)
                const existing = await dataStore.journals.getAll();
                await dataStore.journals.add({ ...item, id: item.id || nextDocNumber(existing, 'STL', 1001) });
              } else {
                // Payments (PAY-…), receipts (RCT-…) and contras (CON-…) share one list, each with its own reference number
                const existing = await dataStore.payments.getAll();
                const prefix = item.voucherType === 'Contra' ? 'CON' : item.direction === 'in' ? 'RCT' : 'PAY';
                await dataStore.payments.add({ ...item, id: item.id || nextDocNumber(existing, prefix, 1001) });
              }
            }
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'invoiceSettings') {
      return (
        <InvoiceSettingsScreen
          title="Invoice Settings"
          types={INVOICE_TYPES}
          formName="Create Invoice"
          noun="invoice"
          settings={invoiceSettings.value}
          onChange={(next) => invoiceSettings.change(profile?.companyId, next)}
          onBack={pop}
        />
      );
    }

    if (stackScreen === 'orderSettings') {
      return (
        <InvoiceSettingsScreen
          title="Order Settings"
          types={ORDER_TYPES}
          formName="Order Form"
          noun="order"
          settings={orderSettings.value}
          onChange={(next) => orderSettings.change(profile?.companyId, next)}
          onBack={pop}
        />
      );
    }

    if (stackScreen === 'viewPayments') {
      return (
        <PaymentsScreen
          onBack={pop}
          onPaymentPress={(payment) => console.log('Payment tapped', payment)}
          onRecordPayment={() => push('createPayment')}
        />
      );
    }

    if (stackScreen === 'viewInvoices') {
      return (
        <InvoicesScreen
          onBack={pop}
          onNewInvoice={() => push('createInvoice')}
          onInvoicePress={(invoice) => console.log('Invoice tapped', invoice)}
        />
      );
    }

    if (stackScreen === 'viewReturns') {
      return (
        <ViewReturnsScreen
          onBack={pop}
          onReturnPress={(ret) => console.log('Return tapped', ret)}
        />
      );
    }

    if (stackScreen === 'reports') {
      return <ReportsScreen onBack={pop} />;
    }

    if (stackScreen === 'recordExpense') {
      return (
        <RecordExpenseScreen
          onBack={pop}
          onSave={saving(async (expense) => {
            // Reference number (EXP-…) so a journal entry can point to this expense
            const existing = await dataStore.expenses.getAll();
            await dataStore.expenses.add({ ...expense, id: nextDocNumber(existing, 'EXP', 1001) });
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'addBuyer') {
      return (
        <AddBuyerScreen
          onBack={pop}
          onSave={saving(async (buyer) => { await dataStore.buyers.add(buyer); pop(); })}
        />
      );
    }

    if (stackScreen === 'addSeller') {
      return (
        <AddSellerScreen
          onBack={pop}
          onSave={saving(async (seller) => { await dataStore.sellers.add(seller); pop(); })}
        />
      );
    }

    if (stackScreen === 'addTransporter') {
      return (
        <AddTransporterScreen
          onBack={pop}
          onSave={saving(async (transporter) => { await dataStore.transporters.add(transporter); pop(); })}
        />
      );
    }

    if (stackScreen === 'viewLRs') {
      return (
        <ViewLRsScreen onBack={pop} onAddLR={() => push('addLR')} />
      );
    }

    if (stackScreen === 'addLR') {
      return (
        <AddLRScreen
          onBack={pop}
          onSave={saving(async (lr) => { await dataStore.lrs.add(lr); pop(); })}
        />
      );
    }

    if (stackScreen === 'createOrder') {
      return (
        <CreateOrderScreen
          settings={orderSettings.value}
          onBack={pop}
          onSave={saving(async (order) => {
            const existing = await dataStore.orders.getAll();
            await dataStore.orders.add({ ...order, id: nextDocNumber(existing, 'ORD', 5001) });
            pop();
          })}
        />
      );
    }

    if (stackScreen === 'viewOrders') {
      return (
        <ViewOrdersScreen
          onBack={pop}
          onAddOrder={() => push('createOrder')}
          onOrderPress={(order) => console.log('Order tapped', order)}
        />
      );
    }

    // --- Bottom tabs ---
    return (
      <>
        {activeTab === 'home' && (
          <DashboardScreen
            userName={userName || 'there'}
            onMenuPress={() => setMenuVisible(true)}
            onNotificationPress={() => console.log('Notifications tapped')}
            onQuickAction={push}
            onViewAllInvoices={() => push('viewInvoices')}
            onInvoicePress={(invoice) => console.log('Invoice tapped', invoice)}
            onTabPress={goToTab}
          />
        )}

        {activeTab === 'parties' && (
          <PartiesScreen
            onPartyPress={(party) => { setStatementParty(party); push('partyStatement'); }}
            onAddBuyer={() => push('addBuyer')}
            onAddSeller={() => push('addSeller')}
            onTabPress={goToTab}
          />
        )}

        {activeTab === 'settings' && <SettingsScreen onSelect={push} onTabPress={goToTab} />}

        {activeTab === 'profile' && (
          <ProfileScreen
            profile={profile}
            mobile={mobile}
            onLogout={handleLogout}
            onResetData={handleResetData}
            onTabPress={goToTab}
          />
        )}

        <MenuDrawer
          visible={menuVisible}
          name={(profile && profile.name) || userName}
          subtitle={(profile && profile.businessName) || (mobile ? `+91 ${mobile}` : '')}
          onClose={() => setMenuVisible(false)}
          onSelect={(key) => {
            setMenuVisible(false);
            push(key); // 'viewLedgers' | 'viewItems' | 'createOrder' | 'viewOrders' | 'recordExpense' | 'reports' | 'addTransporter' | 'viewLRs'
          }}
        />
      </>
    );
  };

  return (
    <FinancialYearContext value={{ year: financialYear, setYear: setFinancialYear }}>
      <ScreenTransition
        id={waiting ? 'waiting' : screen === 'app' ? `app/${stackScreen || 'tabs'}` : screen}
        depth={screen === 'app' ? 100 + stack.length : history.length}
        still={screen === 'welcome'} // the login screen has its own opening animation
      >
        {renderScreen()}
      </ScreenTransition>
    </FinancialYearContext>
  );
}

const gate = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F6FA' },
  body: { padding: 16, paddingTop: 48 },
});
