<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { isRequestLogged, logBrowserAction, logFrontendState } from './utils/requestLogger'

// Segédfüggvény dátumokhoz (ÉÉÉÉ-HH-NN)
const formatDateISO = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const addDaysISO = (baseDate, days) => {
  const dt = new Date(baseDate)
  dt.setDate(dt.getDate() + days)
  return formatDateISO(dt)
}

const enumerateStayDates = (startISO, endISO, maxDays = 10) => {
  if (!startISO || !endISO || startISO >= endISO) return []
  const dates = []
  const [sy, sm, sd] = startISO.split('-').map(Number)
  const [ey, em, ed] = endISO.split('-').map(Number)
  const cursor = new Date(Date.UTC(sy, sm - 1, sd))
  const endUtc = new Date(Date.UTC(ey, em - 1, ed))
  while (cursor <= endUtc && dates.length < maxDays) {
    const y = cursor.getUTCFullYear()
    const m = String(cursor.getUTCMonth() + 1).padStart(2, '0')
    const d = String(cursor.getUTCDate()).padStart(2, '0')
    dates.push(`${y}-${m}-${d}`)
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

const todayISO = formatDateISO(new Date())
const tomorrowISO = addDaysISO(new Date(), 1)
const inThreeDaysISO = addDaysISO(new Date(), 3)

// Hitelesítési állapotok (adatbázisban tárolt Bearer tokennel)
const currentUser = ref(null)
const authToken = ref('')
const showAuthModal = ref(false)
const authMode = ref('login') // 'login' vagy 'register'

// Űrlap adatok (Auth)
const loginForm = ref({ email: '', jelszo: '' })
const registerForm = ref({ nev: '', email: '', jelszo: '' })
const authError = ref('')
const authSuccess = ref('')
const authLoading = ref(false)

// Panzió adatok (karcsú publikus DTO-k)
const szobak = ref([])
const felszerelesek = ref([])
const etelek = ref([])
const etlapFilter = ref('') // '' | 'reggeli' | 'ebed' | 'vacsora'
const loadingData = ref(true)
const loadingEtelek = ref(true)
const bookingNotice = ref('')

// Dátum + vendégszám szerinti szobakereső
const searchDates = ref({
  erkezes: tomorrowISO,
  tavozas: inThreeDaysISO,
  vendegek_szama: 2,
})
const dateSearchError = ref('')
const dateFilterActive = ref(false)

// Foglalási modal és egyszerűsített étkezés-választó (reggeli / ebéd / vacsora)
const showBookingModal = ref(false)
const selectedRoom = ref(null)
const bookingForm = ref({
  erkezes_datum: tomorrowISO,
  tavozas_datum: inThreeDaysISO,
  vendegek_szama: 2,
})
// Kulcs: `${datum}|${etel_id}` -> darabszám (0..10)
const mealQuantities = ref({})
const mealDietaryNote = ref('')
const bookingError = ref('')
const bookingSuccess = ref('')
const bookingSubmitting = ref(false)

// Felhasználó foglalásai
const bookings = ref([])
const loadingBookings = ref(false)

// Konyhás pult állapotok (csak konyhás + admin)
const kitchenDate = ref(todayISO)
const kitchenSummary = ref(null)
const loadingKitchen = ref(false)
const kitchenError = ref('')

// Takarítói pult állapotok (csak takarító + admin, 5 szobaállapot)
const cleaningFilter = ref('') // '' | 'takaritando' | 'vendeg_elment' | 'takaritast_ker' | 'takaritas_alatt' | 'foglalt' | 'szabad'
const cleaningOverview = ref(null)
const loadingCleaning = ref(false)
const cleaningError = ref('')

// Admin pult állapotok (szobakezelés felszerelés ID-kkal, szerepkörök, kimutatások)
const adminUsers = ref([])
const adminReport = ref(null)
const loadingAdmin = ref(false)
const adminError = ref('')
const adminRoomSuccess = ref('')
const editingRoomId = ref(null)
const adminRoomForm = ref({
  szobaszam: '',
  ferohely: 2,
  ar_per_ej: 22000,
  leiras: '',
  allapot: 'szabad',
  felszereles_idk: [],
})

// Szerepkör segédek
const isAdmin = computed(() => currentUser.value?.szerepkor === 'admin')
const isKitchen = computed(() => currentUser.value?.szerepkor === 'konyhas')
const isCleaner = computed(() => currentUser.value?.szerepkor === 'takarito')
const isKitchenOrAdmin = computed(() => isKitchen.value || isAdmin.value)
const isCleanerOrAdmin = computed(() => isCleaner.value || isAdmin.value)
const canBook = computed(
  () => !currentUser.value || currentUser.value.szerepkor === 'vendeg' || isAdmin.value,
)

// Szűrt étlap és kategóriákra bontott ételek
const filteredEtelek = computed(() => {
  if (!etlapFilter.value) return etelek.value
  return etelek.value.filter((item) => item.kategoria === etlapFilter.value)
})

const bookingStayDates = computed(() =>
  enumerateStayDates(bookingForm.value.erkezes_datum, bookingForm.value.tavozas_datum),
)

const mealsByCategory = computed(() => ({
  reggeli: etelek.value.filter((e) => e.kategoria === 'reggeli'),
  ebed: etelek.value.filter((e) => e.kategoria === 'ebed'),
  vacsora: etelek.value.filter((e) => e.kategoria === 'vacsora'),
}))

// Hitelesítési fejléc összeállítása kizárólag az adatbázisban ellenőrzött Bearer tokennel
const getAuthHeaders = (extra = {}) => {
  const headers = { ...extra }
  if (authToken.value) {
    headers.Authorization = `Bearer ${authToken.value}`
  }
  return headers
}

// API alap URL (helyben Vite proxy -> localhost:3000, code-server proxy alatt /proxy/3000/api)
const API_URL =
  import.meta.env.VITE_API_URL ||
  (window.location.pathname.startsWith('/absproxy/') || window.location.pathname.startsWith('/proxy/')
    ? '/proxy/3000/api'
    : '/api')

const clearSessionStorage = () => {
  currentUser.value = null
  authToken.value = ''
  bookings.value = []
  kitchenSummary.value = null
  cleaningOverview.value = null
  adminUsers.value = []
  adminReport.value = null
  localStorage.removeItem('petofi_user')
  localStorage.removeItem('petofi_token')
}

// Szerepkör-függő adatok betöltése bejelentkezett felhasználónak
const loadRoleSpecificData = async () => {
  if (!currentUser.value || !authToken.value) return
  const tasks = []
  if (currentUser.value.szerepkor === 'vendeg' || currentUser.value.szerepkor === 'admin') {
    tasks.push(loadBookings())
  }
  if (isKitchenOrAdmin.value) {
    tasks.push(loadKitchenData())
  }
  if (isCleanerOrAdmin.value) {
    tasks.push(loadCleaningData())
  }
  if (isAdmin.value) {
    tasks.push(loadAdminData())
  }
  await Promise.all(tasks)
}

// Mentett token ellenőrzése az adatbázisban (GET /api/auth/me) induláskor
onMounted(async () => {
  const savedToken = localStorage.getItem('petofi_token')
  if (savedToken) {
    authToken.value = savedToken
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
      if (meRes.ok) {
        const meData = await meRes.json()
        currentUser.value = meData.user
        localStorage.setItem('petofi_user', JSON.stringify(meData.user))
        logFrontendState(
          'AUTH',
          `Adatbázis token hitelesítve: ${meData.user.nev} (${meData.user.szerepkor})`,
          'info',
          { icon: '👤' },
        )
      } else {
        clearSessionStorage()
      }
    } catch (e) {
      clearSessionStorage()
    }
  } else {
    localStorage.removeItem('petofi_user')
  }

  await Promise.all([loadRoomsAndAmenities(), loadEtelek()])
  if (currentUser.value) {
    await loadRoleSpecificData()
  }
})

// Szobák (+ felszerelés törzsadatok) lekérdezése dátum és vendégszám szűrővel
const loadRoomsAndAmenities = async (withFilter = false, triggeredByUser = false) => {
  loadingData.value = true
  dateSearchError.value = ''
  if (triggeredByUser) {
    if (withFilter) {
      logBrowserAction(
        'KERESÉS',
        `Szabad szobák keresése (${searchDates.value.erkezes} – ${searchDates.value.tavozas}, ${searchDates.value.vendegek_szama} fő)`,
      )
    } else {
      logBrowserAction('KERESÉS', 'Keresési szűrő törlése')
    }
  }
  try {
    let szobaUrl = `${API_URL}/szobak`
    if (withFilter) {
      if (!searchDates.value.erkezes || !searchDates.value.tavozas) {
        dateSearchError.value = 'Kérjük, add meg az érkezés és a távozás pontos dátumát!'
        loadingData.value = false
        return
      }
      if (searchDates.value.erkezes >= searchDates.value.tavozas) {
        dateSearchError.value = 'A távozás dátumának későbbre kell esnie az érkezés dátumánál!'
        logFrontendState('VALID', dateSearchError.value, 'warn')
        loadingData.value = false
        return
      }
      const guests = Number(searchDates.value.vendegek_szama) || 1
      if (guests < 1) {
        dateSearchError.value = 'A vendégek száma legalább 1 fő kell legyen!'
        loadingData.value = false
        return
      }
      const params = new URLSearchParams({
        erkezes: searchDates.value.erkezes,
        tavozas: searchDates.value.tavozas,
        vendegek_szama: String(guests),
      })
      szobaUrl = `${API_URL}/szobak?${params.toString()}`
      dateFilterActive.value = true
    } else {
      dateFilterActive.value = false
    }

    const [szobaRes, felszRes] = await Promise.all([
      fetch(szobaUrl),
      fetch(`${API_URL}/felszerelesek`),
    ])

    if (szobaRes.ok) {
      szobak.value = await szobaRes.json()
    } else {
      const errData = await szobaRes.json().catch(() => ({}))
      dateSearchError.value = errData.message || 'Nem sikerült lekérni a szobákat.'
    }
    if (felszRes.ok) {
      felszerelesek.value = await felszRes.json()
    }
  } catch (err) {
    if (!isRequestLogged(err)) {
      console.warn('Backend még nem elérhető vagy hiba:', err)
    }
  } finally {
    loadingData.value = false
  }
}

// Egyszerűsített étlap lekérdezése (reggeli / ebéd / vacsora)
const loadEtelek = async () => {
  loadingEtelek.value = true
  try {
    const res = await fetch(`${API_URL}/etelek`)
    if (res.ok) {
      etelek.value = await res.json()
    }
  } catch (err) {
    if (!isRequestLogged(err)) {
      console.warn('Étlap lekérdezési hiba:', err)
    }
  } finally {
    loadingEtelek.value = false
  }
}

const setEtlapFilter = (kat) => {
  etlapFilter.value = kat
  logBrowserAction('ÉTLAP', `Étlap kategória szűrés: ${kat || 'összes'}`)
}

// Foglalások lekérdezése (admin mindent lát, vendég a sajátjait)
const loadBookings = async () => {
  if (
    !currentUser.value ||
    (currentUser.value.szerepkor !== 'vendeg' && currentUser.value.szerepkor !== 'admin')
  ) {
    bookings.value = []
    return
  }
  loadingBookings.value = true
  try {
    const url =
      currentUser.value.szerepkor === 'admin'
        ? `${API_URL}/foglalasok`
        : `${API_URL}/foglalasok?felhasznalo_id=${currentUser.value.id}`
    const res = await fetch(url, { headers: getAuthHeaders() })
    if (res.ok) {
      bookings.value = await res.json()
    }
  } catch (err) {
    if (!isRequestLogged(err)) {
      console.warn('Foglalások lekérdezési hiba:', err)
    }
  } finally {
    loadingBookings.value = false
  }
}

// Konyhás pult: napi étel- és szobaösszesítő lekérdezése
const loadKitchenData = async (triggeredByUser = false) => {
  if (!isKitchenOrAdmin.value) return
  if (triggeredByUser) {
    logBrowserAction('KONYHA', `Konyhai rendelések lekérdezése dátumra: ${kitchenDate.value}`)
  }
  loadingKitchen.value = true
  kitchenError.value = ''
  try {
    const res = await fetch(
      `${API_URL}/konyha/szobak-szerint?datum=${encodeURIComponent(kitchenDate.value)}`,
      { headers: getAuthHeaders() },
    )
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült lekérni a konyhai rendeléseket.')
    }
    kitchenSummary.value = data
  } catch (err) {
    kitchenError.value = err.message
  } finally {
    loadingKitchen.value = false
  }
}

