/**
 * ============================================================================
 * CREATURE CARTOGRAPHY — DUAL-MODE APPLICATION ENGINE
 * ============================================================================
 * - Offline / Demo Mode: Runs immediately with zero setup using localStorage.
 * - Live Cloud Mode: Automatically activates when SUPABASE_URL and
 *   SUPABASE_PUBLISHABLE_KEY are set in `config.js`.
 */

const { CATEGORIES, RANKS, TITLES, SEED_AGENTS, SEED_SIGHTINGS, SEED_PARTIES, SEED_LOGS, SEED_DMS, SEED_FLAGS } = window.CC_DATA;
const CONFIG = window.CC_CONFIG || {};
const STORAGE_KEY = 'creature_cartography_starter_v1';

// Detect Live Supabase Mode
const IS_LIVE = Boolean(
  CONFIG.SUPABASE_URL &&
  CONFIG.SUPABASE_PUBLISHABLE_KEY &&
  CONFIG.SUPABASE_URL.startsWith('https://') &&
  window.supabase
);

const sb = IS_LIVE ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_PUBLISHABLE_KEY) : null;

// Application State
let state = {
  currentUserId: IS_LIVE ? null : 'nightscout',
  agents: [],
  sightings: [],
  parties: [],
  logs: [],
  dms: {},
  flags: [],
  upvotedIds: [],
  accessGrants: {}, // { targetAgentId: 'pending' | 'approved' }
  unlockedRankLevel: 2,
  unlockedTitleIds: ['night_owl']
};

// Runtime UI State
let map = null;
let markersLayer = null;
let partyMarkersLayer = null;
let currentCategory = 'all';
let filterMode = 'highlight';
let showUncatalogued = true;
let showPartyPins = true;
let dossierOpen = false;
let pickingCoordsCallback = null;
let activePartyTab = 'all';
let activePartyChatId = null;
let activeDmAgentId = null;
let activeAdminTab = 'flags';
let realtimeChannel = null;

// ============================================================================
// 1. BOOT & DATA SYNC (DEMO VS LIVE SUPABASE)
// ============================================================================

async function bootApp() {
  const modeChip = document.getElementById('modeChip');
  if (IS_LIVE) {
    modeChip.textContent = 'Live Cloud';
    modeChip.className = 'mode-chip live';
    await initSupabaseMode();
  } else {
    modeChip.textContent = 'Demo Mode';
    modeChip.className = 'mode-chip demo';
    loadDemoState();
    renderAllUI();
  }
}

function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      state = { ...state, ...JSON.parse(raw), currentUserId: 'nightscout' };
      return;
    }
  } catch (e) {}
  state = {
    currentUserId: 'nightscout',
    agents: JSON.parse(JSON.stringify(SEED_AGENTS)),
    sightings: JSON.parse(JSON.stringify(SEED_SIGHTINGS)),
    parties: JSON.parse(JSON.stringify(SEED_PARTIES)),
    logs: JSON.parse(JSON.stringify(SEED_LOGS)),
    dms: JSON.parse(JSON.stringify(SEED_DMS)),
    flags: JSON.parse(JSON.stringify(SEED_FLAGS)),
    upvotedIds: [],
    accessGrants: {},
    unlockedRankLevel: 2,
    unlockedTitleIds: ['night_owl']
  };
  saveDemoState();
}

function saveDemoState() {
  if (IS_LIVE) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

async function initSupabaseMode() {
  const { data: { session } } = await sb.auth.getSession();
  state.currentUserId = session ? session.user.id : null;

  sb.auth.onAuthStateChange(async (_event, newSession) => {
    state.currentUserId = newSession ? newSession.user.id : null;
    await refreshFromSupabase();
    setupRealtime();
  });

  await refreshFromSupabase();
  setupRealtime();
}

async function refreshFromSupabase() {
  if (!IS_LIVE) return;
  try {
    const [
      { data: profiles },
      { data: sightings },
      { data: upvotes },
      { data: parties },
      { data: members }
    ] = await Promise.all([
      sb.from('profiles').select('*'),
      sb.from('sightings').select('*').order('created_at', { ascending: true }),
      sb.from('sighting_upvotes').select('*'),
      sb.from('hunting_parties').select('*').order('created_at', { ascending: false }),
      sb.from('party_members').select('*')
    ]);

    const upvoteCounts = {};
    const myUpvotes = [];
    (upvotes || []).forEach(u => {
      upvoteCounts[u.sighting_id] = (upvoteCounts[u.sighting_id] || 0) + 1;
      if (state.currentUserId && u.user_id === state.currentUserId) myUpvotes.push(u.sighting_id);
    });
    state.upvotedIds = myUpvotes;

    state.agents = (profiles || []).map(p => ({
      id: p.id,
      handle: p.handle,
      name: p.display_name,
      initials: p.initials || 'FA',
      color: p.avatar_color || '#0284c7',
      region: p.region || 'Unknown Sector',
      gear: p.gear || '',
      bio: p.bio || '',
      isPrivate: Boolean(p.is_private),
      accessGranted: false,
      equippedTitle: p.equipped_title || 'night_owl',
      isAdmin: Boolean(p.is_admin),
      isBanned: Boolean(p.is_banned),
      banReason: p.ban_reason || '',
      baseUpvotes: 0,
      baseReports: 0,
      baseUncatReports: 0,
      baseLogs: p.total_logs || 0,
      baseHours: Number(p.total_hours || 0)
    }));

    state.sightings = (sightings || []).map(s => ({
      id: s.id,
      category: s.category,
      uncatName: s.uncat_name || undefined,
      title: s.title,
      location: s.location,
      lat: s.lat,
      lng: s.lng,
      date: s.sighting_date,
      agentId: s.agent_id,
      upvotes: upvoteCounts[s.id] || 0,
      desc: s.description
    }));

    const membersByParty = {};
    const pendingByParty = {};
    (members || []).forEach(m => {
      if (m.status === 'member') {
        membersByParty[m.party_id] = membersByParty[m.party_id] || [];
        membersByParty[m.party_id].push(m.agent_id);
      } else {
        pendingByParty[m.party_id] = pendingByParty[m.party_id] || [];
        pendingByParty[m.party_id].push(m.agent_id);
      }
    });

    // Preserve already loaded party messages while updating roster
    const oldMsgMap = {};
    state.parties.forEach(p => { oldMsgMap[p.id] = p.messages || []; });

    state.parties = (parties || []).map(p => ({
      id: p.id,
      name: p.name,
      category: p.category,
      region: p.region,
      lat: p.lat,
      lng: p.lng,
      leaderId: p.leader_id,
      inviteOnly: Boolean(p.invite_only),
      inviteCode: p.invite_code || '',
      members: membersByParty[p.id] || [],
      pendingRequests: pendingByParty[p.id] || [],
      desc: p.description,
      messages: oldMsgMap[p.id] || []
    }));

    // Load user-scoped private data if signed in
    if (state.currentUserId) {
      const [{ data: logs }, { data: dms }, { data: reqs }, { data: flags }] = await Promise.all([
        sb.from('field_logs').select('*').eq('agent_id', state.currentUserId).order('created_at', { ascending: true }),
        sb.from('direct_messages').select('*').or(`sender_id.eq.${state.currentUserId},recipient_id.eq.${state.currentUserId}`).order('created_at', { ascending: true }),
        sb.from('profile_access_requests').select('*').eq('requester_id', state.currentUserId),
        sb.from('sighting_flags').select('*').order('created_at', { ascending: false })
      ]);

      state.logs = (logs || []).map(l => ({
        id: l.id, title: l.title, category: l.category, location: l.location,
        date: l.log_date, hours: Number(l.hours), notes: l.notes
      }));

      const dmMap = {};
      (dms || []).forEach(m => {
        const otherId = m.sender_id === state.currentUserId ? m.recipient_id : m.sender_id;
        if (!dmMap[otherId]) dmMap[otherId] = { unread: 0, messages: [] };
        if (m.recipient_id === state.currentUserId && !m.is_read) dmMap[otherId].unread += 1;
        dmMap[otherId].messages.push({
          id: m.id,
          from: m.sender_id,
          time: formatTs(m.created_at),
          text: m.body,
          coords: m.coord_lat != null ? { lat: m.coord_lat, lng: m.coord_lng, label: m.coord_label || 'Waypoint' } : null
        });
      });
      state.dms = dmMap;

      state.accessGrants = {};
      (reqs || []).forEach(r => { state.accessGrants[r.target_agent_id] = r.status; });

      state.flags = (flags || []).map(f => ({
        id: f.id, sightingId: f.sighting_id, reporterId: f.reporter_id, reason: f.reason, date: (f.created_at || '').slice(0, 10)
      }));

      if (activePartyChatId) await loadPartyMessagesLive(activePartyChatId);
    } else {
      state.logs = [];
      state.dms = {};
      state.flags = [];
    }

    renderAllUI();
  } catch (err) {
    console.error('Supabase sync error:', err);
    showToast('⚠️ Could not reach Supabase. Check config.js and schema SQL.');
  }
}

async function loadPartyMessagesLive(partyId) {
  if (!IS_LIVE || !state.currentUserId) return;
  const { data } = await sb
    .from('party_messages')
    .select('*')
    .eq('party_id', partyId)
    .order('created_at', { ascending: true });
  const p = state.parties.find(x => x.id === partyId);
  if (p && data) {
    p.messages = data.map(m => ({
      id: m.id,
      agentId: m.agent_id,
      time: formatTs(m.created_at),
      text: m.body,
      coords: m.coord_lat != null ? { lat: m.coord_lat, lng: m.coord_lng, label: m.coord_label || 'Waypoint' } : null
    }));
  }
}

function setupRealtime() {
  if (!IS_LIVE) return;
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb
    .channel('cc-live-feed')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sightings' }, () => refreshFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'party_messages' }, async (payload) => {
      if (activePartyChatId && payload.new && payload.new.party_id === activePartyChatId) {
        await loadPartyMessagesLive(activePartyChatId);
        renderPartiesDrawer();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages' }, () => refreshFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hunting_parties' }, () => refreshFromSupabase())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'party_members' }, () => refreshFromSupabase())
    .subscribe();
}

