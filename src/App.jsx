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
  Plus,
  X,
  ShoppingCart,
  Fuel,
  Home,
  Gift,
  Coffee,
  HeartPulse,
  Car,
  Utensils,
  Smartphone,
  Plane,
  Dumbbell,
  PawPrint,
  Tag,
  Wallet,
  KeyRound,
  FolderTree,
  Sparkles,
  Edit3,
  Star,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal
} from 'lucide-react'

const ICON_MAP = {
  'shopping-cart': ShoppingCart,
  'fuel': Fuel,
  'home': Home,
  'gift': Gift,
  'coffee': Coffee,
  'heart-pulse': HeartPulse,
  'car': Car,
  'utensils': Utensils,
  'smartphone': Smartphone,
  'plane': Plane,
  'dumbbell': Dumbbell,
  'paw-print': PawPrint,
  'tag': Tag,
}

const ICON_OPTIONS = [
  { id: 'shopping-cart', label: 'Spesa' },
  { id: 'fuel', label: 'Carburante' },
  { id: 'home', label: 'Casa' },
  { id: 'gift', label: 'Regali' },
  { id: 'coffee', label: 'Svago' },
  { id: 'heart-pulse', label: 'Salute' },
  { id: 'car', label: 'Auto' },
  { id: 'utensils', label: 'Ristoranti' },
  { id: 'smartphone', label: 'Tech' },
  { id: 'plane', label: 'Viaggi' },
  { id: 'dumbbell', label: 'Sport' },
  { id: 'paw-print', label: 'Animali' },
  { id: 'tag', label: 'Altro' },
]

const COLOR_OPTIONS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#ec4899', // pink
  '#8b5cf6', // violet
  '#ef4444', // red
  '#0ea5e9', // sky
  '#14b8a6', // teal
  '#f97316', // orange
  '#64748b', // slate
]

const DEFAULT_ICON_BY_NAME = {
  'Alimentari': 'shopping-cart',
  'Carburante': 'fuel',
  'Casa & Utenze': 'home',
  'Regali & Shopping': 'gift',
  'Tempo Libero': 'coffee',
  'Salute': 'heart-pulse',
}

const DEFAULT_CATEGORIES = [
  { name: 'Alimentari', icon: 'shopping-cart', color: '#10b981', monthly_budget: 400, macro_category: 'Casa & Vita' },
  { name: 'Carburante', icon: 'fuel', color: '#f59e0b', monthly_budget: 150, macro_category: 'Trasporti' },
  { name: 'Casa & Utenze', icon: 'home', color: '#3b82f6', monthly_budget: 800, macro_category: 'Casa & Vita' },
  { name: 'Regali & Shopping', icon: 'gift', color: '#ec4899', monthly_budget: 150, macro_category: 'Personale' },
  { name: 'Tempo Libero', icon: 'coffee', color: '#8b5cf6', monthly_budget: 200, macro_category: 'Personale' },
  { name: 'Salute', icon: 'heart-pulse', color: '#ef4444', monthly_budget: 100, macro_category: 'Casa & Vita' },
]

const DEFAULT_PAYMENT_METHODS = [
  { name: 'Carta', type: 'card' },
  { name: 'Contanti', type: 'cash' },
]

function resolveIconName(cat) {
  if (!cat) return 'tag'
  if (cat.icon && cat.icon !== 'tag' && ICON_MAP[cat.icon]) return cat.icon
  if (DEFAULT_ICON_BY_NAME[cat.name]) return DEFAULT_ICON_BY_NAME[cat.name]
  return cat.icon || 'tag'
}