// Konyhás pult: ételrendelés állapotának módosítása PUT kéréssel (leadva / keszuloben / elkeszult / kiadva)
const updateMealStatus = async (rendelesId, statusz) => {
  logBrowserAction('KONYHA', `Ételrendelés (#${rendelesId}) állapot váltása -> ${statusz}`)
  kitchenError.value = ''
  try {
    const res = await fetch(`${API_URL}/konyha/rendelesek/${rendelesId}/statusz`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ statusz }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült frissíteni az étel állapotát.')
    }
    logFrontendState('KONYHA', `Ételrendelés (#${rendelesId}) állapota: ${statusz}`, 'success')
    await Promise.all([loadKitchenData(), canBook.value ? loadBookings() : Promise.resolve()])
  } catch (err) {
    kitchenError.value = err.message
  }
}

// Takarítói pult: 5 szobaállapot áttekintése
const loadCleaningData = async (triggeredByUser = false) => {
  if (!isCleanerOrAdmin.value) return
  if (triggeredByUser) {
    logBrowserAction('TAKARÍTÁS', `Takarítási áttekintő frissítése (${cleaningFilter.value || 'összes'})`)
  }
  loadingCleaning.value = true
  cleaningError.value = ''
  try {
    if (cleaningFilter.value === 'takaritando') {
      const [allRes, prioRes] = await Promise.all([
        fetch(`${API_URL}/takaritas/szobak`, { headers: getAuthHeaders() }),
        fetch(`${API_URL}/takaritas/takaritando`, { headers: getAuthHeaders() }),
      ])
      const allData = await allRes.json().catch(() => ({}))
      const prioData = await prioRes.json().catch(() => ({}))
      if (!prioRes.ok) {
        throw new Error(prioData.message || 'Nem sikerült lekérni a takarítandó szobákat.')
      }
      cleaningOverview.value = {
        osszesito: allData.osszesito || null,
        szobak: prioData.szobak || [],
      }
    } else {
      const url = cleaningFilter.value
        ? `${API_URL}/takaritas/szobak?allapot=${encodeURIComponent(cleaningFilter.value)}`
        : `${API_URL}/takaritas/szobak`
      const res = await fetch(url, { headers: getAuthHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.message || 'Nem sikerült lekérni a takarítási adatokat.')
      }
      cleaningOverview.value = data
    }
  } catch (err) {
    cleaningError.value = err.message
  } finally {
    loadingCleaning.value = false
  }
}

// Takarítói pult: szoba állapotának módosítása PUT kéréssel
const changeCleaningState = async (szoba, ujAllapot) => {
  logBrowserAction('TAKARÍTÁS', `${szoba.szobaszam}. szoba állapot váltása -> ${ujAllapot}`)
  cleaningError.value = ''
  try {
    const res = await fetch(`${API_URL}/takaritas/szobak/${szoba.id}/allapot`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ allapot: ujAllapot }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült módosítani a szoba állapotát.')
    }
    logFrontendState('TAKARÍTÁS', data.message || 'Szobaállapot frissítve', 'success')
    await Promise.all([loadCleaningData(), canBook.value ? loadBookings() : Promise.resolve()])
  } catch (err) {
    cleaningError.value = err.message
  }
}

// Vendég / Admin jelzése a szoba állapotáról (takaritast_ker | vendeg_elment)
const signalGuestRoomState = async (booking, ujAllapot) => {
  logBrowserAction('FOGLALÁS', `${booking.szobaszam}. szoba jelzés küldése -> ${ujAllapot}`)
  try {
    const res = await fetch(`${API_URL}/foglalasok/${booking.id}/szoba-allapot`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ allapot: ujAllapot }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült rögzíteni a szobajelzést.')
    }
    bookingNotice.value = data.message || 'Szobaállapot-jelzés rögzítve!'
    setTimeout(() => {
      bookingNotice.value = ''
    }, 4000)
    await Promise.all([
      loadBookings(),
      isCleanerOrAdmin.value ? loadCleaningData() : Promise.resolve(),
    ])
  } catch (err) {
    bookingNotice.value = err.message
    setTimeout(() => {
      bookingNotice.value = ''
    }, 4000)
  }
}

// Admin pult: felhasználók és kimutatások lekérdezése
const loadAdminData = async () => {
  if (!isAdmin.value) return
  loadingAdmin.value = true
  adminError.value = ''
  try {
    const [usersRes, repRes] = await Promise.all([
      fetch(`${API_URL}/felhasznalok`, { headers: getAuthHeaders() }),
      fetch(`${API_URL}/kimutatasok`, { headers: getAuthHeaders() }),
    ])
    if (usersRes.ok) {
      adminUsers.value = await usersRes.json()
    }
    if (repRes.ok) {
      adminReport.value = await repRes.json()
    }
  } catch (err) {
    adminError.value = err.message
  } finally {
    loadingAdmin.value = false
  }
}

// Admin: szerepkör módosítása PUT kéréssel
const changeUserRoleAdmin = async (user, newRole) => {
  if (!isAdmin.value || user.szerepkor === newRole) return
  logBrowserAction('ADMIN', `Szerepkör módosítása: ${user.email} -> ${newRole}`)
  adminError.value = ''
  try {
    const res = await fetch(`${API_URL}/felhasznalok/${user.id}/szerepkor`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ szerepkor: newRole }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült módosítani a szerepkört.')
    }
    await loadAdminData()
  } catch (err) {
    adminError.value = err.message
  }
}

// Admin: szobakezelés felszerelés ID-k (felszereles_idk) kiválasztásával
const resetAdminRoomForm = () => {
  editingRoomId.value = null
  adminRoomForm.value = {
    szobaszam: '',
    ferohely: 2,
    ar_per_ej: 22000,
    leiras: '',
    allapot: 'szabad',
    felszereles_idk: [],
  }
}

const startEditRoomAdmin = (room) => {
  editingRoomId.value = room.id
  adminRoomErrorClear()
  adminRoomForm.value = {
    szobaszam: room.szobaszam,
    ferohely: room.ferohely,
    ar_per_ej: Number(room.ar_per_ej),
    leiras: room.leiras || '',
    allapot: 'szabad',
    felszereles_idk: (room.felszerelesek || []).map((f) => Number(f.id)),
  }
  logBrowserAction('ADMIN', `${room.szobaszam}. szoba betöltése szerkesztésre`)
}

const adminRoomErrorClear = () => {
  adminError.value = ''
  adminRoomSuccess.value = ''
}