// ============================================================================
// 2. AUTH GUARD & PROGRESSION ENGINE
// ============================================================================

function getMe() {
  if (!state.currentUserId) return null;
  return state.agents.find(a => a.id === state.currentUserId) || null;
}

function getAgent(id) {
  return state.agents.find(a => a.id === id) || {
    id, handle: '@UnknownAgent', name: 'Field Agent', initials: 'FA', color: '#475569',
    region: 'Unknown', gear: '', bio: '', isPrivate: false, equippedTitle: 'night_owl',
    isAdmin: false, isBanned: false, baseUpvotes: 0, baseReports: 0, baseUncatReports: 0, baseLogs: 0, baseHours: 0
  };
}

function getCategory(id) {
  return CATEGORIES.find(c => c.id === id);
}

function requireSignedInActive() {
  const me = getMe();
  if (!me) {
    openAuthModal();
    return false;
  }
  if (me.isBanned) {
    showToast('⛔ Suspended accounts cannot perform write actions.');
    return false;
  }
  return true;
}

function getAgentStats(agentId) {
  const agent = getAgent(agentId);
  const userSightings = state.sightings.filter(s => s.agentId === agentId);
  const liveUpvotes = userSightings.reduce((sum, s) => sum + (s.upvotes || 0), 0);
  const isMe = agentId === state.currentUserId;

  const reports = (IS_LIVE || isMe) ? userSightings.length : Math.max(agent.baseReports, userSightings.length);
  const uncatReports = (IS_LIVE || isMe)
    ? userSightings.filter(s => s.category === 'uncatalogued').length
    : Math.max(agent.baseUncatReports || 0, userSightings.filter(s => s.category === 'uncatalogued').length);
  const upvotes = (IS_LIVE || isMe) ? liveUpvotes : Math.max(agent.baseUpvotes, liveUpvotes);
  const logs = isMe ? state.logs.length : agent.baseLogs;
  const hours = isMe
    ? Math.round(state.logs.reduce((sum, l) => sum + (Number(l.hours) || 0), 0) * 10) / 10
    : agent.baseHours;
  const partiesLed = state.parties.filter(p => p.leaderId === agentId).length;

  let rank = RANKS[0];
  for (const r of RANKS) {
    if (upvotes >= r.minUpvotes && reports >= r.minReports && logs >= r.minLogs && hours >= r.minHours) {
      rank = r;
    }
  }
  const nextRank = RANKS.find(r => r.level === rank.level + 1) || null;
  const stats = { upvotes, reports, uncatReports, logs, hours, partiesLed, rankLevel: rank.level, rank, nextRank };
  const unlockedTitles = TITLES.filter(t => t.check(stats));
  return { ...stats, unlockedTitles };
}

function getEquippedTitleName(agentId) {
  const agent = getAgent(agentId);
  const t = TITLES.find(x => x.id === agent.equippedTitle);
  return t ? t.name : 'Field Agent';
}

function checkProgressionUnlocks() {
  if (!state.currentUserId) return;
  const myStats = getAgentStats(state.currentUserId);
  if (myStats.rankLevel > (state.unlockedRankLevel || 1)) {
    state.unlockedRankLevel = myStats.rankLevel;
    showToast(`🏆 RANK UNLOCKED: ${myStats.rank.badge} ${myStats.rank.name} (Rank ${myStats.rankLevel})!`, true);
  }
  const currentUnlocked = myStats.unlockedTitles.map(t => t.id);
  const prev = state.unlockedTitleIds || [];
  for (const tid of currentUnlocked) {
    if (!prev.includes(tid)) {
      const tObj = TITLES.find(x => x.id === tid);
      if (tObj) showToast(`🎖️ NEW TITLE UNLOCKED: "${tObj.name}"!`, true);
    }
  }
  state.unlockedTitleIds = Array.from(new Set([...prev, ...currentUnlocked]));
  saveDemoState();
  renderHeaderUI();
}

function renderAllUI() {
  renderHeaderUI();
  renderHome();
  if (map) {
    populateMapCategorySelect();
    renderMapMarkers(false);
    if (dossierOpen) renderDossier();
  }
  if (document.getElementById('partiesDrawer').classList.contains('open')) renderPartiesDrawer();
  if (document.getElementById('dmDrawer').classList.contains('open')) renderDmDrawer();
}

function renderHeaderUI() {
  const me = getMe();
  const authSlot = document.getElementById('authHeaderSlot');
  const adminBtn = document.getElementById('adminHeaderBtn');
  const flagBadge = document.getElementById('adminFlagBadge');
  const bannedBanner = document.getElementById('bannedBanner');

  if (me) {
    const myStats = getAgentStats(me.id);
    document.getElementById('headerHoursBadge').textContent = `${myStats.hours}h`;
    authSlot.innerHTML = `
      <div class="profile-chip" onclick="openAgentProfile('${me.id}')">
        <div class="avatar" style="background:${me.color}">${me.initials}</div>
        <div class="profile-chip-meta hide-xs">
          <div class="profile-chip-handle">${escapeHtml(me.handle)}</div>
          <div class="profile-chip-title">${myStats.rank.badge} ${getEquippedTitleName(me.id)}</div>
        </div>
      </div>
    `;
    adminBtn.style.display = me.isAdmin ? 'inline-flex' : 'none';
    flagBadge.textContent = state.flags.length;
    flagBadge.style.display = state.flags.length > 0 ? 'inline-flex' : 'none';
    bannedBanner.classList.toggle('show', Boolean(me.isBanned));
  } else {
    document.getElementById('headerHoursBadge').textContent = '0h';
    authSlot.innerHTML = `<button class="btn btn-gold" onclick="openAuthModal()">Sign In</button>`;
    adminBtn.style.display = 'none';
    bannedBanner.classList.remove('show');
  }

  const unread = Object.values(state.dms).reduce((sum, thread) => sum + (thread.unread || 0), 0);
  const dmBadge = document.getElementById('dmUnreadBadge');
  dmBadge.textContent = unread;
  dmBadge.style.display = unread > 0 ? 'inline-flex' : 'none';
}