function CategoryIcon({ name, className = 'w-5 h-5', style }) {
  const IconComp = ICON_MAP[name] || Tag
  return <IconComp className={className} style={style} />
}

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

  // Pro simulation toggle
  const [isPro, setIsPro] = useState(() => {
    try {
      return localStorage.getItem('spesafacile_sim_pro') === 'true'
    } catch {
      return false
    }
  })

  // Default payment method (synced via user_metadata + localStorage)
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState(() => {
    try {
      return localStorage.getItem('spesafacile_default_pm') || 'Carta'
    } catch {
      return 'Carta'
    }
  })

  // App states
  const [activeTab, setActiveTab] = useState('inserisci')
  const [categories, setCategories] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [expenses, setExpenses] = useState([])
  const [dataLoading, setDataLoading] = useState(false)
  const [toast, setToast] = useState(null)

  // Quick add form states
  const [amount, setAmount] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState(defaultPaymentMethod)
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

  // Manage Categories modal (list all + edit/delete)
  const [showManageCatsModal, setShowManageCatsModal] = useState(false)

  // Category modal (Create / Edit)
  const [showCatModal, setShowCatModal] = useState(false)
  const [editingCat, setEditingCat] = useState(null)
  const [catName, setCatName] = useState('')
  const [catIcon, setCatIcon] = useState('tag')
  const [catColor, setCatColor] = useState('#3b82f6')
  const [catMacro, setCatMacro] = useState('Generale')
  const [catBudget, setCatBudget] = useState('100')

  // Edit Expense modal (from Lista and Future)
  const [editingExpense, setEditingExpense] = useState(null)
  const [editExpAmount, setEditExpAmount] = useState('')
  const [editExpCategory, setEditExpCategory] = useState('')
  const [editExpPayment, setEditExpPayment] = useState('')
  const [editExpDate, setEditExpDate] = useState('')
  const [editExpNote, setEditExpNote] = useState('')
  const [editExpFuture, setEditExpFuture] = useState(false)
  const [editExpRecurring, setEditExpRecurring] = useState(false)
  const [savingEditExp, setSavingEditExp] = useState(false)

  // Payment method modal (Pro)
  const [showPayModal, setShowPayModal] = useState(false)
  const [newPayName, setNewPayName] = useState('')
  const [newPayType, setNewPayType] = useState('card')

  // Password update state
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [updatingPwd, setUpdatingPwd] = useState(false)

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3200)
  }

  const togglePro = () => {
    setIsPro((prev) => {
      const next = !prev
      try {
        localStorage.setItem('spesafacile_sim_pro', String(next))
      } catch {}
      showToast(next ? 'Modalità Pro attivata (Test)' : 'Modalità Piano Base attivata')
      return next
    })
  }

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      const metaDefaultPm = session?.user?.user_metadata?.default_payment_method
      if (metaDefaultPm) {
        setDefaultPaymentMethod(metaDefaultPm)
        setPaymentMethod(metaDefaultPm)
        try {
          localStorage.setItem('spesafacile_default_pm', metaDefaultPm)
        } catch {}
      }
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
      // 1. Categories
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
          .upsert(toInsert, { onConflict: 'user_id,name', ignoreDuplicates: true })
          .select()
        if (!insErr && inserted) cats = inserted
      }

      setCategories(cats || [])
      if (cats && cats.length > 0 && !selectedCategory) {
        setSelectedCategory(cats[0].name)
      }

      // 2. Payment Methods
      let { data: pms, error: pmErr } = await supabase
        .from('payment_methods')
        .select('*')
        .order('created_at', { ascending: true })

      if (!pmErr) {
        if (!pms || pms.length === 0) {
          const toInsertPm = DEFAULT_PAYMENT_METHODS.map((pm) => ({
            ...pm,
            user_id: session.user.id,
          }))
          const { data: insertedPm } = await supabase
            .from('payment_methods')
            .upsert(toInsertPm, { onConflict: 'user_id,name', ignoreDuplicates: true })
            .select()
          if (insertedPm) pms = insertedPm
        }
        setPaymentMethods(pms && pms.length > 0 ? pms : DEFAULT_PAYMENT_METHODS)
      } else {
        setPaymentMethods(DEFAULT_PAYMENT_METHODS)
      }

      // 3. Expenses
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

  async function handleOAuthLogin(provider) {
    setAuthError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    })
    if (error) {
      setAuthError(`Accesso con ${provider} non ancora attivo su Supabase: ${error.message}`)
    }
  }

  async function handleUpdatePassword(e) {
    e.preventDefault()
    if (newPassword.length < 6) {
      showToast('La password deve avere almeno 6 caratteri')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('Le password non coincidono')
      return
    }
    setUpdatingPwd(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setUpdatingPwd(false)
    if (error) {
      showToast('Errore: ' + error.message)
    } else {
      setNewPassword('')
      setConfirmPassword('')
      showToast('Password aggiornata con successo!')
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setExpenses([])
    setCategories([])
    setPaymentMethods([])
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
      setPaymentMethod(isPro ? defaultPaymentMethod : (defaultPaymentMethod === 'Contanti' ? 'Contanti' : 'Carta'))
      showToast('Spesa salvata!')
    } catch (err) {
      console.error(err)
      showToast('Errore nel salvataggio')
    } finally {
      setSavingExpense(false)
    }
  }

  function openEditExpenseModal(exp) {
    setEditingExpense(exp)
    setEditExpAmount(String(exp.amount))
    setEditExpCategory(exp.category)
    setEditExpPayment(exp.payment_method)
    setEditExpDate(exp.expense_date)
    setEditExpNote(exp.note || '')
    setEditExpFuture(Boolean(exp.is_future))
    setEditExpRecurring(Boolean(exp.is_recurring))
  }

  async function handleSaveEditExpense(e) {
    e.preventDefault()
    if (!editingExpense) return
    const numAmount = parseFloat(String(editExpAmount).replace(',', '.'))
    if (!numAmount || numAmount <= 0) {
      showToast('Inserisci un importo valido')
      return
    }
    setSavingEditExp(true)
    try {
      const today = getTodayISO()
      const futureFlag = editExpFuture || editExpDate > today
      const updates = {
        amount: numAmount,
        category: editExpCategory,
        payment_method: editExpPayment,
        expense_date: editExpDate,
        note: editExpNote.trim() || null,
        is_future: futureFlag,
        is_recurring: futureFlag ? editExpRecurring : false,
      }
      const { data, error } = await supabase
        .from('expenses')
        .update(updates)
        .eq('id', editingExpense.id)
        .select()

      if (error) throw error
      if (data && data[0]) {
        setExpenses((prev) => prev.map((item) => (item.id === editingExpense.id ? data[0] : item)))
      }
      setEditingExpense(null)
      showToast('Spesa aggiornata!')
    } catch (err) {
      console.error(err)
      showToast('Errore aggiornamento spesa')
    } finally {
      setSavingEditExp(false)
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

  function openNewCatModal() {
    setEditingCat(null)
    setCatName('')
    setCatIcon('tag')
    setCatColor(COLOR_OPTIONS[categories.length % COLOR_OPTIONS.length])
    setCatMacro('Generale')
    setCatBudget('100')
    setShowCatModal(true)
  }

  function openEditCatModal(cat) {
    setEditingCat(cat)
    setCatName(cat.name)
    setCatIcon(resolveIconName(cat))
    setCatColor(cat.color || '#3b82f6')
    setCatMacro(cat.macro_category || 'Generale')
    setCatBudget(String(cat.monthly_budget || 0))
    setShowCatModal(true)
  }

  async function handleSaveCategory(e) {
    e.preventDefault()
    if (!catName.trim()) return

    if (editingCat) {
      const newName = catName.trim()
      const updates = {
        name: newName,
        icon: catIcon,
        color: catColor,
        macro_category: isPro ? (catMacro.trim() || 'Generale') : (editingCat.macro_category || 'Generale'),
        monthly_budget: isPro ? (parseFloat(catBudget) || 0) : editingCat.monthly_budget,
      }
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
        .eq('id', editingCat.id)
        .select()
      if (!error && data && data[0]) {
        setCategories((prev) => prev.map((c) => (c.id === editingCat.id ? data[0] : c)))
        if (editingCat.name !== newName) {
          await supabase
            .from('expenses')
            .update({ category: newName })
            .eq('category', editingCat.name)
          setExpenses((prev) =>
            prev.map((exp) => (exp.category === editingCat.name ? { ...exp, category: newName } : exp))
          )
        }
        if (selectedCategory === editingCat.name) setSelectedCategory(newName)
        setShowCatModal(false)
        showToast('Categoria aggiornata!')
      } else {
        showToast('Errore aggiornamento categoria')
      }
    } else {
      const { data, error } = await supabase
        .from('categories')
        .insert([
          {
            user_id: session.user.id,
            name: catName.trim(),
            icon: catIcon,
            color: catColor,
            macro_category: isPro ? (catMacro.trim() || 'Generale') : 'Generale',
            monthly_budget: isPro ? (parseFloat(catBudget) || 0) : 0,
          },
        ])
        .select()
      if (!error && data && data[0]) {
        setCategories((prev) => [...prev, data[0]])
        setSelectedCategory(data[0].name)
        setShowCatModal(false)
        showToast('Categoria aggiunta!')
      } else {
        showToast('Categoria già esistente o errore')
      }
    }
  }

  async function handleDeleteCategory(cat) {
    if (categories.length <= 1) {
      showToast('Devi mantenere almeno una categoria')
      return
    }
    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (!error) {
      const remaining = categories.filter((c) => c.id !== cat.id)
      setCategories(remaining)
      if (selectedCategory === cat.name && remaining[0]) {
        setSelectedCategory(remaining[0].name)
      }
      showToast('Categoria eliminata')
    } else {
      showToast('Errore eliminazione categoria')
    }
  }

  async function handleUpdateBudget(catId, newVal) {
    if (!isPro) return
    const num = parseFloat(newVal) || 0
    setCategories((prev) => prev.map((c) => (c.id === catId ? { ...c, monthly_budget: num } : c)))
    await supabase.from('categories').update({ monthly_budget: num }).eq('id', catId)
  }

  async function handleSetDefaultPaymentMethod(pmName) {
    if (!isPro) return
    setDefaultPaymentMethod(pmName)
    setPaymentMethod(pmName)
    try {
      localStorage.setItem('spesafacile_default_pm', pmName)
    } catch {}
    await supabase.auth.updateUser({ data: { default_payment_method: pmName } })
    showToast(`"${pmName}" impostato come predefinito`)
  }

  async function handleAddPaymentMethod(e) {
    e.preventDefault()
    if (!isPro || !newPayName.trim()) return
    const { data, error } = await supabase
      .from('payment_methods')
      .insert([{ user_id: session.user.id, name: newPayName.trim(), type: newPayType }])
      .select()
    if (!error && data && data[0]) {
      setPaymentMethods((prev) => [...prev, data[0]])
      setPaymentMethod(data[0].name)
      setNewPayName('')
      showToast('Metodo di pagamento aggiunto!')
    } else {
      showToast('Errore o metodo già esistente')
    }
  }

  async function handleDeletePaymentMethod(pm) {
    if (!isPro) return
    if (paymentMethods.length <= 1) {
      showToast('Devi mantenere almeno un metodo di pagamento')
      return
    }
    const { error } = await supabase.from('payment_methods').delete().eq('id', pm.id)
    if (!error) {
      const remaining = paymentMethods.filter((p) => p.id !== pm.id)
      setPaymentMethods(remaining)
      if (paymentMethod === pm.name && remaining[0]) setPaymentMethod(remaining[0].name)
      if (defaultPaymentMethod === pm.name && remaining[0]) {
        handleSetDefaultPaymentMethod(remaining[0].name)
      }
      showToast('Metodo rimosso')
    }
  }

  const availablePaymentMethods = useMemo(() => {
    if (isPro) return paymentMethods
    const base = paymentMethods.filter((pm) => pm.name === 'Carta' || pm.name === 'Contanti')
    return base.length > 0 ? base : DEFAULT_PAYMENT_METHODS
  }, [paymentMethods, isPro])

  // Categories sorted by usage count (most used first)
  const sortedCategoriesByUsage = useMemo(() => {
    const counts = {}
    expenses.forEach((e) => {
      counts[e.category] = (counts[e.category] || 0) + 1
    })
    return [...categories].sort((a, b) => (counts[b.name] || 0) - (counts[a.name] || 0))
  }, [categories, expenses])

  // Top 4 categories for quick insert (always keep selectedCategory visible if outside top 4)
  const visibleInsertCategories = useMemo(() => {
    if (showAllCategories || sortedCategoriesByUsage.length <= 4) {
      return sortedCategoriesByUsage
    }
    const top4 = sortedCategoriesByUsage.slice(0, 4)
    const isSelectedInTop4 = top4.some((c) => c.name === selectedCategory)
    if (isSelectedInTop4 || !selectedCategory) return top4
    const selectedObj = sortedCategoriesByUsage.find((c) => c.name === selectedCategory)
    return selectedObj ? [...top4.slice(0, 3), selectedObj] : top4
  }, [sortedCategoriesByUsage, showAllCategories, selectedCategory])

  // Unique existing macro-categories for quick selection in modal
  const existingMacros = useMemo(() => {
    const set = new Set(['Casa & Vita', 'Trasporti', 'Personale', 'Generale'])
    categories.forEach((c) => {
      if (c.macro_category) set.add(c.macro_category)
    })
    return Array.from(set)
  }, [categories])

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

  const filteredFutureExpenses = useMemo(() => {
    return futureExpenses.filter((e) => {
      const d = new Date(e.expense_date + 'T00:00:00')
      return d.getMonth() === filterMonth && d.getFullYear() === filterYear
    })
  }, [futureExpenses, filterMonth, filterYear])

  const monthTotal = useMemo(
    () => filteredPastExpenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [filteredPastExpenses]
  )

  const monthFutureTotal = useMemo(
    () => filteredFutureExpenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [filteredFutureExpenses]
  )

  const allFutureTotal = useMemo(
    () => futureExpenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [futureExpenses]
  )

  // Breakdown by Payment Method (spent + booked for selected month)
  const paymentSummary = useMemo(() => {
    const map = {}
    availablePaymentMethods.forEach((pm) => {
      map[pm.name] = { name: pm.name, type: pm.type, spent: 0, booked: 0 }
    })
    filteredPastExpenses.forEach((e) => {
      if (!map[e.payment_method]) map[e.payment_method] = { name: e.payment_method, type: 'card', spent: 0, booked: 0 }
      map[e.payment_method].spent += Number(e.amount)
    })
    filteredFutureExpenses.forEach((e) => {
      if (!map[e.payment_method]) map[e.payment_method] = { name: e.payment_method, type: 'card', spent: 0, booked: 0 }
      map[e.payment_method].booked += Number(e.amount)
    })
    return Object.values(map)
  }, [availablePaymentMethods, filteredPastExpenses, filteredFutureExpenses])

  // Breakdown by Category (spent + booked for selected month)
  const categorySummary = useMemo(() => {
    const spentMap = {}
    const bookedMap = {}
    filteredPastExpenses.forEach((e) => {
      spentMap[e.category] = (spentMap[e.category] || 0) + Number(e.amount)
    })
    filteredFutureExpenses.forEach((e) => {
      bookedMap[e.category] = (bookedMap[e.category] || 0) + Number(e.amount)
    })
    return categories.map((c) => ({
      ...c,
      spent: spentMap[c.name] || 0,
      booked: bookedMap[c.name] || 0,
    }))
  }, [filteredPastExpenses, filteredFutureExpenses, categories])

  // Breakdown by Macro-Category (Pro)
  const macroSummary = useMemo(() => {
    const groups = {}
    categorySummary.forEach((c) => {
      const m = c.macro_category || 'Generale'
      if (!groups[m]) groups[m] = { name: m, spent: 0, booked: 0, categories: [] }
      groups[m].spent += c.spent
      groups[m].booked += c.booked
      groups[m].categories.push(c)
    })
    return Object.values(groups)
  }, [categorySummary])

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-6 text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Configurazione richiesta</h1>
          <p className="text-sm text-slate-600">
            Imposta le variabili d&apos;ambiente <code>VITE_SUPABASE_URL</code> e{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> su Cloudflare per attivare SpesaFacile.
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

          {/* SSO Buttons */}
          {authMode !== 'reset' && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleOAuthLogin('google')}
                className="w-full py-2.5 px-4 border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 flex items-center justify-center gap-2.5 transition"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Continua con Google
              </button>
              <button
                type="button"
                onClick={() => handleOAuthLogin('apple')}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2.5 transition"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                </svg>
                Continua con Apple
              </button>
              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-slate-400">oppure con email</span>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  autoComplete="email"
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
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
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
    { id: 'abbonamento', label: 'Account', icon: Crown },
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
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-bold text-slate-900 leading-tight">SpesaFacile</h1>
                {isPro && (
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-md">
                    PRO
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate">{session.user.email}</p>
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
                  {item.label === 'Account' ? 'Account & Piano' : item.label}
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
          {isPro && (
            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-md">
              PRO
            </span>
          )}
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

                {/* Categorie: solo le 4 più usate + Mostra tutte */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">
                      {showAllCategories ? 'Tutte le categorie' : 'Categorie più usate'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowManageCatsModal(true)}
                        className="text-xs text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Gestisci
                      </button>
                      <button
                        type="button"
                        onClick={openNewCatModal}
                        className="text-xs text-blue-600 font-semibold flex items-center gap-1 hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" /> Nuova
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {visibleInsertCategories.map((c) => {
                      const active = selectedCategory === c.name
                      const iconName = resolveIconName(c)
                      const color = c.color || '#3b82f6'
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCategory(c.name)}
                          className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 text-slate-900 shadow-sm ring-1 ring-blue-600/20'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition"
                            style={{
                              backgroundColor: active ? color : `${color}18`,
                              color: active ? '#ffffff' : color,
                            }}
                          >
                            <CategoryIcon name={iconName} className="w-5 h-5" />
                          </span>
                          <span className="font-semibold text-sm truncate">{c.name}</span>
                        </button>
                      )
                    })}
                  </div>

                  {sortedCategoriesByUsage.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setShowAllCategories((prev) => !prev)}
                      className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-blue-600 bg-white border border-slate-200 rounded-xl flex items-center justify-center gap-1.5 transition"
                    >
                      {showAllCategories ? (
                        <>
                          <ChevronUp className="w-4 h-4" /> Mostra solo le 4 più usate
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" /> Mostra tutte ({sortedCategoriesByUsage.length})
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Metodo di pagamento */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-700">Metodo di pagamento</span>
                    {isPro ? (
                      <button
                        type="button"
                        onClick={() => setShowPayModal(true)}
                        className="text-xs text-blue-600 font-semibold flex items-center gap-1 hover:underline"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Gestisci & Predefinito
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('abbonamento')}
                        className="text-xs text-amber-600 font-semibold flex items-center gap-1 hover:underline"
                      >
                        <Lock className="w-3 h-3" /> Personalizza (Pro)
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {availablePaymentMethods.map((pm) => {
                      const active = paymentMethod === pm.name
                      return (
                        <button
                          key={pm.name}
                          type="button"
                          onClick={() => setPaymentMethod(pm.name)}
                          className={`py-3 px-3 rounded-2xl border font-semibold text-sm flex items-center justify-center gap-2 transition ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {pm.type === 'cash' ? (
                            <Banknote className="w-4 h-4 shrink-0" />
                          ) : pm.type === 'digital' ? (
                            <Wallet className="w-4 h-4 shrink-0" />
                          ) : (
                            <CreditCard className="w-4 h-4 shrink-0" />
                          )}
                          <span className="truncate">{pm.name}</span>
                        </button>
                      )
                    })}
                  </div>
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
                      {availablePaymentMethods.map((pm) => (
                        <option key={pm.name} value={pm.name}>{pm.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                  {filteredPastExpenses.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-400">
                      Nessuna spesa registrata in questo periodo.
                    </p>
                  ) : (
                    filteredPastExpenses.map((exp) => {
                      const catObj = categories.find((c) => c.name === exp.category)
                      const color = catObj?.color || '#64748b'
                      return (
                        <div key={exp.id} className="p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${color}18`, color }}
                            >
                              <CategoryIcon name={resolveIconName(catObj)} className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 text-sm truncate">{exp.category}</div>
                              <div className="text-xs text-slate-500 truncate">
                                {exp.expense_date} • {exp.payment_method}
                                {exp.note ? ` • ${exp.note}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-bold text-slate-900 mr-1.5">{formatCurrency(exp.amount)}</span>
                            <button
                              onClick={() => openEditExpenseModal(exp)}
                              className="text-slate-400 hover:text-blue-600 transition p-1.5 rounded-lg hover:bg-blue-50"
                              title="Modifica spesa o categoria"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="text-slate-300 hover:text-red-500 transition p-1.5 rounded-lg hover:bg-red-50"
                              title="Elimina"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })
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

                {/* KPI Principali */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-blue-600 text-white rounded-3xl p-6 shadow-sm">
                    <p className="text-blue-100 text-xs font-semibold uppercase">Speso nel mese</p>
                    <p className="text-3xl font-bold mt-1">{formatCurrency(monthTotal)}</p>
                  </div>
                  <div className="bg-white rounded-3xl p-6 border border-slate-200">
                    <p className="text-slate-400 text-xs font-semibold uppercase">Impegni futuri nel mese</p>
                    <p className="text-3xl font-bold text-slate-900 mt-1">{formatCurrency(monthFutureTotal)}</p>
                    {allFutureTotal > monthFutureTotal && (
                      <p className="text-xs text-slate-400 mt-1">
                        Totale impegni futuri complessivi: {formatCurrency(allFutureTotal)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Riepilogo per Tipologia di Pagamento (GRATIS PER TUTTI) */}
                <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">Per Metodo di Pagamento</h3>
                    {isPro && (
                      <button
                        onClick={() => setShowPayModal(true)}
                        className="text-xs text-blue-600 font-semibold hover:underline"
                      >
                        Gestisci metodi
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {paymentSummary.map((pm) => (
                      <div
                        key={pm.name}
                        className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700">
                            {pm.type === 'cash' ? (
                              <Banknote className="w-4 h-4" />
                            ) : pm.type === 'digital' ? (
                              <Wallet className="w-4 h-4" />
                            ) : (
                              <CreditCard className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                              {pm.name}
                              {isPro && defaultPaymentMethod === pm.name && (
                                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" title="Predefinito" />
                              )}
                            </div>
                            <div className="text-xs text-amber-600 font-medium">
                              In arrivo: {formatCurrency(pm.booked)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">{formatCurrency(pm.spent)}</div>
                          <div className="text-[11px] text-slate-400">speso</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Riepilogo Macro-Categorie (PRO) */}
                {isPro ? (
                  <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 flex items-center gap-2">
                        <FolderTree className="w-4 h-4 text-blue-600" />
                        Riepilogo Macro-Categorie
                      </h3>
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        PRO
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {macroSummary.map((m) => (
                        <div key={m.name} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                          <div className="text-xs font-semibold text-slate-500 uppercase">{m.name}</div>
                          <div className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(m.spent)}</div>
                          {m.booked > 0 && (
                            <div className="text-xs text-amber-600 font-medium mt-0.5">
                              + {formatCurrency(m.booked)} prenotati
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900 text-white rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                        <FolderTree className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm">Macro-Categorie & Budget</div>
                        <div className="text-xs text-slate-300">
                          Raggruppa le categorie e imposta limiti di spesa con il piano Pro.
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab('abbonamento')}
                      className="px-4 py-2 bg-amber-400 text-slate-950 font-bold text-xs rounded-xl hover:bg-amber-300 transition"
                    >
                      Scopri Pro
                    </button>
                  </div>
                )}

                {/* Spese e Prenotati per Categoria */}
                <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">Dettaglio per Categoria</h3>
                    <button
                      onClick={() => setShowManageCatsModal(true)}
                      className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Personalizza categorie
                    </button>
                  </div>

                  <div className="space-y-4">
                    {categorySummary.map((cat) => {
                      const totalProjected = cat.spent + cat.booked
                      const spentPct =
                        isPro && cat.monthly_budget > 0
                          ? Math.min(100, (cat.spent / cat.monthly_budget) * 100)
                          : 0
                      const bookedPct =
                        isPro && cat.monthly_budget > 0
                          ? Math.min(100 - spentPct, (cat.booked / cat.monthly_budget) * 100)
                          : 0
                      const over = isPro && cat.monthly_budget > 0 && totalProjected > cat.monthly_budget
                      const color = cat.color || '#3b82f6'

                      return (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${color}18`, color }}
                              >
                                <CategoryIcon name={resolveIconName(cat)} className="w-4 h-4" />
                              </span>
                              <div>
                                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                                  {cat.name}
                                  <button
                                    onClick={() => openEditCatModal(cat)}
                                    className="text-slate-300 hover:text-blue-600"
                                    title="Modifica icona, colore o nome"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                {isPro && cat.macro_category && (
                                  <div className="text-[11px] text-slate-400">{cat.macro_category}</div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                <span className={over ? 'font-bold text-red-600' : 'font-semibold text-slate-900'}>
                                  {formatCurrency(cat.spent)}
                                </span>
                                {cat.booked > 0 && (
                                  <span className="ml-1.5 text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">
                                    +{formatCurrency(cat.booked)} prenotati
                                  </span>
                                )}
                              </div>

                              {isPro ? (
                                <div className="flex items-center gap-1">
                                  <span className="text-slate-400 text-xs">/</span>
                                  <input
                                    type="number"
                                    value={cat.monthly_budget}
                                    onChange={(e) => handleUpdateBudget(cat.id, e.target.value)}
                                    className="w-20 text-right text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-600"
                                    title="Budget mensile (€)"
                                  />
                                </div>
                              ) : (
                                <button
                                  onClick={() => setActiveTab('abbonamento')}
                                  className="text-[11px] text-slate-400 hover:text-amber-600 flex items-center gap-1 border border-slate-200 rounded-lg px-2 py-1"
                                  title="Imposta budget (Pro)"
                                >
                                  <Lock className="w-3 h-3" /> Budget
                                </button>
                              )}
                            </div>
                          </div>

                          {isPro && cat.monthly_budget > 0 && (
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: `${spentPct}%`,
                                  backgroundColor: over ? '#ef4444' : color,
                                }}
                              />
                              {bookedPct > 0 && (
                                <div
                                  className="h-full bg-amber-400/70 transition-all"
                                  style={{ width: `${bookedPct}%` }}
                                  title="Spese prenotate"
                                />
                              )}
                            </div>
                          )}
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
                  <span className="text-sm font-bold text-blue-600">Totale: {formatCurrency(allFutureTotal)}</span>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                  {futureExpenses.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-400">
                      Nessuna spesa futura programmata. Puoi aggiungerla dalla scheda Inserisci.
                    </p>
                  ) : (
                    futureExpenses.map((exp) => {
                      const catObj = categories.find((c) => c.name === exp.category)
                      const color = catObj?.color || '#64748b'
                      return (
                        <div key={exp.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${color}18`, color }}
                            >
                              <CategoryIcon name={resolveIconName(catObj)} className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                                <span className="truncate">{exp.category}</span>
                                {exp.is_recurring && (
                                  <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full shrink-0">
                                    Ricorrente
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500">
                                Scadenza: {exp.expense_date} • {exp.payment_method}
                                {exp.note ? ` • ${exp.note}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 mr-2">{formatCurrency(exp.amount)}</span>
                            <button
                              onClick={() => handleMarkAsPaid(exp)}
                              className="text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-3 py-1.5 rounded-lg font-semibold"
                            >
                              Segna pagata
                            </button>
                            <button
                              onClick={() => openEditExpenseModal(exp)}
                              className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50"
                              title="Modifica spesa o categoria"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="text-slate-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50"
                              title="Elimina"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: ACCOUNT & ABBONAMENTO */}
            {activeTab === 'abbonamento' && (
              <div className="max-w-2xl mx-auto space-y-6">
                {/* Simulatore Piano Pro per Test */}
                <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-6 h-6 text-amber-600 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900 text-sm">Modalità Test: Simula Piano Pro</div>
                      <div className="text-xs text-slate-600">
                        Attiva o disattiva per provare l&apos;app come utente Free o Pro.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={togglePro}
                    className={`px-4 py-2 rounded-xl font-bold text-xs transition ${
                      isPro
                        ? 'bg-slate-900 text-white'
                        : 'bg-amber-500 text-white hover:bg-amber-600'
                    }`}
                  >
                    {isPro ? 'Torna a Piano Base' : 'Attiva Simulazione Pro'}
                  </button>
                </div>

                {/* Piano Attuale */}
                <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
                  <div>
                    <span
                      className={`text-xs font-semibold uppercase px-2.5 py-1 rounded-full ${
                        isPro ? 'text-amber-700 bg-amber-100' : 'text-emerald-600 bg-emerald-50'
                      }`}
                    >
                      Piano Attivo
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 mt-2">
                      {isPro ? 'SpesaFacile Pro' : 'Piano Gratuito'}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {isPro
                        ? 'Hai accesso a budget mensili, metodi di pagamento personalizzati (con predefinito) e macro-categorie.'
                        : 'Inserimento illimitato, cruscotto con spese prenotate e riepilogo per metodo di pagamento inclusi gratis.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => setShowManageCatsModal(true)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Personalizza Categorie
                    </button>
                    {isPro && (
                      <button
                        onClick={() => setShowPayModal(true)}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Metodi di Pagamento
                      </button>
                    )}
                  </div>
                </div>

                {/* Cambio Password */}
                <form
                  onSubmit={handleUpdatePassword}
                  className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-slate-900">Sicurezza e Cambio Password</h3>
                  </div>
                  <p className="text-xs text-slate-500">Account: {session.user.email}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nuova password (min. 6 caratteri)"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Conferma nuova password"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={updatingPwd}
                    className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition disabled:opacity-60"
                  >
                    {updatingPwd ? 'Aggiornamento...' : 'Aggiorna Password'}
                  </button>
                </form>

                {/* Vantaggi Pro */}
                <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-3xl p-6 space-y-4 shadow-lg">
                  <div className="flex items-center gap-2 text-amber-400">
                    <Crown className="w-5 h-5" />
                    <span className="text-xs font-bold uppercase tracking-wider">Add-on SpesaFacile Pro</span>
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-200">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Budget mensili personalizzati con avvisi di sforamento
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Metodi di pagamento personalizzati + scelta del predefinito
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Macro-categorie per raggruppare e analizzare i costi
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Esportazione Excel/PDF e Scanner scontrini AI (in arrivo)
                    </li>
                  </ul>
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

      {/* Modal Gestione Completa Categorie */}
      {showManageCatsModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Personalizza Categorie</h3>
              <button type="button" onClick={() => setShowManageCatsModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Modifica nome, icona, colore {isPro ? 'e macro-categoria' : ''} oppure crea nuove voci.
            </p>
            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              {categories.map((cat) => {
                const color = cat.color || '#3b82f6'
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${color}18`, color }}
                      >
                        <CategoryIcon name={resolveIconName(cat)} className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-800 truncate">{cat.name}</div>
                        {isPro && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {cat.macro_category || 'Generale'}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCatModal(cat)}
                        className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                        title="Modifica"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                        title="Elimina"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            <button
              type="button"
              onClick={openNewCatModal}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Nuova Categoria
            </button>
          </div>
        </div>
      )}

      {/* Modal Crea / Modifica Categoria */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingCat ? 'Modifica Categoria' : 'Nuova Categoria'}
              </h3>
              <button type="button" onClick={() => setShowCatModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Nome categoria</label>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Es. Animali, Sport, Abbonamenti..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Colore</label>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {COLOR_OPTIONS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setCatColor(col)}
                    className={`w-7 h-7 rounded-full transition ${
                      catColor === col ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Scegli un&apos;icona</label>
              <div className="grid grid-cols-5 gap-2 mt-1.5">
                {ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCatIcon(opt.id)}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition ${
                      catIcon === opt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <CategoryIcon name={opt.id} className="w-4 h-4" />
                    <span className="text-[10px] truncate w-full text-center">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {isPro && (
              <>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Macro-categoria (Pro)</label>
                  <input
                    type="text"
                    value={catMacro}
                    onChange={(e) => setCatMacro(e.target.value)}
                    placeholder="Es. Casa & Vita, Trasporti, Personale..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {existingMacros.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCatMacro(m)}
                        className={`text-[11px] px-2.5 py-1 rounded-lg border transition ${
                          catMacro === m
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Budget mensile € (Pro)</label>
                  <input
                    type="number"
                    value={catBudget}
                    onChange={(e) => setCatBudget(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm"
            >
              {editingCat ? 'Salva modifiche' : 'Aggiungi Categoria'}
            </button>
          </form>
        </div>
      )}

      {/* Modal Modifica Spesa (da Lista e Future) */}
      {editingExpense && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSaveEditExpense}
            className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Modifica Spesa</h3>
              <button type="button" onClick={() => setEditingExpense(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Importo (€)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editExpAmount}
                  onChange={(e) => setEditExpAmount(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm mt-1 font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Data</label>
                <input
                  type="date"
                  required
                  value={editExpDate}
                  onChange={(e) => setEditExpDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Categoria</label>
              <div className="grid grid-cols-2 gap-2 mt-1.5 max-h-44 overflow-y-auto pr-1">
                {categories.map((c) => {
                  const active = editExpCategory === c.name
                  const color = c.color || '#3b82f6'
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditExpCategory(c.name)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${color}18`, color }}
                      >
                        <CategoryIcon name={resolveIconName(c)} className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate">{c.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Metodo di pagamento</label>
              <select
                value={editExpPayment}
                onChange={(e) => setEditExpPayment(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm mt-1 bg-white"
              >
                {availablePaymentMethods.map((pm) => (
                  <option key={pm.name} value={pm.name}>{pm.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Nota</label>
              <input
                type="text"
                value={editExpNote}
                onChange={(e) => setEditExpNote(e.target.value)}
                placeholder="Nota facoltativa..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm mt-1"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editExpFuture}
                  onChange={(e) => setEditExpFuture(e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4"
                />
                Spesa futura
              </label>
              {editExpFuture && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={editExpRecurring}
                    onChange={(e) => setEditExpRecurring(e.target.checked)}
                    className="rounded text-blue-600 w-4 h-4"
                  />
                  Ricorrente
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={savingEditExp}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm disabled:opacity-60"
            >
              {savingEditExp ? 'Salvataggio...' : 'Salva modifiche'}
            </button>
          </form>
        </div>
      )}

      {/* Modal Metodi di Pagamento (Pro) + Predefinito */}
      {showPayModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">I tuoi Metodi di Pagamento</h3>
              <button type="button" onClick={() => setShowPayModal(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Clicca sulla stella per impostare il metodo selezionato di default quando inserisci una spesa.
            </p>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {paymentMethods.map((pm) => {
                const isDef = defaultPaymentMethod === pm.name
                return (
                  <div
                    key={pm.id || pm.name}
                    className={`flex items-center justify-between p-3 rounded-xl border text-sm ${
                      isDef ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSetDefaultPaymentMethod(pm.name)}
                        className="p-1"
                        title={isDef ? 'Metodo predefinito' : 'Imposta come predefinito'}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            isDef ? 'text-amber-500 fill-amber-500' : 'text-slate-300 hover:text-amber-400'
                          }`}
                        />
                      </button>
                      <span className="font-medium text-slate-800">{pm.name}</span>
                      {isDef && (
                        <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-md">
                          Default
                        </span>
                      )}
                    </div>
                    {pm.id && (
                      <button
                        onClick={() => handleDeletePaymentMethod(pm)}
                        className="text-slate-400 hover:text-red-500 p-1"
                        title="Elimina"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            <form onSubmit={handleAddPaymentMethod} className="space-y-3 pt-2 border-t border-slate-100">
              <input
                type="text"
                required
                value={newPayName}
                onChange={(e) => setNewPayName(e.target.value)}
                placeholder="Es. Satispay, Carta Fineco, Buoni Pasto..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={newPayType}
                onChange={(e) => setNewPayType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="card">Carta / Bancomat</option>
                <option value="digital">Digitale / Wallet (Satispay, PayPal...)</option>
                <option value="cash">Contanti</option>
              </select>
              <button
                type="submit"
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm"
              >
                Aggiungi Metodo
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