const saveAdminRoom = async () => {
  if (!isAdmin.value) return
  adminRoomErrorClear()
  const isEdit = Boolean(editingRoomId.value)
  const url = isEdit ? `${API_URL}/szobak/${editingRoomId.value}` : `${API_URL}/szobak`
  const method = isEdit ? 'PUT' : 'POST'
  const payload = {
    szobaszam: String(adminRoomForm.value.szobaszam).trim(),
    ferohely: Number(adminRoomForm.value.ferohely),
    ar_per_ej: Number(adminRoomForm.value.ar_per_ej),
    leiras: String(adminRoomForm.value.leiras).trim(),
    allapot: adminRoomForm.value.allapot,
    felszereles_idk: adminRoomForm.value.felszereles_idk.map(Number),
  }

  logBrowserAction(
    'ADMIN',
    `${isEdit ? 'Szoba módosítása' : 'Új szoba felvétele'}: ${payload.szobaszam} (felszereles_idk: [${payload.felszereles_idk.join(', ')}])`,
  )

  try {
    const res = await fetch(url, {
      method,
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült menteni a szobát.')
    }
    adminRoomSuccess.value = data.message || 'Szoba sikeresen mentve!'
    resetAdminRoomForm()
    await Promise.all([
      loadRoomsAndAmenities(dateFilterActive.value),
      loadCleaningData(),
      loadAdminData(),
    ])
  } catch (err) {
    adminError.value = err.message
  }
}

const deleteRoomAdmin = async (room) => {
  if (!isAdmin.value) return
  adminRoomErrorClear()
  logBrowserAction('ADMIN', `${room.szobaszam}. szoba törlése`)
  try {
    const res = await fetch(`${API_URL}/szobak/${room.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült törölni a szobát.')
    }
    adminRoomSuccess.value = data.message || 'Szoba törölve!'
    if (editingRoomId.value === room.id) {
      resetAdminRoomForm()
    }
    await Promise.all([
      loadRoomsAndAmenities(dateFilterActive.value),
      loadCleaningData(),
      loadAdminData(),
    ])
  } catch (err) {
    adminError.value = err.message
  }
}

watch(
  () => [bookingForm.value.erkezes_datum, bookingForm.value.tavozas_datum],
  () => {
    if (showBookingModal.value) {
      logBrowserAction(
        'FOGLALÁS',
        `Foglalási időszak módosítva: ${bookingForm.value.erkezes_datum} – ${bookingForm.value.tavozas_datum}`,
      )
      mealQuantities.value = {}
    }
  },
)

// Adag lekérdezése és módosítása (0..10 adag / tétel / nap)
const getMealQty = (datum, etelId) => {
  return mealQuantities.value[`${datum}|${etelId}`] || 0
}

const changeMealQty = (datum, etel, delta) => {
  const key = `${datum}|${etel.id}`
  const current = mealQuantities.value[key] || 0
  const next = current + delta
  if (next < 0 || next > 10) return

  if (next === 0) {
    delete mealQuantities.value[key]
  } else {
    mealQuantities.value[key] = next
  }

  logBrowserAction('ÉTKEZÉS', `${datum} – ${etel.nev} (${etel.kategoria}): ${current} -> ${next} adag`)
}

// Modál ablakok kezelése naplózással
const openAuthModal = (mode) => {
  authMode.value = mode
  authError.value = ''
  authSuccess.value = ''
  showAuthModal.value = true
  logBrowserAction(
    'UI',
    mode === 'register' ? 'Regisztráció ablak megnyitása' : 'Bejelentkezés ablak megnyitása',
  )
}

const switchAuthMode = (mode) => {
  if (authMode.value === mode) return
  authMode.value = mode
  authError.value = ''
  authSuccess.value = ''
  logBrowserAction('UI', `Fülváltás: ${mode === 'register' ? 'Vendég Regisztráció' : 'Bejelentkezés'}`)
}

const closeAuthModal = () => {
  showAuthModal.value = false
  logBrowserAction('UI', 'Bejelentkezés / regisztráció ablak bezárása')
}

const closeBookingModal = () => {
  showBookingModal.value = false
  logBrowserAction('UI', 'Foglalási ablak bezárása')
}

// Bejelentkezés (adatbázisba mentett token fogadása)
const handleLogin = async () => {
  authError.value = ''
  authSuccess.value = ''
  authLoading.value = true
  logBrowserAction('AUTH', `Bejelentkezés beküldése (${loginForm.value.email})`)

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loginForm.value),
    })
    const data = await res.json()

    if (!res.ok) {
      throw new Error(data.message || 'Hiba a bejelentkezés során!')
    }

    currentUser.value = data.user
    authToken.value = data.token || ''
    localStorage.setItem('petofi_user', JSON.stringify(data.user))
    if (data.token) {
      localStorage.setItem('petofi_token', data.token)
    }
    authSuccess.value = `Sikeres bejelentkezés! Üdv, ${data.user.nev}!`
    logFrontendState('AUTH', `Sikeres bejelentkezés: ${data.user.nev} (${data.user.szerepkor})`, 'success')
    await loadRoleSpecificData()

    setTimeout(() => {
      showAuthModal.value = false
      authSuccess.value = ''
      loginForm.value = { email: '', jelszo: '' }
    }, 900)
  } catch (err) {
    authError.value = err.message
  } finally {
    authLoading.value = false
  }
}

// Vendég regisztráció (szigorú email validációval és DB tokennel)
const handleRegister = async () => {
  authError.value = ''
  authSuccess.value = ''
  authLoading.value = true
  logBrowserAction(
    'AUTH',
    `Vendég regisztráció beküldése (${registerForm.value.nev} <${registerForm.value.email}>)`,
  )

  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerForm.value),
    })
    const data = await res.json()

    if (!res.ok) {
      throw new Error(data.message || 'Hiba a regisztráció során!')
    }

    currentUser.value = data.user
    authToken.value = data.token || ''
    localStorage.setItem('petofi_user', JSON.stringify(data.user))
    if (data.token) {
      localStorage.setItem('petofi_token', data.token)
    }
    authSuccess.value = `Sikeres regisztráció! Üdvözlünk vendégünkként, ${data.user.nev}!`
    logFrontendState('AUTH', `Sikeres regisztráció: ${data.user.nev} (${data.user.szerepkor})`, 'success')
    await loadRoleSpecificData()

    setTimeout(() => {
      showAuthModal.value = false
      authSuccess.value = ''
      registerForm.value = { nev: '', email: '', jelszo: '' }
    }, 1000)
  } catch (err) {
    authError.value = err.message
  } finally {
    authLoading.value = false
  }
}

// Kijelentkezés (token törlése az SQLite adatbázisból is!)
const handleLogout = async () => {
  const user = currentUser.value
  const tokenToRevoke = authToken.value
  if (tokenToRevoke) {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      })
    } catch (e) {
      // Hálózati hiba esetén is töröljük a helyi munkamenetet
    }
  }
  clearSessionStorage()
  logBrowserAction('AUTH', user ? `Kijelentkezés: ${user.nev} (${user.szerepkor})` : 'Kijelentkezés')
}

// Szerepkör címke szövege és színe
const roleBadge = computed(() => {
  if (!currentUser.value) return null
  switch (currentUser.value.szerepkor) {
    case 'admin':
      return { text: 'Adminisztrátor', class: 'badge-admin' }
    case 'konyhas':
      return { text: 'Konyhás', class: 'badge-kitchen' }
    case 'takarito':
      return { text: 'Takarító', class: 'badge-cleaner' }
    default:
      return { text: 'Vendég', class: 'badge-guest' }
  }
})

// Szobafoglalás gomb klikk -> dátum + vendégszám + étkezés modal megnyitása
const onBookRoom = (szoba) => {
  if (!currentUser.value) {
    authMode.value = 'login'
    showAuthModal.value = true
    authError.value = 'A foglaláshoz kérjük, először jelentkezz be!'
    logBrowserAction(
      'FOGLALÁS',
      `${szoba.szobaszam}. szoba foglalása kattintás -> bejelentkezés szükséges`,
      { level: 'warn', icon: '🔒' },
    )
    return
  }

  if (!canBook.value) return

  selectedRoom.value = szoba
  bookingError.value = ''
  bookingSuccess.value = ''
  mealQuantities.value = {}
  mealDietaryNote.value = ''
  const requestedGuests = Number(searchDates.value.vendegek_szama) || 2
  bookingForm.value = {
    erkezes_datum: searchDates.value.erkezes || tomorrowISO,
    tavozas_datum: searchDates.value.tavozas || inThreeDaysISO,
    vendegek_szama: Math.max(1, Math.min(requestedGuests, szoba.ferohely)),
  }
  showBookingModal.value = true
  logBrowserAction(
    'FOGLALÁS',
    `${szoba.szobaszam}. szoba foglalási ablak megnyitása (${bookingForm.value.erkezes_datum} – ${bookingForm.value.tavozas_datum}, ${bookingForm.value.vendegek_szama} fő)`,
  )
}

// Foglalás elküldése (szoba + pontos dátumok + vendégek száma + étkezések)
const submitBooking = async () => {
  if (!currentUser.value || !selectedRoom.value) return
  bookingError.value = ''
  bookingSuccess.value = ''

  if (bookingForm.value.erkezes_datum >= bookingForm.value.tavozas_datum) {
    bookingError.value = 'A távozás dátumának későbbre kell esnie az érkezés dátumánál!'
    logFrontendState('VALID', `Foglalás elutasítva: ${bookingError.value}`, 'warn')
    return
  }

  const trimmedNote = mealDietaryNote.value.trim()
  const etkezesek = Object.entries(mealQuantities.value)
    .filter(([, adag]) => adag > 0)
    .map(([key, adag]) => {
      const [datum, etelId] = key.split('|')
      const item = {
        datum,
        etel_id: Number(etelId),
        adag: Number(adag),
      }
      if (trimmedNote) {
        item.megjegyzes = trimmedNote
      }
      return item
    })

  logBrowserAction(
    'FOGLALÁS',
    `Foglalás beküldése: ${selectedRoom.value.szobaszam}. szoba (${bookingForm.value.erkezes_datum} – ${bookingForm.value.tavozas_datum}, ${bookingForm.value.vendegek_szama} fő, ${etkezesek.length} étkezés)`,
  )

  bookingSubmitting.value = true
  try {
    const res = await fetch(`${API_URL}/foglalasok`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        szoba_id: selectedRoom.value.id,
        erkezes_datum: bookingForm.value.erkezes_datum,
        tavozas_datum: bookingForm.value.tavozas_datum,
        vendegek_szama: Number(bookingForm.value.vendegek_szama),
        etkezesek,
      }),
    })
    const data = await res.json()

    if (!res.ok) {
      throw new Error(data.message || 'Nem sikerült rögzíteni a foglalást!')
    }

    bookingSuccess.value = `Sikeres foglalás a(z) ${selectedRoom.value.szobaszam}. szobára (${bookingForm.value.erkezes_datum} – ${bookingForm.value.tavozas_datum}, ${bookingForm.value.vendegek_szama} fő)!`
    logFrontendState(
      'FOGLALÁS',
      `Sikeres foglalás rögzítve: ${selectedRoom.value.szobaszam}. szoba`,
      'success',
    )
    bookingNotice.value = bookingSuccess.value
    setTimeout(() => {
      bookingNotice.value = ''
    }, 5000)

    await Promise.all([
      loadBookings(),
      loadRoomsAndAmenities(dateFilterActive.value),
      isKitchenOrAdmin.value ? loadKitchenData() : Promise.resolve(),
    ])

    setTimeout(() => {
      showBookingModal.value = false
      bookingSuccess.value = ''
    }, 1000)
  } catch (err) {
    bookingError.value = err.message
  } finally {
    bookingSubmitting.value = false
  }
}

// Foglalás státuszának módosítása / lemondása PUT kéréssel
const updateBookingStatusUI = async (bookingId, statusz) => {
  logBrowserAction('FOGLALÁS', `Foglalás státusz módosítása (#${bookingId} -> ${statusz})`)
  try {
    const res = await fetch(`${API_URL}/foglalasok/${bookingId}/statusz`, {
      method: 'PUT',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ statusz }),
    })
    if (res.ok) {
      logFrontendState('FOGLALÁS', `Foglalás státusza frissítve (#${bookingId}: ${statusz})`, 'success')
      await Promise.all([loadBookings(), loadRoomsAndAmenities(dateFilterActive.value)])
    }
  } catch (err) {
    if (!isRequestLogged(err)) {
      console.warn('Státuszmódosítási hiba:', err)
    }
  }
}

const cancelBooking = async (bookingId) => updateBookingStatusUI(bookingId, 'lemondva')

const mealCategoryLabel = (kat) => {
  switch (kat) {
    case 'reggeli':
      return 'Reggeli'
    case 'ebed':
      return 'Ebéd'
    case 'vacsora':
      return 'Vacsora'
    default:
      return kat
  }
}

const mealStatusLabel = (statusz) => {
  switch (statusz) {
    case 'leadva':
      return 'Leadva'
    case 'keszuloben':
      return 'Készülőben'
    case 'elkeszult':
      return 'Elkészült'
    case 'kiadva':
      return 'Kiadva'
    default:
      return statusz
  }
}

const roomStateLabel = (allapot) => {
  switch (allapot) {
    case 'vendeg_elment':
      return 'Vendég elment'
    case 'takaritast_ker':
      return 'Takarítást kér'
    case 'takaritas_alatt':
      return 'Takarítás alatt'
    case 'foglalt':
      return 'Foglalt (lakott)'
    default:
      return 'Szabad (tiszta)'
  }
}

const bookingStatusLabel = (statusz) => {
  switch (statusz) {
    case 'megerositve':
      return 'Megerősítve'
    case 'lemondva':
      return 'Lemondva'
    default:
      return 'Függőben'
  }
}
</script>

<template>
  <div class="panzio-app">
    <!-- Fejléc / Navigáció -->
    <header class="navbar">
      <div class="nav-container">
        <div class="brand">
          <span class="brand-icon">🏡</span>
          <div>
            <span class="brand-title">Petőfi Panzió</span>
            <span class="brand-subtitle">Vendégház & Étterem</span>
          </div>
        </div>

        <nav class="nav-links">
          <a href="#hero">Főoldal</a>
          <a href="#szobak">Szobáink</a>
          <a href="#etlap">Étlap</a>
          <a v-if="isKitchenOrAdmin" href="#konyha">🍳 Konyha</a>
          <a v-if="isCleanerOrAdmin" href="#takaritas">🧹 Takarítás</a>
          <a v-if="currentUser && canBook" href="#foglalasaim">{{ isAdmin ? 'Foglalások' : 'Foglalásaim' }}</a>
          <a v-if="isAdmin" href="#admin-felhasznalok">⚙️ Admin</a>
          <a href="#rolunk">Rólunk</a>
        </nav>

        <div class="nav-actions">
          <template v-if="currentUser">
            <div class="user-chip">
              <span class="user-name">👤 {{ currentUser.nev }}</span>
              <span class="badge" :class="roleBadge?.class">{{ roleBadge?.text }}</span>
            </div>
            <button @click="handleLogout" class="btn btn-outline btn-sm">Kijelentkezés</button>
          </template>
          <template v-else>
            <button @click="openAuthModal('login')" class="btn btn-primary">
              Bejelentkezés
            </button>
          </template>
        </div>
      </div>
    </header>

    <!-- Értesítési sáv ha van üzenet -->
    <div v-if="bookingNotice" class="notification-bar">
      {{ bookingNotice }}
    </div>

    <!-- Hero / Kezdőkép szekció -->
    <section id="hero" class="hero-section">
      <div class="hero-content">
        <div class="hero-tag">🌲 Nyugodt pihenés a Bakony szívében</div>
        <h1>Lassulj le és pihenj a Petőfi Panzióban</h1>
        <p class="hero-desc">
          Családias környezet, pontos dátumra és létszámra foglalható szobák, valamint házias reggeli, ebéd és vacsora kínálat.
        </p>
        <div class="hero-buttons">
          <a href="#szobak" class="btn btn-primary btn-lg">Szobák megtekintése</a>
          <button v-if="!currentUser" @click="openAuthModal('register')" class="btn btn-secondary btn-lg">
            Vendég regisztráció
          </button>
        </div>

        <!-- Főbb jellemzők kártyák -->
        <div class="feature-strip">
          <div class="feature-item">
            <span class="feature-icon">🛏️</span>
            <div>
              <strong>Felszerelt szobák</strong>
              <span>Pontos érkezés, távozás és vendégszám alapján</span>
            </div>
          </div>
          <div class="feature-item">
            <span class="feature-icon">🍲</span>
            <div>
              <strong>Reggeli, Ebéd, Vacsora</strong>
              <span>Átlátható étlap egyedi étkezési megjegyzéssel</span>
            </div>
          </div>
          <div class="feature-item">
            <span class="feature-icon">✨</span>
            <div>
              <strong>Kényelmes szobaszerviz</strong>
              <span>Takarításkérés és kijelentkezés egyetlen kattintással</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Szobák szekció (publikus, felesleges belső állapotadatok nélkül) -->
    <section id="szobak" class="section-container">
      <div class="section-header">
        <span class="sub-title">Szálláslehetőségek</span>
        <h2>Válassz szobát pontos dátumra és létszámra</h2>
        <p>Add meg az érkezés és távozás napját, valamint a vendégek számát a szabad szobák szűréséhez.</p>
      </div>

      <!-- Dátumra és vendégszámra pontos szobakereső -->
      <div class="date-filter-bar">
        <div class="date-field">
          <label for="search-erkezes">Érkezés dátuma</label>
          <input id="search-erkezes" v-model="searchDates.erkezes" type="date" :min="todayISO" />
        </div>
        <div class="date-field">
          <label for="search-tavozas">Távozás dátuma</label>
          <input id="search-tavozas" v-model="searchDates.tavozas" type="date" :min="searchDates.erkezes || todayISO" />
        </div>
        <div class="date-field">
          <label for="search-vendegek">Vendégek száma (fő)</label>
          <input id="search-vendegek" v-model.number="searchDates.vendegek_szama" type="number" min="1" max="10" />
        </div>
        <div class="date-actions">
          <button @click="loadRoomsAndAmenities(true, true)" class="btn btn-primary">
            Szabad szobák keresése
          </button>
          <button v-if="dateFilterActive" @click="loadRoomsAndAmenities(false, true)" class="btn btn-outline">
            Összes szoba
          </button>
        </div>
      </div>

      <div v-if="dateSearchError" class="alert alert-error">{{ dateSearchError }}</div>

      <div v-if="loadingData" class="loading-box">
        Szobák betöltése az adatbázisból...
      </div>

      <div v-else-if="szobak.length === 0" class="empty-bookings">
        A megadott időszakban és vendégszámmal jelenleg nincs szabad szobánk. Próbálj másik dátumot vagy kisebb létszámot!
      </div>

      <div v-else class="rooms-grid">
        <div v-for="szoba in szobak" :key="szoba.id" class="room-card">
          <div class="room-card-header">
            <span class="room-number">{{ szoba.szobaszam }}. szoba</span>
            <span v-if="dateFilterActive" class="room-status status-free">
              Elérhető ({{ searchDates.vendegek_szama }} főre is)
            </span>
            <span v-else class="stat-pill">
              👥 Max. {{ szoba.ferohely }} fő
            </span>
          </div>

          <div class="room-card-body">
            <h3>{{ szoba.leiras }}</h3>

            <!-- Felszerelések címkék -->
            <div v-if="szoba.felszerelesek && szoba.felszerelesek.length" class="amenities-list">
              <span v-for="felsz in szoba.felszerelesek" :key="felsz.id" class="amenity-chip">
                ✓ {{ felsz.nev }}
              </span>
            </div>

            <div class="room-meta">
              <span>👥 {{ szoba.ferohely }} fős kapacitás</span>
              <span class="room-price">{{ Number(szoba.ar_per_ej).toLocaleString('hu-HU') }} Ft <small>/ éj</small></span>
            </div>
          </div>

          <div class="room-card-footer">
            <button
              @click="onBookRoom(szoba)"
              class="btn btn-primary w-full"
              :disabled="!canBook"
            >
              <template v-if="!canBook">
                Foglalás vendég / admin szerepkörrel
              </template>
              <template v-else>
                {{ currentUser ? 'Szoba kiválasztása & foglalás' : 'Bejelentkezés a foglaláshoz' }}
              </template>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Egyszerűsített Étlap szekció (Reggeli, Ebéd, Vacsora) -->
    <section id="etlap" class="section-container bg-warm">
      <div class="section-header">
        <span class="sub-title">Gasztronómia</span>
        <h2>Étlapunk – Reggeli, Ebéd és Vacsora</h2>
        <p>
          Válassz házias reggeli, ebéd és vacsora fogásaink közül a szobafoglalás során bármelyik ott-tartózkodási napra!
        </p>
      </div>

      <div class="menu-date-bar">
        <button
          class="btn btn-sm"
          :class="etlapFilter === '' ? 'btn-primary' : 'btn-outline'"
          @click="setEtlapFilter('')"
        >
          Összes fogás
        </button>
        <button
          class="btn btn-sm"
          :class="etlapFilter === 'reggeli' ? 'btn-primary' : 'btn-outline'"
          @click="setEtlapFilter('reggeli')"
        >
          🥐 Reggeli
        </button>
        <button
          class="btn btn-sm"
          :class="etlapFilter === 'ebed' ? 'btn-primary' : 'btn-outline'"
          @click="setEtlapFilter('ebed')"
        >
          🍲 Ebéd
        </button>
        <button
          class="btn btn-sm"
          :class="etlapFilter === 'vacsora' ? 'btn-primary' : 'btn-outline'"
          @click="setEtlapFilter('vacsora')"
        >
          🍽️ Vacsora
        </button>
      </div>

      <div v-if="loadingEtelek" class="loading-box">Étlap betöltése...</div>

      <div v-else class="menu-grid">
        <div v-for="etel in filteredEtelek" :key="etel.id" class="menu-card">
          <div class="menu-tag-row">
            <span class="menu-category-tag">{{ mealCategoryLabel(etel.kategoria) }}</span>
          </div>
          <div class="menu-content">
            <h4>{{ etel.nev }}</h4>
          </div>
          <div class="menu-price">
            {{ Number(etel.ar).toLocaleString('hu-HU') }} Ft / adag
          </div>
        </div>
      </div>
    </section>

    <!-- KONYHÁS PULT (Csak Konyhás és Admin) -->
    <section v-if="isKitchenOrAdmin" id="konyha" class="section-container">
      <div class="section-header">
        <span class="sub-title">🍳 Konyhás munkafelület</span>
        <h2>Napi étkezési rendelések & konyhai állapotkezelés</h2>
        <p>Napszakonkénti adagösszesítő, speciális étrendi megjegyzések és tételes konyhai státuszkezelés.</p>
      </div>

      <div class="menu-date-bar">
        <label for="kitchen-date-picker"><strong>Konyhai nap kiválasztása:</strong></label>
        <input
          id="kitchen-date-picker"
          v-model="kitchenDate"
          type="date"
          @change="loadKitchenData(true)"
        />
        <button @click="loadKitchenData(true)" class="btn btn-outline btn-sm">Frissítés</button>
      </div>

      <div v-if="kitchenError" class="alert alert-error">{{ kitchenError }}</div>
      <div v-if="loadingKitchen" class="loading-box">Konyhai rendelések betöltése...</div>

      <template v-else-if="kitchenSummary">
        <div v-if="!kitchenSummary.etel_osszesito?.length" class="empty-bookings">
          A kiválasztott napra ({{ kitchenSummary.datum }}) nincs rögzített étkezési rendelés.
        </div>

        <template v-else>
          <h3 class="subsection-heading">
            Ételek összesítése ({{ kitchenSummary.osszes_adag }} adag összesen)
          </h3>
          <div class="role-cards-grid">
            <div v-for="m in kitchenSummary.etel_osszesito" :key="m.etel_id" class="role-stat-card">
              <div class="menu-tag-row">
                <span class="menu-category-tag">{{ mealCategoryLabel(m.napszak) }}</span>
              </div>
              <h4>{{ m.nev }}</h4>
              <div class="stat-pills-row">
                <span class="stat-pill">Összesen: <strong>{{ m.osszes_adag }} adag</strong></span>
                <span class="stat-pill">Leadva: {{ m.leadva_adag }}</span>
                <span class="stat-pill pill-pending">Készülőben: {{ m.keszuloben_adag }}</span>
                <span class="stat-pill pill-ready">Elkészült: {{ m.elkeszult_adag }}</span>
                <span class="stat-pill pill-served">Kiadva: {{ m.kiadva_adag }}</span>
              </div>
            </div>
          </div>

          <h3 class="subsection-heading">Szobákhoz tartozó napi rendelések</h3>
          <div class="bookings-list">
            <div v-for="room in kitchenSummary.szobak" :key="room.szobaszam" class="booking-card">
              <div class="booking-card-top">
                <div>
                  <h3>{{ room.szobaszam }}. szoba</h3>
                  <p class="booking-dates">Összesen {{ room.osszes_adag }} adag ezen a napon</p>
                </div>
              </div>

              <div class="kitchen-orders-list">
                <div v-for="tetel in room.etelek" :key="tetel.rendeles_id" class="kitchen-order-row">
                  <div>
                    <strong>{{ tetel.adag }}× {{ tetel.nev }}</strong>
                    <span class="meal-meta"> ({{ mealCategoryLabel(tetel.napszak) }})</span>
                    <div v-if="tetel.megjegyzes" class="dietary-note-pill">
                      📝 Megjegyzés: {{ tetel.megjegyzes }}
                    </div>
                    <div v-if="tetel.kezelo_konyhas_nev" class="meal-meta">
                      👨‍🍳 Kezelő: {{ tetel.kezelo_konyhas_nev }}
                    </div>
                  </div>
                  <div class="kitchen-order-actions">
                    <span
                      class="stat-pill"
                      :class="{
                        'pill-pending': tetel.statusz === 'keszuloben',
                        'pill-ready': tetel.statusz === 'elkeszult',
                        'pill-served': tetel.statusz === 'kiadva',
                      }"
                    >
                      {{ mealStatusLabel(tetel.statusz) }}
                    </span>
                    <button
                      class="btn btn-outline btn-sm"
                      :disabled="tetel.statusz === 'keszuloben'"
                      @click="updateMealStatus(tetel.rendeles_id, 'keszuloben')"
                    >
                      Készülőben
                    </button>
                    <button
                      class="btn btn-secondary btn-sm"
                      :disabled="tetel.statusz === 'elkeszult'"
                      @click="updateMealStatus(tetel.rendeles_id, 'elkeszult')"
                    >
                      Elkészült
                    </button>
                    <button
                      class="btn btn-primary btn-sm"
                      :disabled="tetel.statusz === 'kiadva'"
                      @click="updateMealStatus(tetel.rendeles_id, 'kiadva')"
                    >
                      Kiadva
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </template>
    </section>

    <!-- TAKARÍTÓI PULT (Csak Takarító és Admin – 5 logikus szobaállapot) -->
    <section v-if="isCleanerOrAdmin" id="takaritas" class="section-container bg-warm">
      <div class="section-header">
        <span class="sub-title">🧹 Takarítói munkafelület</span>
        <h2>Szobák állapota & takarítási folyamat</h2>
        <p>5 logikus szobaállapot kezelése: Szabad, Foglalt, Takarítást kér, Vendég elment és Takarítás alatt.</p>
      </div>

      <div class="menu-date-bar">
        <label for="cleaning-filter-select"><strong>Állapot szűrő:</strong></label>
        <select
          id="cleaning-filter-select"
          v-model="cleaningFilter"
          class="role-select"
          @change="loadCleaningData(true)"
        >
          <option value="">Összes szoba</option>
          <option value="takaritando">Csak takarítandó (prioritás szerint)</option>
          <option value="vendeg_elment">Vendég elment (végtakarításra vár)</option>
          <option value="takaritast_ker">Takarítást kér (lakott szoba)</option>
          <option value="takaritas_alatt">Takarítás alatt</option>
          <option value="foglalt">Foglalt (lakott)</option>
          <option value="szabad">Szabad (tiszta)</option>
        </select>
        <button @click="loadCleaningData(true)" class="btn btn-outline btn-sm">Frissítés</button>
      </div>

      <div v-if="cleaningError" class="alert alert-error">{{ cleaningError }}</div>
      <div v-if="loadingCleaning" class="loading-box">Takarítási adatok betöltése...</div>

      <template v-else-if="cleaningOverview">
        <div v-if="cleaningOverview.osszesito" class="kpi-strip">
          <div class="kpi-box">
            <span>Összes szoba</span>
            <strong>{{ cleaningOverview.osszesito.osszes_szoba }}</strong>
          </div>
          <div class="kpi-box">
            <span>Vendég elment</span>
            <strong>{{ cleaningOverview.osszesito.vendeg_elment }}</strong>
          </div>
          <div class="kpi-box">
            <span>Takarítást kér</span>
            <strong>{{ cleaningOverview.osszesito.takaritast_ker }}</strong>
          </div>
          <div class="kpi-box">
            <span>Takarítás alatt</span>
            <strong>{{ cleaningOverview.osszesito.takaritas_alatt }}</strong>
          </div>
          <div class="kpi-box">
            <span>Szabad (tiszta)</span>
            <strong>{{ cleaningOverview.osszesito.szabad }}</strong>
          </div>
        </div>

        <div v-if="!cleaningOverview.szobak?.length" class="empty-bookings">
          A kiválasztott szűrővel nincs megjeleníthető szoba.
        </div>

        <div v-else class="rooms-grid">
          <div v-for="room in cleaningOverview.szobak" :key="room.id" class="room-card">
            <div class="room-card-header">
              <span class="room-number">{{ room.szobaszam }}. szoba</span>
              <span
                class="room-status"
                :class="room.allapot === 'szabad' ? 'status-free' : 'status-busy'"
              >
                {{ roomStateLabel(room.allapot) }}
              </span>
            </div>

            <div class="room-card-body">
              <p class="cleaning-task-note">{{ room.teendo }}</p>
            </div>

            <div class="room-card-footer cleaning-actions">
              <button
                class="btn btn-secondary btn-sm"
                :disabled="room.allapot === 'takaritas_alatt'"
                @click="changeCleaningState(room, 'takaritas_alatt')"
              >
                🧹 Takarítás indítása
              </button>
              <button
                class="btn btn-primary btn-sm"
                :disabled="room.allapot === 'szabad'"
                @click="changeCleaningState(room, 'szabad')"
              >
                ✅ Tiszta (Szabad)
              </button>
              <button
                class="btn btn-outline btn-sm"
                :disabled="room.allapot === 'foglalt'"
                @click="changeCleaningState(room, 'foglalt')"
              >
                🛏️ Lakott (Foglalt)
              </button>
            </div>
          </div>
        </div>
      </template>
    </section>

    <!-- Saját / Összes Foglalás szekció (Csak Vendég és Admin) -->
    <section v-if="currentUser && canBook" id="foglalasaim" class="section-container">
      <div class="section-header">
        <span class="sub-title">{{ isAdmin ? 'Admin áttekintés' : 'Saját fiók' }}</span>
        <h2>{{ isAdmin ? 'Beérkezett foglalások' : 'Foglalásaim' }}</h2>
        <p>Itt kezelheted a szobafoglalásokat, az étkezéseket, valamint jelezheted a takarítási igényt vagy a kijelentkezést.</p>
      </div>

      <div v-if="loadingBookings" class="loading-box">Foglalások betöltése...</div>

      <div v-else-if="bookings.length === 0" class="empty-bookings">
        Még nincs rögzített foglalás. Válassz fentről egy szobát, dátumot és vendégszámot!
      </div>

      <div v-else class="bookings-list">
        <div v-for="b in bookings" :key="b.id" class="booking-card">
          <div class="booking-card-top">
            <div>
              <h3>
                {{ b.szobaszam }}. szoba
                <small v-if="isAdmin && b.vendeg_nev">
                  ({{ b.vendeg_nev }})
                </small>
              </h3>
              <p class="booking-dates">
                📅 {{ b.erkezes_datum }} → {{ b.tavozas_datum }} · 👥 {{ b.vendegek_szama }} fő ·
                💰 <strong>{{ Number(b.vegosszeg_ft || 0).toLocaleString('hu-HU') }} Ft</strong>
              </p>
            </div>
            <div class="booking-top-actions">
              <span class="room-status" :class="b.statusz === 'lemondva' ? 'status-busy' : 'status-free'">
                {{ bookingStatusLabel(b.statusz) }}
              </span>
              <button
                v-if="isAdmin && b.statusz === 'fuggoben'"
                @click="updateBookingStatusUI(b.id, 'megerositve')"
                class="btn btn-primary btn-sm"
              >
                Megerősítés
              </button>
              <button
                v-if="b.statusz !== 'lemondva'"
                @click="cancelBooking(b.id)"
                class="btn btn-outline btn-sm"
              >
                Lemondás
              </button>
            </div>
          </div>

          <!-- Vendég szobaállapot-jelző gombok aktív foglaláshoz -->
          <div v-if="b.statusz !== 'lemondva'" class="guest-room-signals">
            <span class="meal-meta">Szoba jelenlegi jelzése: <strong>{{ roomStateLabel(b.szoba_allapot) }}</strong></span>
            <div class="signal-buttons">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                :disabled="b.szoba_allapot === 'takaritast_ker'"
                @click="signalGuestRoomState(b, 'takaritast_ker')"
              >
                🧹 Takarítást kérek
              </button>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="b.szoba_allapot === 'vendeg_elment'"
                @click="signalGuestRoomState(b, 'vendeg_elment')"
              >
                🚪 Kijelentkeztem (Vendég elment)
              </button>
            </div>
          </div>

          <div v-if="b.etkezesek && b.etkezesek.length" class="booking-meals">
            <strong>Rendelt étkezések:</strong>
            <ul>
              <li v-for="m in b.etkezesek" :key="m.id">
                <span class="meal-date">{{ m.datum }}</span> —
                <strong>{{ m.adag }}×</strong>
                {{ m.etel_nev }}
                <span class="meal-meta">({{ mealCategoryLabel(m.napszak) }} · {{ mealStatusLabel(m.statusz) }})</span>
                <span v-if="m.megjegyzes" class="meal-meta"> — 📝 {{ m.megjegyzes }}</span>
              </li>
            </ul>
          </div>
          <div v-else class="booking-meals muted">
            Ehhez a foglaláshoz nincs rendelt étkezés.
          </div>
        </div>
      </div>
    </section>

    <!-- ADMIN PULT: Kimutatások, Szobakezelés felszerelés ID-kkal & Felhasználói szerepkörök -->
    <section v-if="isAdmin" id="admin-felhasznalok" class="section-container bg-warm">
      <div class="section-header">
        <span class="sub-title">⚙️ Adminisztráció</span>
        <h2>Szobák, felszerelések, szerepkörök & kimutatások</h2>
        <p>Szobák felvétele és szerkesztése a törzslistából kiválasztott felszerelés-azonosítókkal, szerepkörök és bevételek kezelése.</p>
      </div>

      <div v-if="adminError" class="alert alert-error">{{ adminError }}</div>
      <div v-if="adminRoomSuccess" class="alert alert-success">{{ adminRoomSuccess }}</div>
      <div v-if="loadingAdmin" class="loading-box">Admin adatok betöltése...</div>

      <template v-else>
        <div v-if="adminReport?.osszesito" class="kpi-strip">
          <div class="kpi-box">
            <span>Összes bevétel</span>
            <strong>{{ Number(adminReport.osszesito.osszes_bevetel_ft).toLocaleString('hu-HU') }} Ft</strong>
          </div>
          <div class="kpi-box">
            <span>Szobabevétel</span>
            <strong>{{ Number(adminReport.osszesito.szoba_bevetel_ft).toLocaleString('hu-HU') }} Ft</strong>
          </div>
          <div class="kpi-box">
            <span>Étkezési bevétel</span>
            <strong>{{ Number(adminReport.osszesito.etkezes_bevetel_ft).toLocaleString('hu-HU') }} Ft</strong>
          </div>
          <div class="kpi-box">
            <span>Aktív foglalások</span>
            <strong>{{ adminReport.osszesito.aktiv_foglalasok_szama }} db</strong>
          </div>
        </div>

        <!-- Admin Szobakezelő (Felszerelések kiválasztása ID alapján a listából) -->
        <h3 class="subsection-heading">
          {{ editingRoomId ? 'Szoba szerkesztése' : 'Új szoba felvétele' }} (felszerelések kiválasztása a listából)
        </h3>
        <form @submit.prevent="saveAdminRoom" class="booking-card admin-room-form">
          <div class="booking-form-row">
            <div class="form-group">
              <label>Szobaszám</label>
              <input v-model="adminRoomForm.szobaszam" type="text" placeholder="pl. 302" required />
            </div>
            <div class="form-group">
              <label>Férőhely (fő)</label>
              <input v-model.number="adminRoomForm.ferohely" type="number" min="1" max="10" required />
            </div>
            <div class="form-group">
              <label>Ár / éj (Ft)</label>
              <input v-model.number="adminRoomForm.ar_per_ej" type="number" min="1000" step="500" required />
            </div>
          </div>

          <div class="form-group">
            <label>Szoba leírása</label>
            <input v-model="adminRoomForm.leiras" type="text" placeholder="pl. Panorámás családi szoba erkéllyel" required />
          </div>

          <div class="form-group">
            <label>Felszerelések kiválasztása a törzslistából (ID-k mentése az adatbázisba):</label>
            <div class="amenity-checkbox-grid">
              <label v-for="f in felszerelesek" :key="f.id" class="amenity-checkbox-item">
                <input type="checkbox" :value="f.id" v-model="adminRoomForm.felszereles_idk" />
                <span>#{{ f.id }} – {{ f.nev }}</span>
              </label>
            </div>
          </div>

          <div class="date-actions">
            <button type="submit" class="btn btn-primary btn-sm">
              {{ editingRoomId ? 'Szoba módosítása (PUT)' : 'Új szoba mentése (POST)' }}
            </button>
            <button v-if="editingRoomId" type="button" class="btn btn-outline btn-sm" @click="resetAdminRoomForm">
              Mégse
            </button>
          </div>
        </form>

        <div class="bookings-list">
          <div v-for="r in szobak" :key="`admin-room-${r.id}`" class="booking-card admin-user-row">
            <div>
              <strong>{{ r.szobaszam }}. szoba</strong> ({{ r.ferohely }} fő · {{ Number(r.ar_per_ej).toLocaleString('hu-HU') }} Ft/éj)
              <div class="meal-meta">
                Felszerelések: {{ (r.felszerelesek || []).map((f) => `#${f.id} ${f.nev}`).join(', ') || 'nincs' }}
              </div>
            </div>
            <div class="kitchen-order-actions">
              <button type="button" class="btn btn-outline btn-sm" @click="startEditRoomAdmin(r)">
                Szerkesztés
              </button>
              <button type="button" class="btn btn-secondary btn-sm" @click="deleteRoomAdmin(r)">
                Törlés
              </button>
            </div>
          </div>
        </div>

        <h3 class="subsection-heading">Felhasználók és szerepkörök</h3>
        <div class="bookings-list">
          <div v-for="u in adminUsers" :key="u.id" class="booking-card admin-user-row">
            <div>
              <strong>{{ u.nev }}</strong>
              <span class="meal-meta"> ({{ u.email }})</span>
            </div>
            <div class="kitchen-order-actions">
              <select
                class="role-select"
                :value="u.szerepkor"
                :disabled="u.email === 'admin@petofi.hu'"
                @change="changeUserRoleAdmin(u, $event.target.value)"
              >
                <option value="vendeg">Vendég (vendeg)</option>
                <option value="konyhas">Konyhás (konyhas)</option>
                <option value="takarito">Takarító (takarito)</option>
                <option value="admin">Adminisztrátor (admin)</option>
              </select>
            </div>
          </div>
        </div>
      </template>
    </section>

    <!-- Rólunk szekció -->
    <section id="rolunk" class="section-container">
      <div class="about-card">
        <div class="about-text">
          <span class="sub-title">A Petőfi Panzióról</span>
          <h2>Ahol a hagyomány és a kényelem találkozik</h2>
          <p>
            Panziónk célja, hogy menedéket nyújtson a rohanó hétköznapokból.
            Legyen szó túrázásról a környező hegyekben, meghitt családi összejövetelről
            vagy csak egy nyugodt hétvégéről, nálunk barátságos légkör és ínycsiklandó fogások várnak.
          </p>
          <div class="contact-info">
            <div>📍 <strong>Cím:</strong> 8420 Zirc, Petőfi Sándor utca 12.</div>
            <div>📞 <strong>Telefon:</strong> +36 88 123 456</div>
            <div>✉️ <strong>Email:</strong> info@petofipanzio.hu</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Lábléc -->
    <footer class="footer">
      <div class="footer-content">
        <div>
          <h3>🏡 Petőfi Panzió</h3>
          <p>Nyugodt pihenés, házias ízek.</p>
        </div>
        <p class="copyright">© 2026 Petőfi Panzió Projektmunka. Minden jog fenntartva.</p>
      </div>
    </footer>

    <!-- Szobafoglalás + Étkezés Választó Modal -->
    <div v-if="showBookingModal && selectedRoom" class="modal-overlay" @click.self="closeBookingModal">
      <div class="modal-card modal-card-wide">
        <button class="modal-close" @click="closeBookingModal">×</button>

        <h3 class="booking-modal-title">
          {{ selectedRoom.szobaszam }}. szoba foglalása
        </h3>
        <p class="auth-helper">
          {{ selectedRoom.leiras }} (max. {{ selectedRoom.ferohely }} fő · {{ Number(selectedRoom.ar_per_ej).toLocaleString('hu-HU') }} Ft / éj)
        </p>

        <div v-if="bookingError" class="alert alert-error">{{ bookingError }}</div>
        <div v-if="bookingSuccess" class="alert alert-success">{{ bookingSuccess }}</div>

        <form @submit.prevent="submitBooking">
          <div class="booking-form-row">
            <div class="form-group">
              <label>Érkezés pontos dátuma</label>
              <input v-model="bookingForm.erkezes_datum" type="date" :min="todayISO" required />
            </div>
            <div class="form-group">
              <label>Távozás pontos dátuma</label>
              <input v-model="bookingForm.tavozas_datum" type="date" :min="bookingForm.erkezes_datum || todayISO" required />
            </div>
            <div class="form-group">
              <label>Vendégek száma (1–{{ selectedRoom.ferohely }} fő)</label>
              <input
                v-model.number="bookingForm.vendegek_szama"
                type="number"
                min="1"
                :max="selectedRoom.ferohely"
                required
              />
            </div>
          </div>

          <div class="meal-picker-section">
            <h4>🍽️ Opcionális étkezések kiválasztása (Reggeli, Ebéd, Vacsora)</h4>
            <p class="auth-helper">
              Válaszd ki napokra bontva a kívánt reggeli, ebéd vagy vacsora adagokat!
            </p>

            <div class="form-group">
              <label>Étkezési megjegyzés / allergia a konyha részére (opcionális)</label>
              <input
                v-model="mealDietaryNote"
                type="text"
                maxlength="255"
                placeholder="pl. Laktózmentes tejjel kérjük, gluténmentes kenyér..."
              />
            </div>

            <div class="meal-days-list">
              <div v-for="datum in bookingStayDates" :key="datum" class="meal-day-box">
                <div class="meal-day-header">📅 {{ datum }}</div>

                <!-- Reggeli ételek -->
                <div v-for="etel in mealsByCategory.reggeli" :key="`${datum}-${etel.id}`" class="meal-row">
                  <div class="meal-info">
                    <span class="meal-pill">Reggeli</span>
                    <strong>{{ etel.nev }}</strong>
                    <small>{{ Number(etel.ar).toLocaleString('hu-HU') }} Ft / adag</small>
                  </div>
                  <div class="stepper">
                    <button type="button" @click="changeMealQty(datum, etel, -1)" :disabled="getMealQty(datum, etel.id) <= 0">−</button>
                    <span>{{ getMealQty(datum, etel.id) }}</span>
                    <button type="button" @click="changeMealQty(datum, etel, 1)" :disabled="getMealQty(datum, etel.id) >= 10">+</button>
                  </div>
                </div>

                <!-- Ebéd ételek -->
                <div v-for="etel in mealsByCategory.ebed" :key="`${datum}-${etel.id}`" class="meal-row">
                  <div class="meal-info">
                    <span class="meal-pill meal-pill-lunch">Ebéd</span>
                    <strong>{{ etel.nev }}</strong>
                    <small>{{ Number(etel.ar).toLocaleString('hu-HU') }} Ft / adag</small>
                  </div>
                  <div class="stepper">
                    <button type="button" @click="changeMealQty(datum, etel, -1)" :disabled="getMealQty(datum, etel.id) <= 0">−</button>
                    <span>{{ getMealQty(datum, etel.id) }}</span>
                    <button type="button" @click="changeMealQty(datum, etel, 1)" :disabled="getMealQty(datum, etel.id) >= 10">+</button>
                  </div>
                </div>

                <!-- Vacsora ételek -->
                <div v-for="etel in mealsByCategory.vacsora" :key="`${datum}-${etel.id}`" class="meal-row">
                  <div class="meal-info">
                    <span class="meal-pill meal-pill-dinner">Vacsora</span>
                    <strong>{{ etel.nev }}</strong>
                    <small>{{ Number(etel.ar).toLocaleString('hu-HU') }} Ft / adag</small>
                  </div>
                  <div class="stepper">
                    <button type="button" @click="changeMealQty(datum, etel, -1)" :disabled="getMealQty(datum, etel.id) <= 0">−</button>
                    <span>{{ getMealQty(datum, etel.id) }}</span>
                    <button type="button" @click="changeMealQty(datum, etel, 1)" :disabled="getMealQty(datum, etel.id) >= 10">+</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button type="submit" class="btn btn-primary w-full" :disabled="bookingSubmitting">
            {{ bookingSubmitting ? 'Foglalás mentése...' : 'Foglalás véglegesítése' }}
          </button>
        </form>
      </div>
    </div>

    <!-- Bejelentkezés / Regisztráció Modal Felugró Ablak -->
    <div v-if="showAuthModal" class="modal-overlay" @click.self="closeAuthModal">
      <div class="modal-card">
        <button class="modal-close" @click="closeAuthModal">×</button>

        <!-- Fül választó -->
        <div class="auth-tabs">
          <button
            :class="{ active: authMode === 'login' }"
            @click="switchAuthMode('login')"
          >
            Bejelentkezés
          </button>
          <button
            :class="{ active: authMode === 'register' }"
            @click="switchAuthMode('register')"
          >
            Vendég Regisztráció
          </button>
        </div>

        <!-- Hiba / Siker üzenetek -->
        <div v-if="authError" class="alert alert-error">{{ authError }}</div>
        <div v-if="authSuccess" class="alert alert-success">{{ authSuccess }}</div>

        <!-- Bejelentkezés űrlap -->
        <form v-if="authMode === 'login'" @submit.prevent="handleLogin" class="auth-form">
          <p class="auth-helper">Jelentkezz be meglévő fiókoddal (a token az adatbázisban kerül ellenőrzésre)!</p>
          <div class="form-group">
            <label>Email cím</label>
            <input v-model="loginForm.email" type="email" placeholder="pelda@email.hu" required />
          </div>
          <div class="form-group">
            <label>Jelszó</label>
            <input v-model="loginForm.jelszo" type="password" placeholder="••••••••" required />
          </div>
          <button type="submit" class="btn btn-primary w-full" :disabled="authLoading">
            {{ authLoading ? 'Bejelentkezés...' : 'Bejelentkezés' }}
          </button>

          <div class="auth-footer-note">
            <div>Admin: <code>admin@petofi.hu</code> / <code>admin123</code></div>
            <div>Konyhás: <code>konyhas@petofi.hu</code> / <code>konyhas123</code></div>
            <div>Takarító: <code>takarito@petofi.hu</code> / <code>takarito123</code></div>
            <div>Vendég: <code>vendeg@petofi.hu</code> / <code>vendeg123</code></div>
          </div>
        </form>

        <!-- Regisztráció űrlap -->
        <form v-else @submit.prevent="handleRegister" class="auth-form">
          <div class="guest-info-banner">
            ℹ️ <strong>Vendég regisztráció:</strong> Itt kizárólag vendég fiókot tudsz létrehozni érvényes email címmel. Konyhás vagy takarító jogosultságot az adminisztrátor tud adni.
          </div>
          <div class="form-group">
            <label>Teljes név</label>
            <input v-model="registerForm.nev" type="text" placeholder="pl. Kovács Anna" required />
          </div>
          <div class="form-group">
            <label>Email cím</label>
            <input v-model="registerForm.email" type="email" placeholder="kovacs.anna@email.hu" required />
          </div>
          <div class="form-group">
            <label>Jelszó</label>
            <input v-model="registerForm.jelszo" type="password" placeholder="Legalább 4 karakter" required minlength="4" />
          </div>
          <button type="submit" class="btn btn-primary w-full" :disabled="authLoading">
            {{ authLoading ? 'Regisztráció...' : 'Regisztráció Vendégként' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Teljes elrendezés */
.panzio-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* Navbár */
.navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(250, 247, 242, 0.95);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-color);
  padding: 1rem 2rem;
}

.nav-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.brand-icon {
  font-size: 2rem;
}

.brand-title {
  display: block;
  font-family: 'Playfair Display', serif;
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--primary);
  line-height: 1.1;
}

