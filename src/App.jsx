import React, { useState, useEffect, useMemo } from 'react'
import { supabase, isSupabaseConfigured } from './supabaseClient'
import {
  PlusCircle,
  List,
  PieChart,
  CalendarClock,
  Crown,
  LogOut,
  Trash2,
  CreditCard,
  Banknote,
  CheckCircle2,
  Lock,
  Mail,
  Loader2,
  Settings,
  Plus,
  X
} from 'lucide-react'

const DEFAULT_CATEGORIES = [
  { name: 'Alimentari', color: '#10b981', monthly_budget: 400 },
  { name: 'Carburante', color: '#f59e0b', monthly_budget: 150 },
  { name: 'Casa & Utenze', color: '#3b82f6', monthly_budget: 800 },
  { name: 'Regali & Shopping', color: '#ec4899', monthly_budget: 150 },
  { name: 'Tempo Libero', color: '#8b5cf6', monthly_budget: 200 },
  { name: 'Salute', color: '#ef4444', monthly_budget: 100 },
]

function formatCurrency(val) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(Number(val) || 0)
}

function getTodayISO() {
  return new Date().toISOString().split('T')[0]
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  // Auth form states
  const [authMode, setAuthMode] = useState('login') // 'login' | 'register' | 'reset'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState(null)
  const [authError, setAuthError] = useState(null)
  const [submittingAuth, setSubmittingAuth] = useState(false)

  // App states
  const [activeTab, setActiveTab] = useState('inserisci')
  const [categories, setCategories] = useState([])
  const [expenses, setExpenses] = useState([])
  const [dataLoading, setDataLoading] = useState(false)
  const [toast, setToast] = useState(null)

  // Quick add form states
  const [amount, setAmount] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Carta')
  const [note, setNote] = useState('')
  const [isFuture, setIsFuture] = useState(false)
  const [isRecurring, setIsRecurring] = useState(false)
  const [expenseDate, setExpenseDate] = useState(getTodayISO())
  const [savingExpense, setSavingExpense] = useState(false)

  // Filters
  const now = new Date()
  const [filterMonth, setFilterMonth] = useState(now.getMonth())
  const [filterYear, setFilterYear] = useState(now.getFullYear())
  const [filterPayment, setFilterPayment] = useState('Tutti')

  // Category modal
  const [showCatModal, setShowCatModal] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatBudget, setNewCatBudget] = useState('100')

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session?.user) {
      loadUserData()
    }
  }, [session])

  async function loadUserData() {
    setDataLoading(true)
    try {
      let { data: cats, error: catErr } = await supabase
        .from('categories')
        .select('*')
        .order('created_at', { ascending: true })

      if (catErr) throw catErr

      if (!cats || cats.length === 0) {
        const toInsert = DEFAULT_CATEGORIES.map((c) => ({
          ...c,
          user_id: session.user.id,
        }))
        const { data: inserted, error: insErr } = await supabase
          .from('categories')
          .insert(toInsert)
          .select()
        if (!insErr && inserted) cats = inserted
      }

      setCategories(cats || [])
      if (cats && cats.length > 0 && !selectedCategory) {
        setSelectedCategory(cats[0].name)
      }

      const { data: exps, error: expErr } = await supabase
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (expErr) throw expErr
      setExpenses(exps || [])
    } catch (err) {
      console.error(err)
      showToast('Errore nel caricamento dati')
    } finally {
      setDataLoading(false)
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault()
    setAuthError(null)
    setAuthMessage(null)
    setSubmittingAuth(true)

    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (authMode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        setAuthMessage('Controlla la tua email! Ti abbiamo inviato un link sicuro di conferma per attivare l’account.')
      } else if (authMode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        })
        if (error) throw error
        setAuthMessage('Email inviata! Controlla la tua casella per reimpostare la password.')
      }
    } catch (err) {
      setAuthError(err.message || 'Si è verificato un errore.')
    } finally {
      setSubmittingAuth(false)
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setExpenses([])
    setCategories([])
  }

  async function handleAddExpense(e) {
    e.preventDefault()
    const numAmount = parseFloat(amount.replace(',', '.'))
    if (!numAmount || numAmount <= 0) {
      showToast('Inserisci un importo valido')
      return
    }
    if (!selectedCategory) {
      showToast('Seleziona una categoria')
      return
    }

    setSavingExpense(true)
    try {
      const today = getTodayISO()
      const finalDate = isFuture ? expenseDate : today
      const futureFlag = isFuture || finalDate > today

      const { data, error } = await supabase
        .from('expenses')
        .insert([
          {
            user_id: session.user.id,
            amount: numAmount,
            category: selectedCategory,
            payment_method: paymentMethod,
            expense_date: finalDate,
            is_future: futureFlag,
            is_recurring: isRecurring,
            note: note.trim() || null,
          },
        ])
        .select()

      if (error) throw error
      if (data && data[0]) {
        setExpenses((prev) => [data[0], ...prev])
      }
      setAmount('')
      setNote('')
      setIsFuture(false)
      setIsRecurring(false)
      setExpenseDate(today)
      showToast('Spesa salvata!')
    } catch (err) {
      console.error(err)
      showToast('Errore nel salvataggio')
    } finally {
      setSavingExpense(false)
    }
  }

  async function handleDeleteExpense(id) {
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (!error) {
      setExpenses((prev) => prev.filter((e) => e.id !== id))
      showToast('Spesa eliminata')
    }
  }

  async function handleMarkAsPaid(exp) {
    const today = getTodayISO()
    const { data, error } = await supabase
      .from('expenses')
      .update({ is_future: false, expense_date: today })
      .eq('id', exp.id)
      .select()

    if (!error && data && data[0]) {
      setExpenses((prev) => prev.map((item) => (item.id === exp.id ? data[0] : item)))
      showToast('Spesa segnata come pagata!')
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault()
    if (!newCatName.trim()) return
    const colors = ['#0ea5e9', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#f43f5e']
    const color = colors[categories.length % colors.length]
    const { data, error } = await supabase
      .from('categories')
      .insert([
        {
          user_id: session.user.id,
          name: newCatName.trim(),
          color,
          monthly_budget: parseFloat(newCatBudget) || 0,
        },
      ])
      .select()
    if (!error && data && data[0]) {
      setCategories((prev) => [...prev, data[0]])
      setSelectedCategory(data[0].name)
      setNewCatName('')
      setShowCatModal(false)
      showToast('Categoria aggiunta!')
    }
  }

  async function handleUpdateBudget(catId, newVal) {
    const num = parseFloat(newVal) || 0
    setCategories((prev) => prev.map((c) => (c.id === catId ? { ...c, monthly_budget: num } : c)))
    await supabase.from('categories').update({ monthly_budget: num }).eq('id', catId)
  }

  const pastExpenses = useMemo(() => {
    const today = getTodayISO()
    return expenses.filter((e) => !e.is_future && e.expense_date <= today)
  }, [expenses])

  const futureExpenses = useMemo(() => {
    const today = getTodayISO()
    return expenses
      .filter((e) => e.is_future || e.expense_date > today)
      .sort((a, b) => a.expense_date.localeCompare(b.expense_date))
  }, [expenses])

  const filteredPastExpenses = useMemo(() => {
    return pastExpenses.filter((e) => {
      const d = new Date(e.expense_date + 'T00:00:00')
      const matchDate = d.getMonth() === filterMonth && d.getFullYear() === filterYear
      const matchPay = filterPayment === 'Tutti' || e.payment_method === filterPayment
      return matchDate && matchPay
    })
  }, [pastExpenses, filterMonth, filterYear, filterPayment])

  const monthTotal = useMemo(
    () => filteredPastExpenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [filteredPastExpenses]
  )

  const futureTotal = useMemo(
    () => futureExpenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [futureExpenses]
  )

  const categorySummary = useMemo(() => {
    const map = {}
    filteredPastExpenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + Number(e.amount)
    })
    return categories.map((c) => ({
      ...c,
      spent: map[c.name] || 0,
    }))
  }, [filteredPastExpenses, categories])

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-6 text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Configurazione richiesta</h1>
          <p className="text-sm text-slate-600">
            Imposta le variabili d&apos;ambiente <code>VITE_SUPABASE_URL</code> e{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> su Cloudflare Pages per attivare SpesaFacile.
          </p>
        </div>
      </div>
    )
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    )
  }

  // LOGIN / REGISTER SCREEN
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-slate-100">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-md">
              <PieChart className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">SpesaFacile</h1>
            <p className="text-sm text-slate-500">
              {authMode === 'login' && 'Accedi al tuo conto personale'}
              {authMode === 'register' && 'Crea il tuo account gratuito e sicuro'}
              {authMode === 'reset' && 'Recupera la tua password'}
            </p>
          </div>

          {authMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-sm border border-emerald-200">
              {authMessage}
            </div>
          )}
          {authError && (
            <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm border border-red-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@esempio.it"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>

            {authMode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimo 6 caratteri"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submittingAuth && <Loader2 className="w-4 h-4 animate-spin" />}
              {authMode === 'login' && 'Accedi'}
              {authMode === 'register' && 'Registrati e ricevi link'}
              {authMode === 'reset' && 'Invia link di recupero'}
            </button>
          </form>

          <div className="text-center text-sm text-slate-600 space-y-2 pt-2 border-t border-slate-100">
            {authMode === 'login' ? (
              <>
                <p>
                  Non hai un account?{' '}
                  <button
                    onClick={() => { setAuthMode('register'); setAuthError(null); setAuthMessage(null) }}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Registrati
                  </button>
                </p>
                <button
                  onClick={() => { setAuthMode('reset'); setAuthError(null); setAuthMessage(null) }}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Password dimenticata?
                </button>
              </>
            ) : (
              <p>
                Hai già un account?{' '}
                <button
                  onClick={() => { setAuthMode('login'); setAuthError(null); setAuthMessage(null) }}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  Accedi
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  const navItems = [
    { id: 'inserisci', label: 'Inserisci', icon: PlusCircle },
    { id: 'lista', label: 'Lista', icon: List },
    { id: 'cruscotto', label: 'Cruscotto', icon: PieChart },
    { id: 'future', label: 'Future', icon: CalendarClock },
    { id: 'abbonamento', label: 'Piano', icon: Crown },
  ]

  const months = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
  ]

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-white border-r border-slate-200 flex-col justify-between p-5 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center">
              <PieChart className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-tight">SpesaFacile</h1>
              <p className="text-xs text-slate-400 truncate max-w-[140px]">{session.user.email}</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label === 'Piano' ? 'Il mio abbonamento' : item.label}
                </button>
              )
            })}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-2 px-3.5 py-2.5 text-sm text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
        >
          <LogOut className="w-4 h-4" /> Esci
        </button>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 text-white rounded-lg flex items-center justify-center">
            <PieChart className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900">SpesaFacile</span>
        </div>
        <button onClick={handleLogout} className="text-slate-400 hover:text-red-600 p-1">
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-4xl mx-auto w-full">
        {toast && (
          <div className="fixed top-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {toast}
          </div>
        )}

        {dataLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : (
          <>
            {/* TAB 1: INSERISCI */}
            {activeTab === 'inserisci' && (
              <form onSubmit={handleAddExpense} className="max-w-lg mx-auto space-y-6">
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 text-center space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Importo Spesa
                  </label>
                  <div className="flex items-center justify-center gap-1">
                    <span className="text-3xl font-bold text-slate-400">€</span>
                    <input
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="text-5xl font-bold text-slate-900 w-44 text-center focus:outline-none bg-transparent"
                    />
                  </div>
                </div>

                {/* Categorie */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">Categoria</span>
                    <button
                      type="button"
                      onClick={() => setShowCatModal(true)}
                      className="text-xs text-blue-600 font-semibold flex items-center gap-1 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" /> Nuova
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {categories.map((c) => {
                      const active = selectedCategory === c.name
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCategory(c.name)}
                          className={`p-3 rounded-2xl border text-sm font-medium transition flex items-center gap-2 ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-800 shadow-sm'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate">{c.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Metodo di pagamento */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Carta')}
                    className={`py-3.5 rounded-2xl border font-semibold text-sm flex items-center justify-center gap-2 transition ${
                      paymentMethod === 'Carta'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" /> Carta / Bancomat
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Contanti')}
                    className={`py-3.5 rounded-2xl border font-semibold text-sm flex items-center justify-center gap-2 transition ${
                      paymentMethod === 'Contanti'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    <Banknote className="w-4 h-4" /> Contanti
                  </button>
                </div>

                {/* Opzioni extra */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nota facoltativa (es. Supermercato, Rata auto...)"
                    className="w-full text-sm px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFuture}
                      onChange={(e) => setIsFuture(e.target.checked)}
                      className="rounded text-blue-600 w-4 h-4"
                    />
                    Programma come spesa futura / scadenza
                  </label>
                  {isFuture && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <input
                        type="date"
                        value={expenseDate}
                        onChange={(e) => setExpenseDate(e.target.value)}
                        className="text-sm px-3 py-2 rounded-xl border border-slate-200"
                      />
                      <label className="flex items-center gap-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={isRecurring}
                          onChange={(e) => setIsRecurring(e.target.checked)}
                          className="rounded text-blue-600 w-4 h-4"
                        />
                        Spesa ricorrente
                      </label>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingExpense}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl shadow-md transition flex items-center justify-center gap-2 text-base disabled:opacity-60"
                >
                  {savingExpense ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Salva Spesa'}
                </button>
              </form>
            )}

            {/* TAB 2: LISTA */}
            {activeTab === 'lista' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-bold text-slate-900">Storico Spese</h2>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(Number(e.target.value))}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm"
                    >
                      {months.map((m, idx) => (
                        <option key={m} value={idx}>{m}</option>
                      ))}
                    </select>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(Number(e.target.value))}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm"
                    >
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                    <select
                      value={filterPayment}
                      onChange={(e) => setFilterPayment(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm"
                    >
                      <option value="Tutti">Tutti i pagamenti</option>
                      <option value="Carta">Solo Carta</option>
                      <option value="Contanti">Solo Contanti</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                  {filteredPastExpenses.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-400">
                      Nessuna spesa registrata in questo periodo.
                    </p>
                  ) : (
                    filteredPastExpenses.map((exp) => (
                      <div key={exp.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-900 text-sm">{exp.category}</div>
                          <div className="text-xs text-slate-500">
                            {exp.expense_date} • {exp.payment_method}
                            {exp.note ? ` • ${exp.note}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900">{formatCurrency(exp.amount)}</span>
                          <button
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="text-slate-300 hover:text-red-500 transition p-1"
                            title="Elimina"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: CRUSCOTTO */}
            {activeTab === 'cruscotto' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">Cruscotto</h2>
                  <div className="flex gap-2">
                    <select
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(Number(e.target.value))}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-sm"
                    >
                      {months.map((m, idx) => (
                        <option key={m} value={idx}>{m}</option>
                      ))}
                    </select>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(Number(e.target.value))}
                      className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-sm"
                    >
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-blue-600 text-white rounded-3xl p-6 shadow-sm">
                    <p className="text-blue-100 text-xs font-semibold uppercase">Speso nel mese</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(monthTotal)}</p>
                  </div>
                  <div className="bg-white rounded-3xl p-6 border border-slate-200">
                    <p className="text-slate-400 text-xs font-semibold uppercase">Impegni futuri in arrivo</p>
                    <p className="text-3xl font-bold text-slate-900 mt-1">{formatCurrency(futureTotal)}</p>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">Spese e Budget per Categoria</h3>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Settings className="w-3.5 h-3.5" /> Modifica i budget qui sotto
                    </span>
                  </div>

                  <div className="space-y-4">
                    {categorySummary.map((cat) => {
                      const pct = cat.monthly_budget > 0 ? Math.min(100, (cat.spent / cat.monthly_budget) * 100) : 0
                      const over = cat.monthly_budget > 0 && cat.spent > cat.monthly_budget
                      return (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-slate-800 flex items-center gap-2">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                              {cat.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className={over ? 'font-bold text-red-600' : 'font-semibold text-slate-900'}>
                                {formatCurrency(cat.spent)}
                              </span>
                              <span className="text-slate-400 text-xs">/</span>
                              <input
                                type="number"
                                value={cat.monthly_budget}
                                onChange={(e) => handleUpdateBudget(cat.id, e.target.value)}
                                className="w-20 text-right text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-600"
                                title="Budget mensile (€)"
                              />
                            </div>
                          </div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: over ? '#ef4444' : cat.color,
                              }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: SPESE FUTURE */}
            {activeTab === 'future' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">Spese Future e Ricorrenti</h2>
                  <span className="text-sm font-bold text-blue-600">Totale: {formatCurrency(futureTotal)}</span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                  {futureExpenses.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-400">
                      Nessuna spesa futura programmata. Puoi aggiungerla dalla scheda Inserisci.
                    </p>
                  ) : (
                    futureExpenses.map((exp) => (
                      <div key={exp.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                            {exp.category}
                            {exp.is_recurring && (
                              <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                                Ricorrente
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            Scadenza: {exp.expense_date} • {exp.payment_method}
                            {exp.note ? ` • ${exp.note}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 mr-2">{formatCurrency(exp.amount)}</span>
                          <button
                            onClick={() => handleMarkAsPaid(exp)}
                            className="text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3 py-1.5 rounded-lg font-semibold"
                          >
                            Segna pagata
                          </button>
                          <button
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="text-slate-300 hover:text-red-500 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: IL MIO ABBONAMENTO */}
            {activeTab === 'abbonamento' && (
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="bg-white rounded-3xl p-6 border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold uppercase text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                      Piano Attivo
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 mt-2">Piano Gratuito</h2>
                    <p className="text-sm text-slate-500">
                      Inserimento illimitato, cruscotto, budget e spese future inclusi gratis.
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-3xl p-6 space-y-4 shadow-lg">
                  <div className="flex items-center gap-2 text-amber-400">
                    <Crown className="w-5 h-5" />
                    <span className="text-xs font-bold uppercase tracking-wider">SpesaFacile Pro (In arrivo)</span>
                  </div>
                  <h3 className="text-xl font-bold">Porta il controllo delle tue finanze al livello successivo</h3>
                  <ul className="space-y-2.5 text-sm text-slate-200">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Esportazione completa in Excel (CSV) e PDF
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Bilancio familiare condiviso su più account
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Scanner scontrini automatico con Intelligenza Artificiale
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Gestione conti e carte multiple
                    </li>
                  </ul>
                  <button
                    onClick={() => showToast('Ti avviseremo via email appena il piano Pro sarà disponibile!')}
                    className="w-full py-3 bg-white text-slate-900 font-bold rounded-xl hover:bg-slate-100 transition text-sm"
                  >
                    Avvisami quando sarà disponibile
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around py-2 px-1 z-20">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-medium ${
                active ? 'text-blue-600' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              {item.label}
            </button>
          )
        })}
      </nav>

      {/* Modal Nuova Categoria */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleAddCategory}
            className="bg-white rounded-3xl p-6 w-full max-w-sm space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Nuova Categoria</h3>
              <button type="button" onClick={() => setShowCatModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Es. Animali, Sport, Abbonamenti..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <div>
              <label className="text-xs text-slate-500">Budget mensile (€)</label>
              <input
                type="number"
                value={newCatBudget}
                onChange={(e) => setNewCatBudget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl text-sm"
            >
              Aggiungi
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