function showToast(message, isGold = false) {
  const stack = document.getElementById('toastStack');
  const el = document.createElement('div');
  el.className = 'toast' + (isGold ? ' gold' : '');
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

// ============================================================================
// 3. AUTH MODAL (LIVE SUPABASE SIGN UP / SIGN IN)
// ============================================================================

function openAuthModal(mode = 'signin') {
  if (!IS_LIVE) {
    showToast('You are in Demo Mode as @NightScout. Add Supabase keys in config.js for live accounts.');
    return;
  }
  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:16px">${mode === 'signin' ? '🔐 Field Agent Sign In' : '🧭 Create Field Agent Account'}</div>
        <div style="font-size:12px;color:var(--text-2)">Connected to Live Supabase Cloud</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="tabs">
        <button class="tab-btn ${mode === 'signin' ? 'active' : ''}" onclick="openAuthModal('signin')">Sign In</button>
        <button class="tab-btn ${mode === 'signup' ? 'active' : ''}" onclick="openAuthModal('signup')">Create Account</button>
      </div>
      <form onsubmit="handleAuthSubmit(event, '${mode}')" style="display:flex;flex-direction:column;gap:11px">
        ${mode === 'signup' ? `
          <div class="grid-2">
            <div class="field"><label>Agent Handle</label><input class="input" id="authHandle" required placeholder="@NightScout" /></div>
            <div class="field"><label>Display Name</label><input class="input" id="authName" required placeholder="Your Name" /></div>
          </div>
        ` : ''}
        <div class="field"><label>Email</label><input class="input" id="authEmail" type="email" required placeholder="agent@example.com" /></div>
        <div class="field"><label>Password (min 6 chars)</label><input class="input" id="authPass" type="password" minlength="6" required placeholder="••••••••" /></div>
        <button type="submit" class="btn btn-primary">${mode === 'signin' ? 'Sign In to Atlas' : 'Register Field Agent'}</button>
      </form>
    </div>
  `);
}

async function handleAuthSubmit(e, mode) {
  e.preventDefault();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPass').value;

  if (mode === 'signup') {
    const handle = document.getElementById('authHandle').value.trim();
    const display_name = document.getElementById('authName').value.trim();
    const { error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { handle, display_name } }
    });
    if (error) { showToast('❌ ' + error.message); return; }
    closeModal();
    showToast('✅ Account created! Check your email if confirmation is enabled, or sign in now.', true);
  } else {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { showToast('❌ ' + error.message); return; }
    closeModal();
    showToast('✅ Signed in to Creature Cartography!', true);
  }
}

async function signOutLive() {
  if (!IS_LIVE) return;
  await sb.auth.signOut();
  closeModal();
  showToast('Signed out.');
}

// ============================================================================
// 4. HOME SCREEN
// ============================================================================

function renderHome() {
  const uncatCount = state.sightings.filter(s => s.category === 'uncatalogued').length;
  const me = getMe();
  const myStats = me ? getAgentStats(me.id) : null;

  document.getElementById('homeStatsStrip').innerHTML = `
    <div class="stat-box"><div class="stat-num">${state.sightings.length}</div><div class="stat-lbl">Logged Sightings</div></div>
    <div class="stat-box"><div class="stat-num">${uncatCount}</div><div class="stat-lbl">Uncatalogued (?)</div></div>
    <div class="stat-box"><div class="stat-num">${state.parties.length}</div><div class="stat-lbl">Hunting Parties</div></div>
    <div class="stat-box" style="cursor:pointer" onclick="${me ? `openAgentProfile('${me.id}')` : 'openAuthModal()'}">
      <div class="stat-num" style="color:var(--gold)">${myStats ? `${myStats.rank.badge} R${myStats.rankLevel}` : '🔐'}</div>
      <div class="stat-lbl">${myStats ? myStats.rank.name : 'Sign In'}</div>
    </div>
  `;

  document.getElementById('cryptidGrid').innerHTML = CATEGORIES.map(cat => {
    const count = state.sightings.filter(s => s.category === cat.id).length;
    return `
      <article class="cryptid-card" style="--entity-color:${cat.color}" onclick="openMapView('${cat.id}')">
        <div class="card-top">
          <div class="card-emblem">${cat.svg}</div>
          <div>
            <div class="card-name">${cat.name}</div>
            <div class="card-class">${cat.classification}</div>
          </div>
        </div>
        <p class="card-desc">${cat.teaser}</p>
        <div class="card-foot">
          <span>📍 ${count} Sightings &bull; Threat: ${cat.threat}</span>
          <span class="card-cta">Inspect →</span>
        </div>
      </article>
    `;
  }).join('');
}

function goHome() {
  document.getElementById('mapView').classList.remove('active');
  document.getElementById('homeView').classList.add('active');
  renderHome();
}

// ============================================================================
// 5. MAP ENGINE, MARKERS, UPVOTES, FLAGGING & DOSSIER
// ============================================================================

function initMapIfNeeded() {
  if (map) { setTimeout(() => map.invalidateSize(), 60); return; }
  map = L.map('map', { zoomControl: false, worldCopyJump: true }).setView([38.5, -94.0], 4);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 19
  }).addTo(map);
  L.control.zoom({ position: 'bottomleft' }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  partyMarkersLayer = L.layerGroup().addTo(map);

  map.on('click', (e) => {
    if (pickingCoordsCallback) {
      const cb = pickingCoordsCallback;
      cancelMapPick();
      cb(Number(e.latlng.lat.toFixed(4)), Number(e.latlng.lng.toFixed(4)));
    }
  });
  populateMapCategorySelect();
}

function populateMapCategorySelect() {
  const sel = document.getElementById('mapCategorySelect');
  sel.innerHTML = `<option value="all">🌐 All Anomalies (${state.sightings.length})</option>` +
    CATEGORIES.map(c => `<option value="${c.id}">● ${c.name}</option>`).join('') +
    `<option value="uncatalogued">? Uncatalogued Only</option>`;
  sel.value = currentCategory;
}

function openMapView(categoryId = 'all', focusCoords = null) {
  document.getElementById('homeView').classList.remove('active');
  document.getElementById('mapView').classList.add('active');
  initMapIfNeeded();
  currentCategory = categoryId;
  populateMapCategorySelect();
  dossierOpen = (categoryId !== 'all' && categoryId !== 'uncatalogued');
  updateDossierVisibility();
  renderMapMarkers(true);
  renderDossier();
  if (focusCoords) {
    setTimeout(() => map.flyTo([focusCoords.lat, focusCoords.lng], focusCoords.zoom || 10, { duration: 1.1 }), 140);
  }
}

function selectMapCategory(catId) {
  currentCategory = catId;
  if (catId !== 'all') dossierOpen = true;
  updateDossierVisibility();
  renderMapMarkers(true);
  renderDossier();
}

function toggleFilterMode() {
  filterMode = filterMode === 'highlight' ? 'isolate' : 'highlight';
  document.getElementById('modeToggleBtn').textContent = filterMode === 'highlight' ? 'Mode: Highlight' : 'Mode: Isolate Only';
  renderMapMarkers(false);
}

function toggleUncatalogued() {
  showUncatalogued = !showUncatalogued;
  document.getElementById('uncatToggleBtn').classList.toggle('active', showUncatalogued);
  renderMapMarkers(false);
}

function togglePartyPins() {
  showPartyPins = !showPartyPins;
  document.getElementById('partiesPinsToggleBtn').classList.toggle('active', showPartyPins);
  renderMapMarkers(false);
}

function toggleDossier() {
  dossierOpen = !dossierOpen;
  updateDossierVisibility();
  if (dossierOpen) renderDossier();
}

function updateDossierVisibility() {
  document.getElementById('dossierPanel').classList.toggle('open', dossierOpen);
  document.getElementById('dossierToggleBtn').classList.toggle('active', dossierOpen);
}

function buildSightingPopupHTML(s) {
  const cat = getCategory(s.category);
  const agent = getAgent(s.agentId);
  const me = getMe();
  const upvoted = state.upvotedIds.includes(s.id);
  const label = s.category === 'uncatalogued' ? `Uncatalogued: ${s.uncatName || 'Unknown Entity'}` : cat.name;
  const color = s.category === 'uncatalogued' ? '#f59e0b' : cat.color;
  const canDelete = me && (me.isAdmin || me.id === s.agentId);

  return `
    <div>
      <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:${color}">${label}</div>
      <div style="font-size:14px;font-weight:800;margin:3px 0 4px">${escapeHtml(s.title)}</div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:7px">📍 ${escapeHtml(s.location)} &bull; ${s.date}</div>
      <p style="font-size:12px;line-height:1.45;color:#cbd5e1;margin-bottom:8px">${escapeHtml(s.desc)}</p>
      <div style="font-size:11px;color:#94a3b8">
        Logged by <span class="agent-link" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span>
        <span style="color:#f59e0b;font-weight:700"> &bull; ${getEquippedTitleName(agent.id)}</span>
      </div>
      <div class="popup-actions">
        <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}')">▲ ${s.upvotes}</button>
        <button class="btn btn-sm" onclick="openAgentProfile('${agent.id}')">Profile</button>
        ${(!me || agent.id !== me.id) ? `<button class="btn btn-sm btn-primary" onclick="openDmWith('${agent.id}')">DM</button>` : ''}
        <button class="btn btn-sm" title="Flag misused report" onclick="flagSighting('${s.id}')">🚩</button>
        ${canDelete ? `<button class="btn btn-sm btn-danger" onclick="deleteSighting('${s.id}')">🗑️</button>` : ''}
      </div>
    </div>
  `;
}

function renderMapMarkers(fitBounds = false) {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();
  partyMarkersLayer.clearLayers();
  const focusLatLngs = [];

  state.sightings.forEach(s => {
    const isUncat = s.category === 'uncatalogued';
    if (isUncat && !showUncatalogued && currentCategory !== 'uncatalogued') return;
    const isMatch = currentCategory === 'all' || s.category === currentCategory;
    if (!isMatch && filterMode === 'isolate') return;

    let icon;
    if (isUncat) {
      icon = L.divIcon({ className: '', html: `<div class="cc-pin-uncat" style="opacity:${isMatch ? 1 : 0.28}"><span>?</span></div>`, iconSize: [24, 24], iconAnchor: [12, 12] });
    } else {
      const cat = getCategory(s.category);
      const cls = isMatch ? (currentCategory !== 'all' ? 'cc-pin pulse' : 'cc-pin') : 'cc-pin dimmed';
      icon = L.divIcon({ className: '', html: `<div class="${cls}" style="--pin-color:${cat.color}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11] });
    }
    const marker = L.marker([s.lat, s.lng], { icon }).addTo(markersLayer);
    marker.bindPopup(() => buildSightingPopupHTML(s), { maxWidth: 310 });
    marker._sightingId = s.id;
    if (isMatch) focusLatLngs.push([s.lat, s.lng]);
  });

  if (showPartyPins) {
    state.parties.forEach(p => {
      const icon = L.divIcon({ className: '', html: `<div class="cc-pin-party">🧭</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      const m = L.marker([p.lat, p.lng], { icon }).addTo(partyMarkersLayer);
      m.bindPopup(`
        <div>
          <div style="font-size:10px;font-weight:800;color:#4ade80;text-transform:uppercase">Hunting Party ${p.inviteOnly ? '• 🔒 Invite Only' : '• Public'}</div>
          <div style="font-size:14px;font-weight:800;margin:3px 0">${escapeHtml(p.name)}</div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:8px">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents</div>
          <button class="btn btn-sm btn-primary" onclick="openPartiesDrawer('${p.id}')">Open Party Drawer</button>
        </div>
      `);
    });
  }

  if (fitBounds && focusLatLngs.length > 0) {
    map.fitBounds(L.latLngBounds(focusLatLngs), { padding: [55, 55], maxZoom: 7 });
  }
}

function flyToSighting(sightingId) {
  const s = state.sightings.find(x => x.id === sightingId);
  if (!s) return;
  if (!document.getElementById('mapView').classList.contains('active')) {
    openMapView(s.category === 'uncatalogued' ? 'uncatalogued' : s.category);
  }
  setTimeout(() => {
    map.flyTo([s.lat, s.lng], 9, { duration: 1.0 });
    markersLayer.eachLayer(layer => {
      if (layer._sightingId === sightingId) setTimeout(() => layer.openPopup(), 450);
    });
  }, 100);
}

async function toggleUpvote(sightingId, event) {
  if (event) event.stopPropagation();
  if (!requireSignedInActive()) return;
  const s = state.sightings.find(x => x.id === sightingId);
  if (!s) return;
  const already = state.upvotedIds.includes(sightingId);

  if (IS_LIVE) {
    if (already) {
      await sb.from('sighting_upvotes').delete().eq('sighting_id', sightingId).eq('user_id', state.currentUserId);
    } else {
      await sb.from('sighting_upvotes').insert({ sighting_id: sightingId, user_id: state.currentUserId });
    }
    await refreshFromSupabase();
    checkProgressionUnlocks();
    return;
  }

  if (already) {
    state.upvotedIds = state.upvotedIds.filter(id => id !== sightingId);
    s.upvotes = Math.max(0, s.upvotes - 1);
  } else {
    state.upvotedIds.push(sightingId);
    s.upvotes += 1;
    showToast(`▲ Upvoted "${s.title}"!`);
  }
  saveDemoState();
  checkProgressionUnlocks();
  renderAllUI();
}

async function flagSighting(sightingId) {
  if (!requireSignedInActive()) return;
  const reason = prompt('Why are you flagging this sighting report for Admin review? (e.g., spam, hoax, harassment)');
  if (!reason || !reason.trim()) return;

  if (IS_LIVE) {
    const { error } = await sb.from('sighting_flags').insert({
      sighting_id: sightingId, reporter_id: state.currentUserId, reason: reason.trim()
    });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.flags.unshift({ id: 'f_' + Date.now(), sightingId, reporterId: state.currentUserId, reason: reason.trim(), date: todayIso() });
    saveDemoState();
    renderHeaderUI();
  }
  showToast('🚩 Report flagged for Admin moderation.');
}

async function deleteSighting(sightingId) {
  if (!requireSignedInActive()) return;
  if (!confirm('Permanently remove this sighting report from the atlas?')) return;

  if (IS_LIVE) {
    const { error } = await sb.from('sightings').delete().eq('id', sightingId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.sightings = state.sightings.filter(s => s.id !== sightingId);
    state.flags = state.flags.filter(f => f.sightingId !== sightingId);
    saveDemoState();
    renderAllUI();
  }
  if (document.getElementById('modalBackdrop').classList.contains('open')) openAdminModal();
  showToast('🗑️ Sighting report removed.');
}

function renderDossier() {
  const panel = document.getElementById('dossierPanel');
  if (currentCategory === 'all') {
    const recent = [...state.sightings].reverse().slice(0, 14);
    panel.innerHTML = `
      <div class="dossier-head"><div style="flex:1"><div style="font-weight:800;font-size:15px">🌐 Global Anomaly Feed</div><div style="font-size:11px;color:var(--text-2)">${state.sightings.length} total sightings</div></div><button class="btn btn-sm" onclick="toggleDossier()">✕</button></div>
      <div class="dossier-body">${recent.map(renderDossierSightingRow).join('')}</div>
    `;
    return;
  }
  if (currentCategory === 'uncatalogued') {
    const list = state.sightings.filter(s => s.category === 'uncatalogued');
    panel.innerHTML = `
      <div class="dossier-head"><div style="flex:1"><div style="font-weight:800;font-size:15px;color:#fbbf24">? Uncatalogued Cryptids</div><div style="font-size:11px;color:var(--text-2)">${list.length} entities</div></div><button class="btn btn-sm" onclick="toggleDossier()">✕</button></div>
      <div class="dossier-body">${list.map(renderDossierSightingRow).join('')}</div>
    `;
    return;
  }
  const cat = getCategory(currentCategory);
  const list = state.sightings.filter(s => s.category === cat.id);
  panel.innerHTML = `
    <div class="dossier-head" style="border-top:3px solid ${cat.color}">
      <div class="card-emblem" style="--entity-color:${cat.color};width:48px;height:48px">${cat.svg}</div>
      <div style="flex:1"><div style="font-weight:800;font-size:16px">${cat.name}</div><div style="font-size:11px;font-weight:700;color:${cat.color};text-transform:uppercase">${cat.classification}</div></div>
      <button class="btn btn-sm" onclick="toggleDossier()">✕</button>
    </div>
    <div class="dossier-body">
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Threat Level</div><div class="mini-stat-val" style="color:${cat.color}">${cat.threat}</div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Peak Activity</div><div class="mini-stat-val">${cat.activity}</div></div>
      </div>
      <div class="mini-stat"><div class="mini-stat-lbl">Primary Habitat</div><div class="mini-stat-val" style="font-size:13px">${cat.habitat}</div></div>
      <div><div class="mini-stat-lbl" style="margin-bottom:6px">Field Traits</div><div class="trait-tags">${cat.traits.map(t => `<span class="trait-tag">${t}</span>`).join('')}</div></div>
      <div><div class="mini-stat-lbl" style="margin-bottom:6px">Field Lore</div><div class="lore-box">${cat.lore}</div></div>
      <div><div class="mini-stat-lbl" style="margin-bottom:8px">Logged Sightings (${list.length})</div><div style="display:flex;flex-direction:column;gap:8px">${list.map(renderDossierSightingRow).join('')}</div></div>
    </div>
  `;
}

function renderDossierSightingRow(s) {
  const agent = getAgent(s.agentId);
  const upvoted = state.upvotedIds.includes(s.id);
  const uncatTag = s.category === 'uncatalogued' ? `<span class="badge-pill" style="color:#fbbf24">? ${escapeHtml(s.uncatName || 'Unknown')}</span>` : '';
  return `
    <div class="sighting-item" onclick="flyToSighting('${s.id}')">
      <div class="sighting-item-top">
        <div class="sighting-item-title">${escapeHtml(s.title)}</div>
        <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}', event)">▲ ${s.upvotes}</button>
      </div>
      <div class="sighting-item-meta">${uncatTag}<span>📍 ${escapeHtml(s.location)}</span><span>&bull; ${s.date}</span><span>&bull; <span class="agent-link" onclick="event.stopPropagation();openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span></span></div>
    </div>
  `;
}

// ============================================================================
// 6. HUNTING PARTIES DRAWER & CHAT
// ============================================================================

function closeAllDrawers() {
  document.getElementById('drawerBackdrop').classList.remove('open');
  document.getElementById('partiesDrawer').classList.remove('open');
  document.getElementById('dmDrawer').classList.remove('open');
}

async function openPartiesDrawer(focusPartyId = null) {
  closeAllDrawers();
  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('partiesDrawer').classList.add('open');
  if (focusPartyId) {
    const p = state.parties.find(x => x.id === focusPartyId);
    if (p && state.currentUserId && p.members.includes(state.currentUserId)) {
      activePartyChatId = focusPartyId;
      if (IS_LIVE) await loadPartyMessagesLive(focusPartyId);
    } else {
      activePartyChatId = null;
    }
  }
  renderPartiesDrawer();
}

async function openPartyChat(partyId) {
  activePartyChatId = partyId;
  if (IS_LIVE) await loadPartyMessagesLive(partyId);
  renderPartiesDrawer();
}

function renderPartiesDrawer() {
  const container = document.getElementById('partiesDrawerContent');
  const titleEl = document.getElementById('partiesDrawerTitle');
  const subEl = document.getElementById('partiesDrawerSub');
  const formBtn = document.getElementById('formPartyBtn');
  const myId = state.currentUserId;

  if (activePartyChatId) {
    const party = state.parties.find(p => p.id === activePartyChatId);
    if (!party) { activePartyChatId = null; renderPartiesDrawer(); return; }
    titleEl.textContent = `🧭 ${party.name}`;
    subEl.textContent = `${party.region} • ${party.members.length} Agents ${party.inviteOnly ? '• 🔒 ' + party.inviteCode : '• Public'}`;
    formBtn.style.display = 'none';

    const pendingApprovalsHtml = (party.leaderId === myId && party.pendingRequests.length > 0) ? `
      <div style="background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.4);border-radius:10px;padding:9px;display:flex;flex-direction:column;gap:6px">
        <div style="font-size:11px;font-weight:800;color:#fcd34d">Pending Join Requests (${party.pendingRequests.length})</div>
        ${party.pendingRequests.map(uid => {
          const u = getAgent(uid);
          return `<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px"><span>${escapeHtml(u.handle)}</span><button class="btn btn-sm btn-primary" onclick="approvePartyMember('${party.id}','${uid}')">Approve</button></div>`;
        }).join('')}
      </div>
    ` : '';

    container.innerHTML = `
      <div style="padding:10px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;background:var(--bg-0)">
        <button class="btn btn-sm" onclick="activePartyChatId=null;renderPartiesDrawer()">← All Parties</button>
        <div style="display:flex;gap:6px">
          ${party.inviteOnly ? `<button class="btn btn-sm" onclick="copyText('${escapeAttr(party.inviteCode)}')">📋 Code</button>` : ''}
          <button class="btn btn-sm" onclick="locateParty('${party.id}')">📍 Locate</button>
        </div>
      </div>
      <div class="drawer-body" style="gap:10px">
        ${pendingApprovalsHtml}
        <div class="chat-roster">
          ${party.members.map(aid => {
            const a = getAgent(aid);
            return `<div class="roster-pill" onclick="openAgentProfile('${a.id}')"><div class="avatar" style="width:20px;height:20px;font-size:9px;background:${a.color}">${a.initials}</div><span>${escapeHtml(a.handle)}</span>${aid === party.leaderId ? '<span style="color:#fbbf24">★</span>' : ''}</div>`;
          }).join('')}
        </div>
        <div class="chat-messages" id="partyChatList">
          ${(party.messages || []).map(m => {
            const a = getAgent(m.agentId);
            const mine = m.agentId === myId;
            return `
              <div class="chat-msg ${mine ? 'mine' : ''}">
                <div class="chat-msg-head"><span class="agent-link" onclick="openAgentProfile('${a.id}')">${escapeHtml(a.handle)}</span><span style="color:var(--gold);font-weight:700">${getEquippedTitleName(a.id)}</span><span style="color:var(--text-2)">• ${m.time}</span></div>
                <div class="chat-msg-body">${escapeHtml(m.text)}</div>
                ${m.coords ? `<div class="coord-pill" onclick="flyToCoords(${m.coords.lat},${m.coords.lng},'${escapeAttr(m.coords.label)}')">📍 ${escapeHtml(m.coords.label)} (${m.coords.lat}, ${m.coords.lng})</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="chat-composer">
        <button class="btn btn-sm" style="align-self:flex-start" onclick="shareMapCoordsToParty('${party.id}')">📍 Share Map Coords</button>
        <div class="chat-input-row">
          <input class="input" id="partyChatInput" placeholder="Transmit to party..." onkeydown="if(event.key==='Enter') sendPartyMessage('${party.id}')" />
          <button class="btn btn-primary" onclick="sendPartyMessage('${party.id}')">Send</button>
        </div>
      </div>
    `;
    const list = document.getElementById('partyChatList');
    if (list) list.scrollTop = list.scrollHeight;
    return;
  }

  titleEl.textContent = '🧭 Hunting Parties';
  subEl.textContent = 'Join public expeditions or use invite codes for private squads';
  formBtn.style.display = 'inline-flex';
  const filtered = activePartyTab === 'joined' ? state.parties.filter(p => myId && p.members.includes(myId)) : state.parties;

  container.innerHTML = `
    <div class="drawer-body">
      <div class="tabs">
        <button class="tab-btn ${activePartyTab === 'all' ? 'active' : ''}" onclick="activePartyTab='all';renderPartiesDrawer()">All (${state.parties.length})</button>
        <button class="tab-btn ${activePartyTab === 'joined' ? 'active' : ''}" onclick="activePartyTab='joined';renderPartiesDrawer()">Joined (${state.parties.filter(p => myId && p.members.includes(myId)).length})</button>
      </div>
      ${filtered.map(p => {
        const cat = getCategory(p.category);
        const leader = getAgent(p.leaderId);
        const joined = myId && p.members.includes(myId);
        const pending = myId && (p.pendingRequests || []).includes(myId);
        return `
          <div class="party-card">
            <div class="party-head">
              <div><div class="party-title">${escapeHtml(p.name)}</div><div class="party-meta">📍 ${escapeHtml(p.region)} &bull; Leader: <span class="agent-link" onclick="openAgentProfile('${leader.id}')">${escapeHtml(leader.handle)}</span></div></div>
              <span class="badge-pill" style="color:${p.inviteOnly ? '#fbbf24' : '#4ade80'}">${p.inviteOnly ? '🔒 Invite Only' : '🌐 Public'}</span>
            </div>
            <div style="font-size:12px;color:var(--text-1)">${escapeHtml(p.desc)}</div>
            <div class="party-meta"><span style="color:${cat ? cat.color : '#fbbf24'};font-weight:700">Target: ${cat ? cat.name : 'Uncatalogued'}</span> &bull; ${p.members.length} Agents</div>
            <div class="party-actions">
              ${joined ? `
                <button class="btn btn-sm btn-primary" onclick="openPartyChat('${p.id}')">💬 Open Chat</button>
                <button class="btn btn-sm" onclick="locateParty('${p.id}')">📍 Locate</button>
                ${p.leaderId !== myId ? `<button class="btn btn-sm btn-danger" onclick="leaveParty('${p.id}')">Leave</button>` : ''}
              ` : p.inviteOnly ? `
                <button class="btn btn-sm btn-gold" onclick="promptInviteCode('${p.id}')">🔑 Enter Code</button>
                ${pending
                  ? `<button class="btn btn-sm" onclick="${IS_LIVE ? '' : `approvePartyMember('${p.id}','${myId}')`}">⏳ Pending${IS_LIVE ? '' : ' (Tap to Simulate)'}</button>`
                  : `<button class="btn btn-sm" onclick="requestPartyInvite('${p.id}')">✉️ Request Invite</button>`
                }
                <button class="btn btn-sm" onclick="locateParty('${p.id}')">📍 Locate</button>
              ` : `
                <button class="btn btn-sm btn-primary" onclick="joinParty('${p.id}')">+ Join Party</button>
                <button class="btn btn-sm" onclick="locateParty('${p.id}')">📍 Locate</button>
              `}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function joinParty(partyId) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    const { error } = await sb.from('party_members').insert({ party_id: partyId, agent_id: state.currentUserId, status: 'member' });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p && !p.members.includes(state.currentUserId)) p.members.push(state.currentUserId);
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('🧭 Joined hunting party!');
}

async function leaveParty(partyId) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    await sb.from('party_members').delete().eq('party_id', partyId).eq('agent_id', state.currentUserId);
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) p.members = p.members.filter(m => m !== state.currentUserId);
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('Left hunting party.');
}

async function promptInviteCode(partyId) {
  if (!requireSignedInActive()) return;
  const p = state.parties.find(x => x.id === partyId);
  if (!p) return;
  const code = prompt(`Enter invite code for ${p.name}${IS_LIVE ? '' : ' (Demo hint: ' + p.inviteCode + ')'}:`);
  if (!code) return;
  if (code.trim().toUpperCase() === (p.inviteCode || '').toUpperCase()) {
    await joinParty(partyId);
    openPartyChat(partyId);
  } else {
    showToast('❌ Invalid invite code.');
  }
}

async function requestPartyInvite(partyId) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    const { error } = await sb.from('party_members').insert({ party_id: partyId, agent_id: state.currentUserId, status: 'pending' });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p && !p.pendingRequests.includes(state.currentUserId)) p.pendingRequests.push(state.currentUserId);
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('✉️ Invite request sent to party leader.');
}

async function approvePartyMember(partyId, agentId) {
  if (IS_LIVE) {
    await sb.from('party_members').update({ status: 'member' }).eq('party_id', partyId).eq('agent_id', agentId);
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.pendingRequests = p.pendingRequests.filter(x => x !== agentId);
      if (!p.members.includes(agentId)) p.members.push(agentId);
    }
    saveDemoState();
    activePartyChatId = partyId;
    renderPartiesDrawer();
  }
  showToast('✅ Member approved!', true);
}

function locateParty(partyId) {
  const p = state.parties.find(x => x.id === partyId);
  if (!p) return;
  closeAllDrawers();
  showPartyPins = true;
  openMapView('all', { lat: p.lat, lng: p.lng, zoom: 10 });
}

function flyToCoords(lat, lng, label) {
  closeAllDrawers();
  openMapView('all', { lat, lng, zoom: 11 });
  setTimeout(() => {
    L.popup().setLatLng([lat, lng]).setContent(`<div style="font-weight:800;font-size:13px">📍 ${escapeHtml(label)}</div><div style="font-size:11px;color:#94a3b8">${lat}, ${lng}</div>`).openOn(map);
  }, 450);
}

async function sendPartyMessage(partyId, coords = null) {
  if (!requireSignedInActive()) return;
  const input = document.getElementById('partyChatInput');
  const text = coords ? (input && input.value.trim() ? input.value.trim() : 'Shared live waypoint:') : (input ? input.value.trim() : '');
  if (!text) return;

  if (IS_LIVE) {
    const { error } = await sb.from('party_messages').insert({
      party_id: partyId, agent_id: state.currentUserId, body: text,
      coord_lat: coords ? coords.lat : null, coord_lng: coords ? coords.lng : null, coord_label: coords ? coords.label : null
    });
    if (error) { showToast('❌ ' + error.message); return; }
    if (input) input.value = '';
    await loadPartyMessagesLive(partyId);
    renderPartiesDrawer();
    return;
  }

  const p = state.parties.find(x => x.id === partyId);
  p.messages.push({ id: 'pm_' + Date.now(), agentId: state.currentUserId, time: nowTime(), text, coords });
  if (input) input.value = '';
  saveDemoState();
  renderPartiesDrawer();
}

function shareMapCoordsToParty(partyId) {
  closeAllDrawers();
  openMapView('all');
  startMapPick((lat, lng) => {
    openPartiesDrawer(partyId);
    activePartyChatId = partyId;
    sendPartyMessage(partyId, { lat, lng, label: 'Field Waypoint' });
  });
}

// ============================================================================
// 7. DIRECT MESSAGES DRAWER
// ============================================================================

async function openDmDrawer(agentId = null) {
  if (!requireSignedInActive()) return;
  closeAllDrawers();
  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('dmDrawer').classList.add('open');
  if (agentId) {
    activeDmAgentId = agentId;
    if (!state.dms[agentId]) state.dms[agentId] = { unread: 0, messages: [] };
    state.dms[agentId].unread = 0;
    if (IS_LIVE) {
      await sb.from('direct_messages').update({ is_read: true }).eq('sender_id', agentId).eq('recipient_id', state.currentUserId);
    } else {
      saveDemoState();
    }
    renderHeaderUI();
  }
  renderDmDrawer();
}

function openDmWith(agentId) {
  closeModal();
  openDmDrawer(agentId);
}

function renderDmDrawer(searchQuery = '') {
  const container = document.getElementById('dmDrawerContent');
  const titleEl = document.getElementById('dmDrawerTitle');
  const subEl = document.getElementById('dmDrawerSub');
  const myId = state.currentUserId;

  if (activeDmAgentId) {
    const agent = getAgent(activeDmAgentId);
    const thread = state.dms[activeDmAgentId] || { unread: 0, messages: [] };
    titleEl.textContent = `💬 ${agent.handle}`;
    subEl.textContent = `${agent.name} • ${getEquippedTitleName(agent.id)}`;

    container.innerHTML = `
      <div style="padding:10px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;background:var(--bg-0)">
        <button class="btn btn-sm" onclick="activeDmAgentId=null;renderDmDrawer()">← Inbox</button>
        <button class="btn btn-sm" onclick="openAgentProfile('${agent.id}')">View Dossier</button>
      </div>
      <div class="drawer-body">
        <div class="chat-messages" id="dmChatList">
          ${thread.messages.length === 0 ? `<div style="text-align:center;color:var(--text-2);padding:24px;font-size:13px">Start a direct field thread with ${escapeHtml(agent.handle)}.</div>` : thread.messages.map(m => {
            const mine = m.from === myId;
            const sender = getAgent(m.from);
            return `
              <div class="chat-msg ${mine ? 'mine' : ''}">
                <div class="chat-msg-head"><span class="agent-link" onclick="openAgentProfile('${sender.id}')">${escapeHtml(sender.handle)}</span><span style="color:var(--text-2)">• ${m.time}</span></div>
                <div class="chat-msg-body">${escapeHtml(m.text)}</div>
                ${m.coords ? `<div class="coord-pill" onclick="flyToCoords(${m.coords.lat},${m.coords.lng},'${escapeAttr(m.coords.label)}')">📍 ${escapeHtml(m.coords.label)} (${m.coords.lat}, ${m.coords.lng})</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="chat-composer">
        <button class="btn btn-sm" style="align-self:flex-start" onclick="shareMapCoordsToDm('${agent.id}')">📍 Share Map Coords</button>
        <div class="chat-input-row">
          <input class="input" id="dmInput" placeholder="Message ${escapeAttr(agent.handle)}..." onkeydown="if(event.key==='Enter') sendDmMessage('${agent.id}')" />
          <button class="btn btn-primary" onclick="sendDmMessage('${agent.id}')">Send</button>
        </div>
      </div>
    `;
    const list = document.getElementById('dmChatList');
    if (list) list.scrollTop = list.scrollHeight;
    return;
  }

  titleEl.textContent = '💬 Direct Messages';
  subEl.textContent = 'Search any Field Agent to open a private thread';
  const others = state.agents.filter(a => a.id !== myId);
  const filtered = searchQuery ? others.filter(a => (a.handle + ' ' + a.name + ' ' + a.region).toLowerCase().includes(searchQuery.toLowerCase())) : others;

  container.innerHTML = `
    <div class="drawer-body">
      <input class="input" placeholder="Search Field Agents (@handle, region)..." value="${escapeAttr(searchQuery)}" oninput="renderDmDrawer(this.value)" />
      ${filtered.map(a => {
        const thread = state.dms[a.id];
        const last = thread && thread.messages.length ? thread.messages[thread.messages.length - 1] : null;
        const unread = thread ? thread.unread : 0;
        return `
          <div class="party-card" style="cursor:pointer;flex-direction:row;align-items:center;gap:11px" onclick="openDmDrawer('${a.id}')">
            <div class="avatar" style="width:36px;height:36px;background:${a.color}">${a.initials}</div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-weight:800;font-size:13px">${escapeHtml(a.handle)} ${a.isPrivate ? '🔒' : ''}</span>${unread > 0 ? `<span class="badge-dot">${unread}</span>` : `<span style="font-size:11px;color:var(--text-2)">${last ? last.time : 'New'}</span>`}</div>
              <div style="font-size:12px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last ? escapeHtml(last.text) : `${escapeHtml(a.region)} • Tap to DM`}</div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function sendDmMessage(agentId, coords = null) {
  if (!requireSignedInActive()) return;
  const input = document.getElementById('dmInput');
  const text = coords ? (input && input.value.trim() ? input.value.trim() : 'Shared coordinate:') : (input ? input.value.trim() : '');
  if (!text) return;

  if (IS_LIVE) {
    const { error } = await sb.from('direct_messages').insert({
      sender_id: state.currentUserId, recipient_id: agentId, body: text,
      coord_lat: coords ? coords.lat : null, coord_lng: coords ? coords.lng : null, coord_label: coords ? coords.label : null
    });
    if (error) { showToast('❌ ' + error.message); return; }
    if (input) input.value = '';
    await refreshFromSupabase();
    return;
  }

  if (!state.dms[agentId]) state.dms[agentId] = { unread: 0, messages: [] };
  state.dms[agentId].messages.push({ id: 'd_' + Date.now(), from: state.currentUserId, time: nowTime(), text, coords });
  if (input) input.value = '';
  saveDemoState();
  renderDmDrawer();
}

function shareMapCoordsToDm(agentId) {
  closeAllDrawers();
  openMapView('all');
  startMapPick((lat, lng) => {
    openDmDrawer(agentId);
    sendDmMessage(agentId, { lat, lng, label: 'Shared Sighting Pin' });
  });
}

// ============================================================================
// 8. MODALS: PROFILE, ADMIN MODERATION, FIELD LOGBOOK, REPORT, CREATE PARTY
// ============================================================================

function openModal(html) {
  document.getElementById('modalContainer').innerHTML = html;
  document.getElementById('modalBackdrop').classList.add('open');
}
function closeModal() {
  document.getElementById('modalBackdrop').classList.remove('open');
}

function openAgentProfile(agentId) {
  const agent = getAgent(agentId);
  const me = getMe();
  const isMe = me && agentId === me.id;
  const isAdminViewer = me && me.isAdmin;
  const stats = getAgentStats(agentId);
  const hasAccess = isMe || isAdminViewer || !agent.isPrivate || agent.accessGranted || state.accessGrants[agentId] === 'approved';

  if (!hasAccess) {
    const pending = state.accessGrants[agentId] === 'pending';
    openModal(`
      <div class="modal-head">
        <div style="display:flex;align-items:center;gap:10px"><div class="avatar" style="width:38px;height:38px;background:${agent.color}">${agent.initials}</div><div><div style="font-weight:800;font-size:15px">${escapeHtml(agent.handle)} 🔒</div><div style="font-size:12px;color:var(--text-2)">Private Field Dossier</div></div></div>
        <button class="btn btn-sm" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body" style="text-align:center;padding:28px 20px">
        <div style="font-size:40px">🔒</div>
        <div style="font-weight:800;font-size:17px">Private Field Agent Account</div>
        <p style="font-size:13px;color:var(--text-2);max-width:380px;margin:0 auto">${escapeHtml(agent.handle)} restricts their full sighting log and gear loadout to approved collaborators.</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:10px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="requestProfileAccess('${agent.id}')">${pending ? '⏳ Access Requested' : (IS_LIVE ? '🔓 Request Access' : '🔓 Request Access (Simulate)')}</button>
          <button class="btn" onclick="openDmWith('${agent.id}')">💬 Send DM</button>
        </div>
      </div>
    `);
    return;
  }

  const agentSightings = state.sightings.filter(s => s.agentId === agentId);
  const agentParties = state.parties.filter(p => p.members.includes(agentId));
  const nextRankHtml = stats.nextRank ? `
    <div style="font-size:11px;color:var(--text-2);margin-top:8px">Next Rank: <strong style="color:var(--text-0)">${stats.nextRank.badge} ${stats.nextRank.name}</strong></div>
    <div class="grid-2" style="margin-top:6px">
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Upvotes</span><span>${stats.upvotes}/${stats.nextRank.minUpvotes}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.upvotes/stats.nextRank.minUpvotes)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Reports</span><span>${stats.reports}/${stats.nextRank.minReports}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.reports/stats.nextRank.minReports)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Logs</span><span>${stats.logs}/${stats.nextRank.minLogs}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.logs/stats.nextRank.minLogs)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Hours</span><span>${stats.hours}/${stats.nextRank.minHours}h</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.hours/stats.nextRank.minHours)*100)}%"></div></div></div>
    </div>
  ` : `<div style="font-size:12px;color:#4ade80;margin-top:6px;font-weight:700">Maximum Apex Investigator Rank Reached!</div>`;

  openModal(`
    <div class="modal-head">
      <div style="display:flex;align-items:center;gap:11px">
        <div class="avatar" style="width:42px;height:42px;font-size:15px;background:${agent.color}">${agent.initials}</div>
        <div>
          <div style="font-weight:800;font-size:16px">${escapeHtml(agent.name)} <span style="color:#7dd3fc;font-size:13px">${escapeHtml(agent.handle)}</span> ${agent.isBanned ? '<span class="badge-pill" style="color:#fca5a5">BANNED</span>' : ''}</div>
          <div style="font-size:12px;color:var(--gold);font-weight:700">${stats.rank.badge} ${stats.rank.name} &bull; "${getEquippedTitleName(agentId)}"</div>
        </div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="rank-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div><div style="font-size:11px;color:var(--text-2);text-transform:uppercase;font-weight:700">Field Progression</div><div style="font-size:15px;font-weight:800;color:#fcd34d">Rank ${stats.rankLevel}: ${stats.rank.badge} ${stats.rank.name}</div></div>
          <div style="display:flex;gap:6px;font-size:12px;font-weight:700">
            <span class="badge-pill">▲ ${stats.upvotes}</span><span class="badge-pill">📍 ${stats.reports}</span><span class="badge-pill">📓 ${stats.logs}</span><span class="badge-pill">⏱ ${stats.hours}h</span>
          </div>
        </div>
        ${nextRankHtml}
      </div>

      ${isMe ? `
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Private Account</div><div style="font-size:11px;color:var(--text-2)">Require approval before others can view your full dossier.</div></div>
          <div class="switch ${agent.isPrivate ? 'on' : ''}" onclick="toggleMyPrivacy()"></div>
        </div>
        ${IS_LIVE ? `<button class="btn btn-danger" onclick="signOutLive()">Sign Out</button>` : ''}
      ` : `
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" style="flex:1" onclick="openDmWith('${agent.id}')">💬 Direct Message</button>
          ${isAdminViewer ? `<button class="btn btn-danger" onclick="toggleBanAgent('${agent.id}')">${agent.isBanned ? 'Unban Agent' : '⛔ Ban Agent'}</button>` : ''}
        </div>
      `}

      <div class="mini-stat">
        <div class="mini-stat-lbl">Region &amp; Field Gear</div>
        <div style="font-size:13px;margin-top:4px"><strong>📍 ${escapeHtml(agent.region)}</strong></div>
        <div style="font-size:12px;color:var(--text-2);margin-top:3px">🎒 ${escapeHtml(agent.gear)}</div>
        <div style="font-size:12px;color:var(--text-1);margin-top:6px">${escapeHtml(agent.bio)}</div>
      </div>

      ${isMe ? `
        <div>
          <div class="mini-stat-lbl" style="margin-bottom:7px">Unlockable Titles (${stats.unlockedTitles.length}/${TITLES.length} Unlocked)</div>
          <div class="titles-grid">
            ${TITLES.map(t => {
              const unlocked = t.check(stats);
              const equipped = agent.equippedTitle === t.id;
              return `
                <div class="title-card ${equipped ? 'equipped' : unlocked ? 'unlocked' : 'locked'}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <strong style="font-size:12px">${unlocked ? '🎖️' : '🔒'} ${t.name}</strong>
                    ${equipped ? '<span class="badge-pill" style="color:#4ade80">Equipped</span>' : unlocked ? `<button class="btn btn-sm" onclick="equipTitle('${t.id}')">Equip</button>` : ''}
                  </div>
                  <div style="font-size:11px;color:var(--text-2)">${t.req}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">Logged Sightings (${agentSightings.length})</div>
        <div style="display:flex;flex-direction:column;gap:7px">
          ${agentSightings.length ? agentSightings.map(s => `
            <div class="sighting-item" onclick="closeModal();flyToSighting('${s.id}')">
              <div class="sighting-item-top"><div class="sighting-item-title">${escapeHtml(s.title)}</div><span class="badge-pill">▲ ${s.upvotes}</span></div>
              <div class="sighting-item-meta">📍 ${escapeHtml(s.location)} &bull; ${s.date}</div>
            </div>
          `).join('') : '<span style="font-size:12px;color:var(--text-2)">No sightings logged yet.</span>'}
        </div>
      </div>
    </div>
  `);
}

async function requestProfileAccess(agentId) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    await sb.from('profile_access_requests').upsert({ target_agent_id: agentId, requester_id: state.currentUserId, status: 'pending' });
    state.accessGrants[agentId] = 'pending';
    showToast('✉️ Access request sent!');
  } else {
    const a = getAgent(agentId);
    a.accessGranted = true;
    saveDemoState();
    showToast(`🔓 ${a.handle} approved access!`, true);
  }
  openAgentProfile(agentId);
}

async function toggleMyPrivacy() {
  const me = getMe();
  if (!me) return;
  const next = !me.isPrivate;
  if (IS_LIVE) {
    await sb.from('profiles').update({ is_private: next }).eq('id', me.id);
    await refreshFromSupabase();
  } else {
    me.isPrivate = next;
    saveDemoState();
  }
  showToast(next ? '🔒 Account set to Private.' : '🌐 Account set to Public.');
  openAgentProfile(me.id);
}

async function equipTitle(titleId) {
  const me = getMe();
  if (!me) return;
  if (IS_LIVE) {
    await sb.from('profiles').update({ equipped_title: titleId }).eq('id', me.id);
    await refreshFromSupabase();
  } else {
    me.equippedTitle = titleId;
    saveDemoState();
    renderHeaderUI();
  }
  showToast(`🎖️ Equipped "${getEquippedTitleName(me.id)}"!`, true);
  openAgentProfile(me.id);
}

// ============================================================================
// ADMIN MODERATION PANEL (REVIEW FLAGS, REMOVE REPORTS, BAN/UNBAN ACCOUNTS)
// ============================================================================

function openAdminModal() {
  const me = getMe();
  if (!me || !me.isAdmin) { showToast('⛔ Admin privileges required.'); return; }

  const flagsHtml = state.flags.length === 0
    ? '<div style="text-align:center;color:var(--text-2);padding:20px">No flagged reports in queue.</div>'
    : state.flags.map(f => {
        const s = state.sightings.find(x => x.id === f.sightingId);
        const rep = getAgent(f.reporterId);
        return `
          <div class="party-card" style="border-color:rgba(239,68,68,0.45)">
            <div class="party-head">
              <div>
                <div class="party-title">🚩 ${s ? escapeHtml(s.title) : 'Removed Sighting'}</div>
                <div class="party-meta">Flagged by ${escapeHtml(rep.handle)} on ${f.date}</div>
              </div>
              <span class="badge-pill" style="color:#fca5a5">Review</span>
            </div>
            <div style="font-size:12px;color:#fecaca">Reason: ${escapeHtml(f.reason)}</div>
            <div class="party-actions">
              ${s ? `<button class="btn btn-sm" onclick="closeModal();flyToSighting('${s.id}')">Inspect Pin</button>` : ''}
              ${s ? `<button class="btn btn-sm btn-danger" onclick="deleteSighting('${s.id}')">🗑️ Delete Report</button>` : ''}
              <button class="btn btn-sm" onclick="dismissFlag('${f.id}')">✓ Dismiss Flag</button>
            </div>
          </div>
        `;
      }).join('');

  const allReportsHtml = [...state.sightings].reverse().map(s => {
    const a = getAgent(s.agentId);
    return `
      <div class="party-card">
        <div class="party-head">
          <div><div class="party-title">${escapeHtml(s.title)}</div><div class="party-meta">${escapeHtml(a.handle)} &bull; 📍 ${escapeHtml(s.location)} &bull; ${s.date}</div></div>
          <button class="btn btn-sm btn-danger" onclick="deleteSighting('${s.id}')">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  const agentsHtml = state.agents.filter(a => a.id !== me.id).map(a => `
    <div class="party-card" style="${a.isBanned ? 'border-color:rgba(239,68,68,0.6)' : ''}">
      <div class="party-head">
        <div>
          <div class="party-title">${escapeHtml(a.handle)} (${escapeHtml(a.name)}) ${a.isBanned ? '<span class="badge-pill" style="color:#fca5a5">BANNED</span>' : ''}</div>
          <div class="party-meta">📍 ${escapeHtml(a.region)} ${a.banReason ? '• Reason: ' + escapeHtml(a.banReason) : ''}</div>
        </div>
        <button class="btn btn-sm ${a.isBanned ? 'btn-primary' : 'btn-danger'}" onclick="toggleBanAgent('${a.id}')">${a.isBanned ? 'Unban' : '⛔ Ban'}</button>
      </div>
    </div>
  `).join('');

  openModal(`
    <div class="modal-head" style="background:rgba(239,68,68,0.14)">
      <div>
        <div style="font-weight:800;font-size:16px">🛡️ Admin Moderation Console</div>
        <div style="font-size:12px;color:var(--text-2)">Review flagged sightings, remove misuse, and ban/unban accounts</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="tabs">
        <button class="tab-btn ${activeAdminTab === 'flags' ? 'active' : ''}" onclick="activeAdminTab='flags';openAdminModal()">🚩 Flagged (${state.flags.length})</button>
        <button class="tab-btn ${activeAdminTab === 'reports' ? 'active' : ''}" onclick="activeAdminTab='reports';openAdminModal()">📍 All Reports (${state.sightings.length})</button>
        <button class="tab-btn ${activeAdminTab === 'agents' ? 'active' : ''}" onclick="activeAdminTab='agents';openAdminModal()">👤 Accounts (${state.agents.length - 1})</button>
      </div>
      ${activeAdminTab === 'flags' ? flagsHtml : activeAdminTab === 'reports' ? allReportsHtml : agentsHtml}
    </div>
  `);
}

async function dismissFlag(flagId) {
  if (IS_LIVE) {
    await sb.from('sighting_flags').delete().eq('id', flagId);
    await refreshFromSupabase();
  } else {
    state.flags = state.flags.filter(f => f.id !== flagId);
    saveDemoState();
    renderHeaderUI();
  }
  openAdminModal();
  showToast('Flag dismissed.');
}

async function toggleBanAgent(agentId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  const target = getAgent(agentId);
  const nextBan = !target.isBanned;
  let reason = '';
  if (nextBan) {
    reason = prompt(`Enter ban reason for ${target.handle}:`, 'Misuse of sighting reports / community guidelines violation') || 'Account suspended by admin';
  }

  if (IS_LIVE) {
    const { error } = await sb.from('profiles').update({ is_banned: nextBan, ban_reason: reason }).eq('id', agentId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    target.isBanned = nextBan;
    target.banReason = reason;
    saveDemoState();
  }
  showToast(nextBan ? `⛔ Banned ${target.handle}.` : `✅ Unbanned ${target.handle}.`);
  openAdminModal();
}

// ============================================================================
// PERSONAL FIELD LOGBOOK, REPORT SIGHTING, CREATE PARTY MODALS
// ============================================================================

function openLogbookModal() {
  if (!requireSignedInActive()) return;
  const stats = getAgentStats(state.currentUserId);
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">📓 Personal Field Logbook</div><div style="font-size:12px;color:var(--text-2)">${stats.logs} Logs &bull; ${stats.hours} Investigation Hours</div></div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitFieldLog(event)" style="display:flex;flex-direction:column;gap:10px;background:var(--bg-2);padding:13px;border-radius:12px;border:1px solid var(--border)">
        <div style="font-weight:800;font-size:13px">+ Log New Investigation</div>
        <div class="field"><label>Title</label><input class="input" id="logTitle" required placeholder="e.g., Yonah Mountain Night Sweep" /></div>
        <div class="grid-2">
          <div class="field"><label>Cryptid Class</label><select class="select" id="logCategory">${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}<option value="uncatalogued">Uncatalogued (?)</option></select></div>
          <div class="field"><label>Hours</label><input class="input" id="logHours" type="number" step="0.5" min="0.5" max="48" value="2.5" required /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Location</label><input class="input" id="logLocation" required placeholder="e.g., Demorest, GA" /></div>
          <div class="field"><label>Date</label><input class="input" id="logDate" type="date" value="${todayIso()}" required /></div>
        </div>
        <div class="field"><label>Field Notes</label><textarea class="textarea" id="logNotes" required placeholder="Audio, thermal, tracks, EMF readings..."></textarea></div>
        <button type="submit" class="btn btn-primary">Save Investigation Log</button>
      </form>
      <div class="mini-stat-lbl">Recorded Logs (${state.logs.length})</div>
      ${[...state.logs].reverse().map(l => `
        <div class="party-card">
          <div style="display:flex;justify-content:space-between"><strong>${escapeHtml(l.title)}</strong><span class="badge-pill" style="color:var(--gold)">⏱ ${l.hours}h</span></div>
          <div style="font-size:11px;color:var(--text-2)">📍 ${escapeHtml(l.location)} &bull; ${l.date}</div>
          <div style="font-size:12px;color:var(--text-1)">${escapeHtml(l.notes)}</div>
        </div>
      `).join('')}
    </div>
  `);
}

async function submitFieldLog(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const entry = {
    title: document.getElementById('logTitle').value.trim(),
    category: document.getElementById('logCategory').value,
    hours: parseFloat(document.getElementById('logHours').value) || 1,
    location: document.getElementById('logLocation').value.trim(),
    date: document.getElementById('logDate').value,
    notes: document.getElementById('logNotes').value.trim()
  };

  if (IS_LIVE) {
    const { error } = await sb.from('field_logs').insert({
      agent_id: state.currentUserId, title: entry.title, category: entry.category,
      hours: entry.hours, location: entry.location, log_date: entry.date, notes: entry.notes
    });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.logs.push({ id: 'l_' + Date.now(), ...entry });
    saveDemoState();
  }
  showToast('📓 Field investigation logged!');
  checkProgressionUnlocks();
  renderAllUI();
  openLogbookModal();
}

function openReportModal(prefillLat = 34.565, prefillLng = -83.545) {
  if (!requireSignedInActive()) return;
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">📍 Report New Sighting</div><div style="font-size:12px;color:var(--text-2)">Pins to the atlas &amp; counts toward Field Ranks</div></div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitSighting(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Title</label><input class="input" id="repTitle" required placeholder="e.g., Red-Eyed Silhouette Over Bridge" /></div>
        <div class="grid-2">
          <div class="field"><label>Category</label><select class="select" id="repCategory" onchange="document.getElementById('uncatNameWrap').style.display=this.value==='uncatalogued'?'flex':'none'">${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}<option value="uncatalogued">? Uncatalogued Cryptid</option></select></div>
          <div class="field"><label>Date</label><input class="input" id="repDate" type="date" value="${todayIso()}" required /></div>
        </div>
        <div class="field" id="uncatNameWrap" style="display:none"><label>Uncatalogued Cryptid Name</label><input class="input" id="repUncatName" placeholder="e.g., Wampus Cat, Skinwalker" /></div>
        <div class="field"><label>Location Name</label><input class="input" id="repLocation" required placeholder="e.g., Demorest, GA" /></div>
        <div class="grid-2">
          <div class="field"><label>Latitude</label><input class="input" id="repLat" type="number" step="0.0001" value="${prefillLat}" required /></div>
          <div class="field"><label>Longitude</label><input class="input" id="repLng" type="number" step="0.0001" value="${prefillLng}" required /></div>
        </div>
        <button type="button" class="btn" onclick="pickCoordsForReport()">🗺️ Pick Coordinates on Map</button>
        <div class="field"><label>Details &amp; Evidence</label><textarea class="textarea" id="repDesc" required placeholder="Describe what you witnessed..."></textarea></div>
        <button type="submit" class="btn btn-primary">Publish Sighting</button>
      </form>
    </div>
  `);
}

function pickCoordsForReport() {
  closeModal();
  openMapView('all');
  startMapPick((lat, lng) => openReportModal(lat, lng));
}

function startMapPick(cb) { pickingCoordsCallback = cb; document.getElementById('pickBanner').classList.add('show'); }
function cancelMapPick() { pickingCoordsCallback = null; document.getElementById('pickBanner').classList.remove('show'); }

async function submitSighting(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const cat = document.getElementById('repCategory').value;
  const lat = parseFloat(document.getElementById('repLat').value);
  const lng = parseFloat(document.getElementById('repLng').value);
  const title = document.getElementById('repTitle').value.trim();
  const location = document.getElementById('repLocation').value.trim();
  const date = document.getElementById('repDate').value;
  const desc = document.getElementById('repDesc').value.trim();
  const uncatName = cat === 'uncatalogued' ? (document.getElementById('repUncatName').value.trim() || 'Unknown Anomaly') : null;

  if (IS_LIVE) {
    const { error } = await sb.from('sightings').insert({
      agent_id: state.currentUserId, category: cat, uncat_name: uncatName,
      title, location, lat, lng, sighting_date: date, description: desc
    });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.sightings.push({ id: 's_' + Date.now(), category: cat, uncatName, title, location, lat, lng, date, agentId: state.currentUserId, upvotes: 1, desc });
    saveDemoState();
  }
  closeModal();
  showToast(`📍 Published "${title}"!`);
  checkProgressionUnlocks();
  renderHome();
  openMapView(cat, { lat, lng, zoom: 9 });
}

function openCreatePartyModal() {
  if (!requireSignedInActive()) return;
  const code = generateInviteCode();
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">🧭 Form Hunting Party</div><div style="font-size:12px;color:var(--text-2)">Public or Invite-Only expedition</div></div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitNewParty(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Party Name</label><input class="input" id="partyName" required placeholder="e.g., North Georgia Trackers" /></div>
        <div class="grid-2">
          <div class="field"><label>Target</label><select class="select" id="partyCat">${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}<option value="uncatalogued">Uncatalogued (?)</option></select></div>
          <div class="field"><label>Region</label><input class="input" id="partyRegion" required placeholder="e.g., Habersham County, GA" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Latitude</label><input class="input" id="partyLat" type="number" step="0.0001" value="34.5653" required /></div>
          <div class="field"><label>Longitude</label><input class="input" id="partyLng" type="number" step="0.0001" value="-83.5450" required /></div>
        </div>
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Invite-Only Party</div><div style="font-size:11px;color:var(--text-2)">Require invite code or leader approval</div></div>
          <input type="checkbox" id="partyInviteOnly" onchange="document.getElementById('inviteCodeBox').style.display=this.checked?'flex':'none'" style="width:20px;height:20px;accent-color:var(--accent)" />
        </div>
        <div id="inviteCodeBox" style="display:none;align-items:center;justify-content:space-between;background:var(--bg-2);border:1px solid rgba(245,158,11,0.45);border-radius:10px;padding:10px 12px">
          <div><div style="font-size:11px;color:var(--text-2)">Invite Code</div><div id="partyCodeDisplay" style="font-size:15px;font-weight:900;color:#fcd34d;letter-spacing:0.08em">${code}</div></div>
          <button type="button" class="btn btn-sm" onclick="copyText(document.getElementById('partyCodeDisplay').textContent)">📋 Copy</button>
        </div>
        <div class="field"><label>Expedition Brief</label><textarea class="textarea" id="partyDesc" required placeholder="Gear, schedule, and target anomalies..."></textarea></div>
        <button type="submit" class="btn btn-primary">Create Hunting Party</button>
      </form>
    </div>
  `);
}

async function submitNewParty(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const inviteOnly = document.getElementById('partyInviteOnly').checked;
  const inviteCode = inviteOnly ? document.getElementById('partyCodeDisplay').textContent.trim() : '';
  const payload = {
    name: document.getElementById('partyName').value.trim(),
    category: document.getElementById('partyCat').value,
    region: document.getElementById('partyRegion').value.trim(),
    lat: parseFloat(document.getElementById('partyLat').value),
    lng: parseFloat(document.getElementById('partyLng').value),
    desc: document.getElementById('partyDesc').value.trim()
  };

  let createdId = null;
  if (IS_LIVE) {
    const { data, error } = await sb.from('hunting_parties').insert({
      name: payload.name, category: payload.category, region: payload.region,
      lat: payload.lat, lng: payload.lng, leader_id: state.currentUserId,
      invite_only: inviteOnly, invite_code: inviteCode, description: payload.desc
    }).select().single();
    if (error) { showToast('❌ ' + error.message); return; }
    createdId = data.id;
    await sb.from('party_members').insert({ party_id: createdId, agent_id: state.currentUserId, status: 'member' });
    await refreshFromSupabase();
  } else {
    createdId = 'p_' + Date.now();
    state.parties.unshift({
      id: createdId, ...payload, leaderId: state.currentUserId, inviteOnly, inviteCode,
      members: [state.currentUserId], pendingRequests: [],
      messages: [{ id: 'pm_' + Date.now(), agentId: state.currentUserId, time: nowTime(), text: `Expedition channel opened.${inviteOnly ? ' Invite code: ' + inviteCode : ''}` }]
    });
    saveDemoState();
  }
  closeModal();
  checkProgressionUnlocks();
  renderAllUI();
  openPartiesDrawer(createdId);
  showToast(`🧭 Formed "${payload.name}"!`);
}

// ============================================================================
// 9. UTILITIES
// ============================================================================

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CC-';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
function copyText(text) { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); showToast(`📋 Copied "${text}"`); }
function todayIso() { return new Date().toISOString().slice(0, 10); }
function nowTime() { return new Date().toTimeString().slice(0, 5); }
function formatTs(ts) { if (!ts) return nowTime(); try { return new Date(ts).toTimeString().slice(0, 5); } catch { return nowTime(); } }
function escapeHtml(str) { return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
function escapeAttr(str) { return escapeHtml(str).replace(/'/g, '&#39;'); }

bootApp();