.brand-subtitle {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-muted);
}

.nav-links {
  display: flex;
  gap: 1.5rem;
  font-weight: 500;
}

.nav-links a {
  color: var(--text-main);
  transition: color 0.2s;
}

.nav-links a:hover {
  color: var(--primary);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #fff;
  border: 1px solid var(--border-color);
  padding: 0.35rem 0.75rem;
  border-radius: var(--radius-md);
  font-size: 0.88rem;
  font-weight: 600;
}

.badge {
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  font-weight: 600;
}
.badge-admin { background: #fee2e2; color: #991b1b; }
.badge-kitchen { background: #fef3c7; color: #92400e; }
.badge-cleaner { background: #dbeafe; color: #1e40af; }
.badge-staff { background: #dbeafe; color: #1e40af; }
.badge-guest { background: #dcfce7; color: #166534; }

.subsection-heading {
  margin: 1.5rem 0 1rem;
  font-size: 1.2rem;
  color: var(--text-main);
}

.role-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
  margin-bottom: 1.75rem;
}

.role-stat-card {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.15rem;
  box-shadow: var(--shadow-sm);
}

.role-stat-card h4 {
  margin: 0.6rem 0;
  font-size: 1.05rem;
}

.stat-pills-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.5rem;
}

.stat-pill {
  font-size: 0.76rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: #f3f4f6;
  color: #374151;
  font-weight: 600;
}

.pill-pending { background: #fef3c7; color: #92400e; }
.pill-ready { background: #dbeafe; color: #1e40af; }
.pill-served { background: #dcfce7; color: #166534; }

.dietary-note-pill {
  display: inline-block;
  margin-top: 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  background: #fff7ed;
  color: #9a3412;
  border: 1px solid #fed7aa;
  padding: 0.18rem 0.55rem;
  border-radius: 6px;
}

.guest-room-signals {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0.85rem 0;
  padding: 0.7rem 0.9rem;
  background: #faf7f2;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
}

.signal-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.admin-room-form {
  margin-bottom: 1.5rem;
}

.amenity-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.5rem;
  margin-top: 0.4rem;
}

.amenity-checkbox-item {
  display: flex !important;
  align-items: center;
  gap: 0.5rem;
  background: #faf7f2;
  border: 1px solid var(--border-color);
  padding: 0.45rem 0.7rem;
  border-radius: var(--radius-sm);
  font-size: 0.85rem;
  cursor: pointer;
}

.amenity-checkbox-item input[type="checkbox"] {
  width: auto;
  margin: 0;
}

.kitchen-orders-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-top: 0.75rem;
}

.kitchen-order-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0.85rem;
  background: var(--bg-main);
  border-radius: var(--radius-sm);
}

.kitchen-order-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.cleaning-task-note {
  font-size: 0.88rem;
  color: var(--text-muted);
  margin: 0.4rem 0 0.6rem;
}

.cleaning-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: space-between;
}

.cleaning-actions .btn {
  flex: 1;
}

.role-select {
  padding: 0.45rem 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: #fff;
  font-family: inherit;
  font-size: 0.88rem;
}

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.kpi-box {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.kpi-box span {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.kpi-box strong {
  font-size: 1.35rem;
  color: var(--primary);
}

.admin-user-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

/* Gombok */
.btn {
  padding: 0.65rem 1.35rem;
  border-radius: var(--radius-sm);
  font-weight: 600;
  font-size: 0.95rem;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.btn-primary {
  background-color: var(--primary);
  color: #fff;
}
.btn-primary:hover:not(:disabled) {
  background-color: var(--primary-hover);
  transform: translateY(-1px);
}

.btn-secondary {
  background-color: #fff;
  color: var(--primary);
  border: 1.5px solid var(--primary);
}
.btn-secondary:hover {
  background-color: var(--primary-light);
}

.btn-outline {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-muted);
}
.btn-outline:hover {
  background: #fff;
  color: var(--text-main);
}

.btn-sm {
  padding: 0.4rem 0.8rem;
  font-size: 0.82rem;
}

.btn-lg {
  padding: 0.9rem 2rem;
  font-size: 1.05rem;
}

.w-full { width: 100%; }

/* Hero Szekció */
.hero-section {
  padding: 5rem 2rem 4rem;
  max-width: 1200px;
  margin: 0 auto;
}

.hero-content {
  text-align: center;
  max-width: 820px;
  margin: 0 auto;
}

.hero-tag {
  display: inline-block;
  background: var(--accent-light);
  color: var(--accent);
  padding: 0.4rem 1rem;
  border-radius: 999px;
  font-size: 0.88rem;
  font-weight: 600;
  margin-bottom: 1.5rem;
}

.hero-section h1 {
  font-size: 3.2rem;
  margin-bottom: 1.25rem;
  color: #1f1b19;
}

.hero-desc {
  font-size: 1.2rem;
  color: var(--text-muted);
  margin-bottom: 2.2rem;
}

.hero-buttons {
  display: flex;
  gap: 1rem;
  justify-content: center;
  margin-bottom: 3.5rem;
}

/* Feature sáv */
.feature-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.5rem;
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.75rem;
  box-shadow: var(--shadow-sm);
  text-align: left;
}

.feature-item {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.feature-icon {
  font-size: 2rem;
  background: var(--bg-main);
  padding: 0.5rem;
  border-radius: var(--radius-sm);
}

.feature-item strong {
  display: block;
  font-size: 0.95rem;
  color: var(--text-main);
}

.feature-item span {
  font-size: 0.82rem;
  color: var(--text-muted);
}

/* Szekciók általános */
.section-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 4.5rem 2rem;
  width: 100%;
}

.bg-warm {
  background-color: #f4eee5;
  border-radius: var(--radius-lg);
}

.section-header {
  text-align: center;
  max-width: 680px;
  margin: 0 auto 2.5rem;
}

.sub-title {
  text-transform: uppercase;
  font-size: 0.82rem;
  letter-spacing: 1.5px;
  font-weight: 700;
  color: var(--primary);
  display: block;
  margin-bottom: 0.5rem;
}

.section-header h2 {
  font-size: 2.4rem;
  margin-bottom: 0.75rem;
}

.section-header p {
  color: var(--text-muted);
  font-size: 1.05rem;
}

/* Dátumszűrő sáv */
.date-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
  justify-content: center;
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.25rem 1.5rem;
  margin-bottom: 2rem;
  box-shadow: var(--shadow-sm);
}

.date-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.date-field label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-muted);
}

.date-field input,
.menu-date-bar input {
  padding: 0.6rem 0.85rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-family: inherit;
  font-size: 0.95rem;
}

.date-actions {
  display: flex;
  gap: 0.6rem;
}

/* Szoba Kártyák */
.rooms-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 2rem;
}

.room-card {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s, box-shadow 0.2s;
}

.room-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
}

.room-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.room-number {
  font-weight: 700;
  color: var(--primary);
  font-size: 1.1rem;
}

.room-status {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  text-transform: uppercase;
}
.status-free { background: #dcfce7; color: #15803d; }
.status-busy { background: #fee2e2; color: #b91c1c; }

.room-card-body h3 {
  font-size: 1.2rem;
  margin-bottom: 1rem;
}

/* Felszerelések */
.amenities-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 1.2rem;
}

.amenity-chip {
  font-size: 0.78rem;
  background: #f5efe6;
  color: #5c4938;
  border: 1px solid #e5d8c7;
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-weight: 500;
}

.room-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid var(--border-color);
  padding-top: 1rem;
  margin-bottom: 1.25rem;
  font-size: 0.95rem;
  color: var(--text-muted);
}

.room-price {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text-main);
}

.room-price small {
  font-size: 0.8rem;
  font-weight: 400;
  color: var(--text-muted);
}

/* Étlap Kártyák */
.menu-date-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
}

.menu-card {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: var(--shadow-sm);
}

.menu-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  align-items: center;
  margin-bottom: 0.75rem;
}

.menu-category-tag {
  font-size: 0.75rem;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--accent);
  background: var(--accent-light);
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
}

.menu-option-badge {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}

.option-fix {
  background: #f3f4f6;
  color: #374151;
}

.option-choice {
  background: #dbeafe;
  color: #1e40af;
}

.menu-content h4 {
  font-size: 1.12rem;
  margin-bottom: 0.5rem;
}

.menu-content p {
  color: var(--text-muted);
  font-size: 0.88rem;
  margin-bottom: 1rem;
}

.menu-price {
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--primary);
  border-top: 1px dashed var(--border-color);
  padding-top: 0.75rem;
}

/* Foglalások lista */
.empty-bookings,
.loading-box {
  text-align: center;
  color: var(--text-muted);
  padding: 2rem;
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}

.bookings-list {
  display: grid;
  gap: 1.25rem;
}

.booking-card {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1.5rem;
  box-shadow: var(--shadow-sm);
}

.booking-card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.booking-dates {
  color: var(--text-muted);
  font-size: 0.92rem;
  margin-top: 0.25rem;
}

.booking-top-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.booking-meals {
  border-top: 1px solid var(--border-color);
  padding-top: 0.9rem;
  font-size: 0.9rem;
}

.booking-meals.muted {
  color: var(--text-muted);
}

.booking-meals ul {
  margin: 0.5rem 0 0 1.2rem;
  display: grid;
  gap: 0.3rem;
}

.meal-date {
  font-weight: 600;
}

.meal-meta {
  color: var(--text-muted);
  font-size: 0.82rem;
}

/* Rólunk doboz */
.about-card {
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 3rem;
  box-shadow: var(--shadow-sm);
}

.about-text h2 {
  font-size: 2.2rem;
  margin-bottom: 1.2rem;
}

.about-text p {
  color: var(--text-muted);
  font-size: 1.05rem;
  line-height: 1.8;
  margin-bottom: 2rem;
}

.contact-info {
  display: flex;
  flex-wrap: wrap;
  gap: 2rem;
  font-size: 0.95rem;
  border-top: 1px solid var(--border-color);
  padding-top: 1.5rem;
}

/* Értesítési sáv */
.notification-bar {
  background: #ecfdf5;
  color: #065f46;
  border-bottom: 1px solid #a7f3d0;
  padding: 0.75rem 2rem;
  text-align: center;
  font-weight: 600;
}

/* Modal Stílusok */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 1.5rem;
}

.modal-card {
  background: #fff;
  width: 100%;
  max-width: 440px;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: var(--radius-lg);
  padding: 2.2rem;
  position: relative;
  box-shadow: var(--shadow-lg);
}

.modal-card-wide {
  max-width: 680px;
}

.booking-modal-title {
  font-size: 1.5rem;
  margin-bottom: 0.35rem;
}

.booking-form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 1rem;
}

.meal-picker-section {
  margin: 0.75rem 0 1.5rem;
}

.meal-picker-section h4 {
  margin-bottom: 0.3rem;
}

.meal-days-list {
  display: grid;
  gap: 1rem;
}

.meal-day-box {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem;
  background: #faf8f5;
}

.meal-day-header {
  font-weight: 700;
  color: var(--primary);
  margin-bottom: 0.75rem;
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--border-color);
}

.meal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-bottom: 1px dashed #e7dfd5;
}

.meal-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.meal-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.88rem;
}

.meal-info small {
  color: var(--text-muted);
  font-size: 0.76rem;
}

.meal-pill {
  display: inline-block;
  align-self: flex-start;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
}

.meal-pill-lunch {
  background: #dbeafe;
  color: #1e40af;
}

.meal-pill-dinner {
  background: #ede9fe;
  color: #5b21b6;
}

.stepper {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.stepper button {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: #fff;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
}

.stepper button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.stepper span {
  min-width: 1.5rem;
  text-align: center;
  font-weight: 700;
}

.modal-close {
  position: absolute;
  top: 1.2rem;
  right: 1.2rem;
  font-size: 1.8rem;
  background: transparent;
  color: var(--text-muted);
  line-height: 1;
}

.auth-tabs {
  display: flex;
  gap: 0.5rem;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 1.5rem;
  padding-bottom: 0.5rem;
}

.auth-tabs button {
  background: transparent;
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-muted);
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  transition: all 0.2s;
}

.auth-tabs button.active {
  color: var(--primary);
  background: var(--primary-light);
}

.auth-helper {
  font-size: 0.88rem;
  color: var(--text-muted);
  margin-bottom: 1.25rem;
}

.guest-info-banner {
  background: #eff6ff;
  border-left: 4px solid #3b82f6;
  padding: 0.75rem;
  border-radius: 4px;
  font-size: 0.82rem;
  color: #1e3a8a;
  margin-bottom: 1.25rem;
}

.form-group {
  margin-bottom: 1.2rem;
}

.form-group label {
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.4rem;
  color: var(--text-main);
}

.form-group input {
  width: 100%;
  padding: 0.75rem 0.9rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font-family: inherit;
  font-size: 0.95rem;
  outline: none;
  transition: border-color 0.2s;
}

.form-group input:focus {
  border-color: var(--primary);
}

.alert {
  padding: 0.75rem;
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  margin-bottom: 1.2rem;
}

.alert-error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.alert-success {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}

.auth-footer-note {
  margin-top: 1.5rem;
  text-align: center;
  font-size: 0.78rem;
  color: var(--text-muted);
  border-top: 1px solid var(--border-color);
  padding-top: 1rem;
}

.auth-footer-note code {
  background: #f3f4f6;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
  font-size: 0.8rem;
}

/* Lábléc */
.footer {
  margin-top: auto;
  background: #25201d;
  color: #d6ccc2;
  padding: 3rem 2rem;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.footer-content h3 {
  color: #fff;
  margin-bottom: 0.3rem;
}

.copyright {
  font-size: 0.85rem;
  color: #8c827a;
  border-top: 1px solid #3d3530;
  padding-top: 1.5rem;
}

/* Reszponzivitás */
@media (max-width: 768px) {
  .nav-links { display: none; }
  .hero-section h1 { font-size: 2.2rem; }
  .hero-desc { font-size: 1rem; }
  .hero-buttons { flex-direction: column; }
  .about-card { padding: 1.5rem; }
}
</style>
