/**
 * ============================================================================
 * CREATURE CARTOGRAPHY v6.7 — DUAL-MODE APPLICATION ENGINE
 * ============================================================================
 * - Live Cloud Mode (Supabase) + Offline Demo Mode
 * - Slim Header + Slide-Out Side Menu (Settings, Logs, Reports, DMs, Alerts, Help, Terms)
 * - Separate Personal Field Journal (with Multi-Photos & Chat Linking) & Sighting Reports Archive
 * - Photo Attachments & Linked Field Logs in Hunting Party Threads and 1-on-1 DMs
 * - Case-Insensitive Unique Usernames, Display Names & Hunting Party Thread Names
 * - 12 Themed Profile Avatars + Pin Reporting (Doxxing / Trespassing / Copyright)
 * - First-Time User Interactive Tutorial & Terms of Use
 */

const {
  PARTY_ROLES,
  EVIDENCE_TIERS = [],
  PARTY_SKINS = [],
  AVATAR_PRESETS = [],
  PIN_REPORT_REASONS = [],
  CATEGORIES,
  LEXICON_ENTRIES = [],
  RANKS,
  TITLES,
  SEED_AGENTS,
  ARCHIVAL_SIGHTINGS,
  SEED_PARTIES,
  SEED_LOGS,
  SEED_DMS,
  SEED_FLAGS
} = window.CC_DATA;

const CONFIG = window.CC_CONFIG || {};
const STORAGE_KEY = 'creature_cartography_v2_demo';
const ARCHIVAL_UPVOTES_KEY = 'creature_cartography_v2_archival_upvotes';
const TUTORIAL_SEEN_KEY = 'creature_cartography_v6_tutorial_seen';
const NOTIF_PREFS_KEY = 'creature_cartography_v4_notif_prefs';
const NOTIF_LOG_KEY = 'creature_cartography_v4_notifs';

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
  feedbackItems: [],
  feedbackUpvotedIds: [],
  communityLexicon: [],
  comments: [],
  partyChecklists: {},
  spotlight: {
    id: 'current',
    eyebrow: '🌟 Weekly Regional Spotlight',
    title: 'Appalachian Ridge & Georgia Piedmont Watch',
    body: 'Log verified public-land sightings, corroborate regional reports, or team up with a local Hunting Party across Tallulah Gorge, Cohutta Wilderness, Chickamauga, and the Blue Ridge corridor.',
    category: 'all',
    lat: 34.7393,
    lng: -83.3935,
    zoom: 7,
    isActive: true
  },
  upvotedIds: [],
  archivalUpvotedIds: loadArchivalUpvotes(),
  accessGrants: {},
  incomingAccessReqs: [],
  unlockedRankLevel: 2,
  unlockedTitleIds: ['night_owl']
};

// Runtime UI State
let activeView = 'home'; // home | map | lexicon | logs | reports
let reportsArchiveTab = 'mine'; // mine | community | archival
let map = null;
let markersLayer = null;
let partyMarkersLayer = null;
let triangulationLayer = null;
let nearMeLayer = null;
let activeNearMe = null;
let silentPlaySyncedForUser = null;
let activeTriangulation = null;
let lastComputedTriangulation = null;
let lexiconFilter = 'all';
let deferredInstallPrompt = null;
let swRegistration = null;
let notifPrefs = loadNotifPrefs();
let localNotifications = loadLocalNotifs();
let currentCategory = 'all';
let activeSubCardId = null;
let filterMode = 'highlight';
let showArchival = true;
let showUncatalogued = true;
let showPartyPins = true;
let dossierOpen = false;
let pickingCoordsCallback = null;
let activePartyTab = 'all';
let activePartyChatId = null;
let partyRosterExpanded = false;
let partyBoardExpanded = true;
let selectedPartySkinDraft = 'default';
let activeSettingsTab = 'general';
let _refreshTimer = null;
let _refreshInFlight = null;
let _refreshQueued = false;
let _markerRafId = null;
let editingPartyMsgId = null;
let activeDmAgentId = null;
let activeAdminTab = 'flags';
let activeHelpTab = 'guide';
let pendingLexiconImageDataUrl = '';
let pendingReportImageDataUrl = '';
let pendingPartyPhotoDataUrl = '';
let pendingDmPhotoDataUrl = '';
let pendingPartyLogRef = null;
let pendingDmLogRef = null;
let pendingLogImages = [];
let editingLogId = null;
let selectedAuthAvatarPreset = 'compass';
let selectedEditAvatarPreset = 'compass';
let tutorialStep = 0;
let realtimeChannel = null;
const plateCache = {};
const linkedLogCache = {};

// ============================================================================
// 1. BOOT, VIEW ROUTING & DATA SYNC (DEMO VS LIVE SUPABASE)
// ============================================================================

function loadArchivalUpvotes() {
  try {
    const raw = localStorage.getItem(ARCHIVAL_UPVOTES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveArchivalUpvotes() {
  try { localStorage.setItem(ARCHIVAL_UPVOTES_KEY, JSON.stringify(state.archivalUpvotedIds)); } catch (e) {}
}

function switchView(viewName) {
  closeAllDrawers();
  activeView = viewName;
  const viewMap = {
    home: 'homeView',
    map: 'mapView',
    lexicon: 'lexiconView',
    logs: 'logsView',
    reports: 'reportsView'
  };
  Object.entries(viewMap).forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', k === viewName);
  });
  const mobTab = ['home', 'map', 'lexicon'].includes(viewName) ? viewName : 'menu';
  setActiveMobileNav(mobTab);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function bootApp() {
  const modeChip = document.getElementById('modeChip');
  const livePill = document.getElementById('liveSyncPill');
  if (IS_LIVE) {
    if (modeChip) { modeChip.textContent = 'Live Cloud'; modeChip.className = 'mode-chip live'; }
    if (livePill) livePill.style.display = 'inline-flex';
    await initSupabaseMode();
  } else {
    if (modeChip) { modeChip.textContent = 'Demo Mode'; modeChip.className = 'mode-chip demo'; }
    if (livePill) livePill.style.display = 'none';
    loadDemoState();
    renderAllUI();
  }
  maybeShowFirstTimeTutorial();
}

function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsedDemo = JSON.parse(raw);
      state = {
        ...state,
        ...parsedDemo,
        currentUserId: 'nightscout',
        archivalUpvotedIds: loadArchivalUpvotes(),
        feedbackItems: parsedDemo.feedbackItems || [],
        feedbackUpvotedIds: parsedDemo.feedbackUpvotedIds || [],
        communityLexicon: parsedDemo.communityLexicon || []
      };
      // Ensure existing demo agents have avatarPreset and logs have images[]
      state.agents.forEach(a => {
        if (!a.avatarPreset) {
          const seed = SEED_AGENTS.find(s => s.id === a.id);
          a.avatarPreset = (seed && seed.avatarPreset) || 'compass';
        }
      });
      state.parties.forEach(p => {
        if (!p.threadSkin) p.threadSkin = 'default';
        if (!Array.isArray(p.checklist)) p.checklist = [];
      });
      if (!state.spotlight) {
        state.spotlight = {
          id: 'current',
          eyebrow: '🌟 Weekly Regional Spotlight',
          title: 'Appalachian Ridge & Georgia Piedmont Watch',
          body: 'Log verified public-land sightings, corroborate regional reports, or team up with a local Hunting Party across Tallulah Gorge, Cohutta Wilderness, Chickamauga, and the Blue Ridge corridor.',
          category: 'all',
          lat: 34.7393,
          lng: -83.3935,
          zoom: 7,
          isActive: true
        };
      }
      state.logs.forEach(l => {
        if (!Array.isArray(l.images)) l.images = l.imageUrl ? [l.imageUrl] : [];
      });
      return;
    }
  } catch (e) {}
  state = {
    currentUserId: 'nightscout',
    agents: JSON.parse(JSON.stringify(SEED_AGENTS)),
    sightings: [],
    parties: JSON.parse(JSON.stringify(SEED_PARTIES)),
    logs: JSON.parse(JSON.stringify(SEED_LOGS)),
    dms: JSON.parse(JSON.stringify(SEED_DMS)),
    flags: JSON.parse(JSON.stringify(SEED_FLAGS)),
    feedbackItems: [
      { id: 'fb_seed_1', userId: 'pointpleasant_v', kind: 'suggestion', category: 'New Haunted Location', severity: 'Normal', title: 'Add Moon River Brewing Co. & Bonaventure Cemetery (Savannah, GA)', description: 'Both Savannah landmarks have extensive historical documentation and would pair well with Sorrel-Weed House and Old Candler Hospital.', status: 'planned', adminResponse: 'Queued for the next Southeast Georgia Haunted expansion!', upvotes: 14, date: '2026-12-15' },
      { id: 'fb_seed_2', userId: 'cascadia_pine', kind: 'suggestion', category: 'Map / Triangulation', severity: 'Normal', title: 'Offline Topo Map Caching for No-Signal Mountain Sweeps', description: 'Allow downloading a 25-mile map tile pack before heading into Cohutta Wilderness or Bluff Creek where cell reception drops.', status: 'reviewing', adminResponse: '', upvotes: 19, date: '2026-12-15' },
      { id: 'fb_seed_3', userId: 'waverly_echo', kind: 'suggestion', category: 'New Cryptid / Folklore', severity: 'Normal', title: 'Add Bell Witch Cave & Cherokee Raven Mocker Bestiary Monographs', description: 'Expand the Appalachian Bestiary section with full historical protocols for the Raven Mocker and Spear-Finger.', status: 'in_progress', adminResponse: 'Writing primary folklore dossiers now.', upvotes: 11, date: '2026-12-15' }
    ],
    feedbackUpvotedIds: [],
    communityLexicon: [],
    upvotedIds: [],
    archivalUpvotedIds: loadArchivalUpvotes(),
    accessGrants: {},
    incomingAccessReqs: [],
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
    if (state.currentUserId && typeof silentRestorePlayPurchases === 'function') silentRestorePlayPurchases();
  });

  await refreshFromSupabase();
  setupRealtime();
  if (state.currentUserId && typeof silentRestorePlayPurchases === 'function') silentRestorePlayPurchases();
}

function scheduleSupabaseRefresh(delayMs = 280) {
  if (!IS_LIVE) return;
  if (_refreshTimer) clearTimeout(_refreshTimer);
  _refreshTimer = setTimeout(() => {
    _refreshTimer = null;
    refreshFromSupabase();
  }, delayMs);
}

async function refreshFromSupabase() {
  if (!IS_LIVE) return;
  if (_refreshInFlight) {
    _refreshQueued = true;
    return _refreshInFlight;
  }
  _refreshInFlight = (async () => {
    try {
      const [
        { data: profiles },
        { data: sightings },
        { data: upvotes },
        { data: parties },
        { data: members },
        commentRes,
        checklistRes,
        quotaRes,
        secretsRes,
        spotlightRes
      ] = await Promise.all([
        sb.from('profiles').select('*'),
        sb.from('sightings').select('*').order('created_at', { ascending: true }),
        sb.from('sighting_upvotes').select('*'),
        sb.from('hunting_parties').select('*').order('created_at', { ascending: false }),
        sb.from('party_members').select('*'),
        sb.from('sighting_comments').select('*').order('created_at', { ascending: true }).then(r => r, e => ({ data: null, error: e })),
        sb.from('party_checklist').select('*').order('created_at', { ascending: true }).then(r => r, e => ({ data: null, error: e })),
        state.currentUserId ? sb.rpc('get_triangulation_quota').then(r => r, e => ({ data: null, error: e })) : Promise.resolve({ data: null }),
        state.currentUserId ? sb.from('party_secrets').select('party_id, invite_code').then(r => r, e => ({ data: null, error: e })) : Promise.resolve({ data: null }),
        sb.from('app_spotlights').select('*').eq('id', 'current').maybeSingle().then(r => r, e => ({ data: null, error: e }))
      ]);

      const upvoteCounts = {};
      const myUpvotes = [];
      (upvotes || []).forEach(u => {
        upvoteCounts[u.sighting_id] = (upvoteCounts[u.sighting_id] || 0) + 1;
        if (state.currentUserId && u.user_id === state.currentUserId) myUpvotes.push(u.sighting_id);
      });
      state.upvotedIds = myUpvotes;

      const liveAgents = (profiles || []).map(p => ({
        id: p.id,
        handle: p.handle,
        name: p.display_name,
        initials: p.initials || 'FA',
        color: p.avatar_color || '#0284c7',
        avatarPreset: p.avatar_preset || 'compass',
        region: p.region || 'Unassigned Sector',
        gear: p.gear || '',
        bio: p.bio || '',
        isPrivate: Boolean(p.is_private),
        accessGranted: false,
        equippedTitle: p.equipped_title || 'night_owl',
        isProBadge: Boolean(p.is_pro_badge),
        isAdmin: Boolean(p.is_admin),
        isBanned: Boolean(p.is_banned),
        banReason: p.ban_reason || '',
        baseUpvotes: 0,
        baseReports: 0,
        baseUncatReports: 0,
        baseLogs: p.total_logs || 0,
        baseHours: Number(p.total_hours || 0)
      }));

      const archiveAgent = SEED_AGENTS.find(a => a.id === 'cc_archives');
      state.agents = archiveAgent ? [...liveAgents, archiveAgent] : liveAgents;

      state.sightings = (sightings || []).map(s => ({
        id: s.id,
        isArchival: false,
        era: 'Live',
        category: s.category,
        subType: s.sub_type || undefined,
        uncatName: s.uncat_name || undefined,
        evidenceType: s.evidence_type || 'Eyewitness',
        title: s.title,
        location: s.location,
        lat: s.lat,
        lng: s.lng,
        date: s.sighting_date,
        agentId: s.agent_id,
        upvotes: upvoteCounts[s.id] || 0,
        desc: s.description,
        imageUrl: s.image_url || '',
        pulseUntil: s.pulse_until || null,
        updatedAt: s.updated_at || null,
        isHidden: Boolean(s.is_hidden),
        flagCount: Number(s.flag_count || 0)
      }));

      if (commentRes && !commentRes.error && commentRes.data) {
        state.comments = commentRes.data.map(c => ({
          id: c.id,
          sightingId: c.sighting_id || c.archival_sighting_id,
          agentId: c.agent_id,
          body: c.body,
          time: formatTs(c.created_at),
          date: (c.created_at || '').slice(0, 10)
        }));
      }

      const checklistByParty = {};
      if (checklistRes && !checklistRes.error && checklistRes.data) {
        checklistRes.data.forEach(item => {
          checklistByParty[item.party_id] = checklistByParty[item.party_id] || [];
          checklistByParty[item.party_id].push({
            id: item.id,
            partyId: item.party_id,
            authorId: item.author_id,
            label: item.label,
            tag: item.tag || 'Objective',
            isDone: Boolean(item.is_done),
            doneBy: item.done_by || null
          });
        });
      }

      if (quotaRes && quotaRes.data && typeof syncQuotaFromServer === 'function') {
        syncQuotaFromServer(quotaRes.data);
      }

      const membersByParty = {};
      const pendingByParty = {};
      const bannedByParty = {};
      const banReasonsByParty = {};
      const rolesByParty = {};
      (members || []).forEach(m => {
        if (m.status === 'member') {
          membersByParty[m.party_id] = membersByParty[m.party_id] || [];
          membersByParty[m.party_id].push(m.agent_id);
          rolesByParty[m.party_id] = rolesByParty[m.party_id] || {};
          rolesByParty[m.party_id][m.agent_id] = m.role || 'Scout';
        } else if (m.status === 'banned') {
          bannedByParty[m.party_id] = bannedByParty[m.party_id] || [];
          bannedByParty[m.party_id].push(m.agent_id);
          banReasonsByParty[m.party_id] = banReasonsByParty[m.party_id] || {};
          banReasonsByParty[m.party_id][m.agent_id] = m.ban_reason || '';
        } else {
          pendingByParty[m.party_id] = pendingByParty[m.party_id] || [];
          pendingByParty[m.party_id].push(m.agent_id);
        }
      });

      const oldMsgMap = {};
      const oldChecklistMap = {};
      state.parties.forEach(p => {
        oldMsgMap[p.id] = p.messages || [];
        oldChecklistMap[p.id] = p.checklist || [];
      });

      const partySecretsMap = {};
      if (secretsRes && !secretsRes.error && Array.isArray(secretsRes.data)) {
        secretsRes.data.forEach(sec => {
          if (sec && sec.party_id) partySecretsMap[sec.party_id] = sec.invite_code || '';
        });
      }

      if (spotlightRes && !spotlightRes.error && spotlightRes.data) {
        const sp = spotlightRes.data;
        state.spotlight = {
          id: sp.id || 'current',
          eyebrow: sp.eyebrow || '🌟 Weekly Regional Spotlight',
          title: sp.title || 'Regional Watch',
          body: sp.body || '',
          category: sp.category || 'all',
          lat: Number(sp.lat ?? 34.7393),
          lng: Number(sp.lng ?? -83.3935),
          zoom: Number(sp.zoom || 7),
          isActive: Boolean(sp.is_active)
        };
      }

      state.parties = (parties || []).map(p => {
        const mList = membersByParty[p.id] || [];
        if (p.leader_id && !mList.includes(p.leader_id)) mList.unshift(p.leader_id);
        const rMap = rolesByParty[p.id] || {};
        if (p.leader_id && !rMap[p.leader_id]) rMap[p.leader_id] = 'Leader';
        return {
          id: p.id,
          name: p.name,
          category: p.category,
          region: p.region,
          lat: p.lat,
          lng: p.lng,
          leaderId: p.leader_id,
          inviteOnly: Boolean(p.invite_only),
          inviteCode: partySecretsMap[p.id] || p.invite_code || '',
          pinnedTopic: p.pinned_topic || '',
          threadSkin: p.thread_skin || 'default',
          members: mList,
          memberRoles: rMap,
          pendingRequests: pendingByParty[p.id] || [],
          bannedMembers: bannedByParty[p.id] || [],
          banReasons: banReasonsByParty[p.id] || {},
          checklist: checklistByParty[p.id] || oldChecklistMap[p.id] || [],
          desc: p.description,
          messages: oldMsgMap[p.id] || []
        };
      });

      if (activePartyChatId && state.currentUserId) {
        const curParty = state.parties.find(x => x.id === activePartyChatId);
        const meObj = state.agents.find(a => a.id === state.currentUserId);
        const isMeAdmin = Boolean(meObj && meObj.isAdmin);
        if (curParty && !isMeAdmin && curParty.leaderId !== state.currentUserId && !curParty.members.includes(state.currentUserId)) {
          const wasBanned = (curParty.bannedMembers || []).includes(state.currentUserId);
          activePartyChatId = null;
          showToast(wasBanned ? `⛔ You were banned from "${curParty.name}".` : `You are no longer in "${curParty.name}".`);
        }
      }

      if (state.currentUserId) {
        const [{ data: logs }, { data: dms }, { data: outReqs }, { data: inReqs }, { data: flags }] = await Promise.all([
          sb.from('field_logs').select('*').eq('agent_id', state.currentUserId).order('created_at', { ascending: true }),
          sb.from('direct_messages').select('*').or(`sender_id.eq.${state.currentUserId},recipient_id.eq.${state.currentUserId}`).order('created_at', { ascending: true }),
          sb.from('profile_access_requests').select('*').eq('requester_id', state.currentUserId),
          sb.from('profile_access_requests').select('*').eq('target_agent_id', state.currentUserId).eq('status', 'pending'),
          sb.from('sighting_flags').select('*').order('created_at', { ascending: false })
        ]);

        state.logs = (logs || []).map(l => {
          const imgs = Array.isArray(l.images) && l.images.length ? l.images : (l.image_url ? [l.image_url] : []);
          return {
            id: l.id,
            title: l.title,
            category: l.category,
            location: l.location,
            date: l.log_date,
            hours: Number(l.hours),
            notes: l.notes,
            images: imgs
          };
        });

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
            imageUrl: m.image_url || '',
            logRef: m.log_ref || null,
            coords: m.coord_lat != null ? { lat: m.coord_lat, lng: m.coord_lng, label: m.coord_label || 'Waypoint' } : null
          });
        });
        state.dms = dmMap;

        state.accessGrants = {};
        (outReqs || []).forEach(r => { state.accessGrants[r.target_agent_id] = r.status; });
        state.incomingAccessReqs = (inReqs || []).map(r => ({ requesterId: r.requester_id, status: r.status }));

        state.flags = (flags || []).map(f => ({
          id: f.id,
          sightingId: f.sighting_id || f.archival_sighting_id || '',
          reasonCategory: f.reason_category || 'Reported Pin',
          reporterId: f.reporter_id,
          reason: f.reason,
          date: (f.created_at || '').slice(0, 10)
        }));

        if (activePartyChatId) await loadPartyMessagesLive(activePartyChatId);
      } else {
        state.logs = [];
        state.dms = {};
        state.flags = [];
        state.incomingAccessReqs = [];
        if (typeof resetQuotaForGuest === 'function') resetQuotaForGuest();
  silentPlaySyncedForUser = null;
      }

      // Live Feedback, Suggestion Voting & Community Lexicon
      try {
        const [
          { data: fbRows, error: fbErr },
          { data: fbVotes },
          { data: commLex, error: lexErr }
        ] = await Promise.all([
          sb.from('feedback_items').select('*').order('created_at', { ascending: false }),
          sb.from('feedback_upvotes').select('*'),
          sb.from('community_lexicon').select('*').order('created_at', { ascending: false })
        ]);

        if (!fbErr && fbRows) {
          const fbCounts = {};
          const myFbVotes = [];
          (fbVotes || []).forEach(v => {
            fbCounts[v.feedback_id] = (fbCounts[v.feedback_id] || 0) + 1;
            if (state.currentUserId && v.user_id === state.currentUserId) myFbVotes.push(v.feedback_id);
          });
          state.feedbackUpvotedIds = myFbVotes;
          state.feedbackItems = fbRows.map(r => ({
            id: r.id,
            userId: r.user_id,
            kind: r.kind,
            category: r.category || 'General',
            severity: r.severity || 'Normal',
            title: r.title,
            description: r.description,
            deviceInfo: r.device_info || '',
            status: r.status || (r.kind === 'bug' ? 'open' : 'submitted'),
            adminResponse: r.admin_response || '',
            upvotes: fbCounts[r.id] || 0,
            date: (r.created_at || '').slice(0, 10)
          }));
        }

        if (!lexErr && commLex) {
          state.communityLexicon = commLex.map(l => ({
            id: l.id,
            authorId: l.author_id,
            name: l.name,
            subtitle: l.subtitle,
            group: l.entry_group || 'Community Lore',
            category: l.category || 'uncatalogued',
            matchQuery: l.match_query || l.name,
            color: l.color || '#38bdf8',
            threat: l.threat || 'Moderate',
            region: l.region || 'Global',
            era: l.era || 'Historical & Modern',
            etymology: l.etymology || '',
            morphology: l.morphology || '',
            summary: l.summary,
            lore: l.lore,
            strengths: Array.isArray(l.strengths) ? l.strengths : [],
            warnings: Array.isArray(l.warnings) ? l.warnings : [],
            weaknesses: Array.isArray(l.weaknesses) ? l.weaknesses : [],
            imageUrl: l.image_url || '',
            imageCaption: l.image_caption || '',
            status: l.status || 'pending',
            isCommunity: true,
            date: (l.created_at || '').slice(0, 10)
          }));
        }
      } catch (v5Err) {
        console.warn('Optional community tables sync skipped:', v5Err);
      }

      renderAllUI();
    } catch (err) {
      console.error('Supabase sync error:', err);
      showToast('⚠️ Could not reach Supabase. Check config.js and run supabase-schema.sql.');
    } finally {
      _refreshInFlight = null;
      if (_refreshQueued) {
        _refreshQueued = false;
        scheduleSupabaseRefresh(180);
      }
    }
  })();
  return _refreshInFlight;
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
      editedAt: m.edited_at || null,
      text: m.body,
      imageUrl: m.image_url || '',
      logRef: m.log_ref || null,
      coords: m.coord_lat != null ? { lat: m.coord_lat, lng: m.coord_lng, label: m.coord_label || 'Waypoint' } : null
    }));
  }
}

function setupRealtime() {
  if (!IS_LIVE) return;
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb
    .channel('cc-live-feed-v66')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sightings' }, (payload) => {
      if (payload.eventType === 'INSERT' && payload.new && payload.new.agent_id !== state.currentUserId) {
        const msg = `"${payload.new.title}" logged in ${payload.new.location}`;
        showToast(`📡 Live map updated: ${msg}`);
        pushAlertNotification('sightings', '📍 New Anomaly Sighting', msg, `/?view=map`);
      }
      scheduleSupabaseRefresh(260);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sighting_upvotes' }, () => scheduleSupabaseRefresh(260))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sighting_flags' }, () => scheduleSupabaseRefresh(300))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sighting_comments' }, () => scheduleSupabaseRefresh(220))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'party_checklist' }, () => scheduleSupabaseRefresh(220))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'party_messages' }, async (payload) => {
      const pid = (payload.new && payload.new.party_id) || (payload.old && payload.old.party_id);
      if (payload.eventType === 'INSERT' && payload.new && payload.new.agent_id !== state.currentUserId) {
        const p = state.parties.find(x => x.id === pid);
        const isMine = p && (p.members.includes(state.currentUserId) || p.leaderId === state.currentUserId);
        if (isMine) {
          const isTri = (payload.new.coord_label || '').includes('TRIANGULATED');
          pushAlertNotification(
            'parties',
            isTri ? `🎯 ${p.name}: Target Triangulated` : `🧭 ${p.name}`,
            payload.new.body || 'New party transmission',
            `/?party=${pid}`
          );
        }
      }
      if (activePartyChatId && (!pid || pid === activePartyChatId)) {
        await loadPartyMessagesLive(activePartyChatId);
        renderPartiesDrawer();
      }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'direct_messages' }, (payload) => {
      if (payload.eventType === 'INSERT' && payload.new && payload.new.recipient_id === state.currentUserId) {
        const sender = getAgent(payload.new.sender_id);
        pushAlertNotification('dms', `💬 DM from ${sender.handle}`, payload.new.body || 'New direct message', `/?dm=${sender.id}`);
      }
      scheduleSupabaseRefresh(220);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'hunting_parties' }, () => scheduleSupabaseRefresh(280))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'party_members' }, () => scheduleSupabaseRefresh(280))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback_items' }, (payload) => {
      const me = getMe();
      if (me && me.isAdmin && payload.eventType === 'INSERT' && payload.new && payload.new.user_id !== state.currentUserId) {
        const label = payload.new.kind === 'bug' ? '🐛 New Bug Report' : '💡 New Community Suggestion';
        pushAlertNotification('system', label, payload.new.title || 'New feedback item', '/');
      }
      scheduleSupabaseRefresh(350);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback_upvotes' }, () => scheduleSupabaseRefresh(350))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'community_lexicon' }, () => scheduleSupabaseRefresh(350))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_spotlights' }, () => scheduleSupabaseRefresh(250))
    .subscribe();
}

// ============================================================================
// 2. AVATARS, UNIQUE NAME VALIDATION & IMAGE COMPRESSION HELPERS
// ============================================================================

function getAvatarPresetObj(presetId) {
  if (!presetId || presetId === 'initials') return null;
  return AVATAR_PRESETS.find(p => p.id === presetId) || null;
}

function renderAvatarHtml(agent, sizePx = 28, extraStyle = '') {
  const a = agent || { initials: 'FA', color: '#475569', avatarPreset: 'compass' };
  const preset = getAvatarPresetObj(a.avatarPreset);
  const fontSize = Math.max(9, Math.round(sizePx * 0.4));
  if (preset) {
    return `<div class="avatar" style="width:${sizePx}px;height:${sizePx}px;background:${preset.bg};${extraStyle}" title="${escapeAttr(preset.name)}">${preset.svg}</div>`;
  }
  return `<div class="avatar" style="width:${sizePx}px;height:${sizePx}px;font-size:${fontSize}px;background:${escapeAttr(a.color || '#0284c7')};${extraStyle}">${escapeHtml(a.initials || 'FA')}</div>`;
}

function renderAvatarPickerGrid(selectedId, onSelectFnName) {
  const initialsSelected = selectedId === 'initials';
  return `
    <div class="avatar-grid">
      ${AVATAR_PRESETS.map(p => `
        <button type="button" class="avatar-option ${selectedId === p.id ? 'selected' : ''}" onclick="${onSelectFnName}('${p.id}')">
          <div class="avatar-option-pic">${p.svg}</div>
          <div class="avatar-option-name">${escapeHtml(p.name)}</div>
        </button>
      `).join('')}
      <button type="button" class="avatar-option ${initialsSelected ? 'selected' : ''}" onclick="${onSelectFnName}('initials')">
        <div class="avatar-option-pic" style="background:var(--bg-3);display:grid;place-items:center;font-weight:800;font-size:15px;color:#fff;border:1px solid var(--border-strong)">AB</div>
        <div class="avatar-option-name">Initials Only</div>
      </button>
    </div>
  `;
}

function normalizeHandle(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, '');
  if (!clean) return '';
  return clean.startsWith('@') ? clean : '@' + clean;
}

function isHandleTaken(handle, ignoreAgentId = null) {
  const norm = normalizeHandle(handle).toLowerCase();
  if (!norm || norm === '@') return false;
  return state.agents.some(a => a.id !== ignoreAgentId && normalizeHandle(a.handle).toLowerCase() === norm);
}

function isDisplayNameTaken(name, ignoreAgentId = null) {
  const norm = String(name || '').trim().toLowerCase();
  if (!norm) return false;
  return state.agents.some(a => a.id !== ignoreAgentId && String(a.name || '').trim().toLowerCase() === norm);
}

function isPartyNameTaken(name, ignorePartyId = null) {
  const norm = String(name || '').trim().toLowerCase();
  if (!norm) return false;
  return state.parties.some(p => p.id !== ignorePartyId && String(p.name || '').trim().toLowerCase() === norm);
}

function compressImageFile(file, maxW = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadCompressedImage(file, folder = 'uploads', maxW = 880, quality = 0.78) {
  const dataUrl = await compressImageFile(file, maxW, quality);
  if (!IS_LIVE || !state.currentUserId) return dataUrl;
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const uid = state.currentUserId;
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `${folder}/${uid}/${Date.now()}_${rand}.jpg`;
    const { error } = await sb.storage.from('cc-media').upload(path, blob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false
    });
    if (error) return dataUrl;
    const { data } = sb.storage.from('cc-media').getPublicUrl(path);
    return (data && data.publicUrl) ? data.publicUrl : dataUrl;
  } catch (e) {
    return dataUrl;
  }
}

function openImageLightbox(src, caption = '') {
  openModal(`
    <div class="modal-head">
      <div style="font-weight:800;font-size:15px">📷 Field Evidence Photo</div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body" style="align-items:center">
      <img class="lightbox-img" src="${escapeAttr(src)}" alt="Evidence photo" />
      ${caption ? `<div style="font-size:12px;color:var(--text-2);text-align:center">${escapeHtml(caption)}</div>` : ''}
    </div>
  `);
}

// ============================================================================
// 3. COMBINED SIGHTINGS & FIELD-EVIDENCE VISUAL PLATE GENERATOR
// ============================================================================

function getAllSightings(includeArchival = true) {
  const archival = includeArchival
    ? ARCHIVAL_SIGHTINGS.map(s => ({
        ...s,
        upvotes: s.upvotes + (state.archivalUpvotedIds.includes(s.id) ? 1 : 0)
      }))
    : [];
  return [...archival, ...state.sightings];
}

function getSightingById(id) {
  return getAllSightings(true).find(s => s.id === id) || null;
}

function getCategory(id) {
  return CATEGORIES.find(c => c.id === id);
}

function getSubCard(cat, subId) {
  if (!cat || !cat.subCards || !subId) return null;
  return cat.subCards.find(sc => sc.id === subId) || null;
}

function getSightingColor(s) {
  if (s.category === 'uncatalogued') return '#f59e0b';
  const cat = getCategory(s.category);
  if (cat && s.subType) {
    const sub = getSubCard(cat, s.subType);
    if (sub) return sub.color;
  }
  return cat ? cat.color : '#38bdf8';
}

function getSightingCategoryLabel(s) {
  if (s.category === 'uncatalogued') return `? ${s.uncatName || 'Uncatalogued'}`;
  const cat = getCategory(s.category);
  if (cat && s.subType) {
    const sub = getSubCard(cat, s.subType);
    if (sub) return `${cat.name.split('/')[0].trim()} • ${sub.shortName}`;
  }
  return cat ? cat.name : 'Anomaly';
}

function getSightingSilhouetteSvg(s, color) {
  if (s.category === 'uncatalogued') {
    return `<g transform="translate(215,28) scale(1.1)" opacity="0.88"><polygon points="32,4 58,32 32,60 6,32" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="2.5"/><text x="32" y="41" text-anchor="middle" fill="#fef3c7" font-size="28" font-weight="900" font-family="sans-serif">?</text></g>`;
  }
  const cat = getCategory(s.category);
  const sub = cat && s.subType ? getSubCard(cat, s.subType) : null;
  const rawSvg = (sub && sub.svg) || (cat && cat.svg) || '';
  const inner = rawSvg.replace(/^<svg[^>]*>/i, '').replace(/<\/svg>$/i, '');
  return `<g transform="translate(205,22) scale(1.45)" opacity="0.92">${inner}</g>`;
}

function getFallbackPlateUri(sightingOrId) {
  const s = typeof sightingOrId === 'string' ? getSightingById(sightingOrId) : sightingOrId;
  if (!s) return '';
  if (plateCache[s.id]) return plateCache[s.id];

  const color = getSightingColor(s);
  const isHist = s.era === 'Historical';
  const bgA = isHist ? '#14110e' : '#08101a';
  const bgB = isHist ? '#1f1812' : '#0f1c2e';
  const gridCol = isHist ? 'rgba(245,158,11,0.12)' : 'rgba(56,189,248,0.14)';
  const stamp = (s.caseCode || (s.isArchival ? 'ARCHIVE' : 'LIVE REPORT')).toUpperCase();
  const evidence = (s.evidenceType || (s.isArchival ? 'Field Plate' : 'Live Sighting')).toUpperCase();
  const coords = `${Number(s.lat).toFixed(2)}, ${Number(s.lng).toFixed(2)}`;
  const sil = getSightingSilhouetteSvg(s, color);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="210" viewBox="0 0 480 210">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgA}"/>
        <stop offset="100%" stop-color="${bgB}"/>
      </linearGradient>
      <radialGradient id="glow" cx="52%" cy="48%" r="48%">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="480" height="210" fill="url(#bg)"/>
    <rect width="480" height="210" fill="url(#glow)"/>
    <g stroke="${gridCol}" stroke-width="1" fill="none">
      <circle cx="248" cy="100" r="38"/>
      <circle cx="248" cy="100" r="74"/>
      <circle cx="248" cy="100" r="118"/>
      <path d="M0 155 Q110 120 220 148 T480 132"/>
      <path d="M0 175 Q140 142 270 168 T480 154"/>
      <line x1="248" y1="0" x2="248" y2="210" stroke-dasharray="4 6"/>
      <line x1="0" y1="100" x2="480" y2="100" stroke-dasharray="4 6"/>
    </g>
    ${sil}
    <g stroke="${color}" stroke-opacity="0.55" stroke-width="1.5" fill="none">
      <path d="M16 32 V16 H32"/>
      <path d="M464 32 V16 H448"/>
      <path d="M16 178 V194 H32"/>
      <path d="M464 178 V194 H448"/>
    </g>
    <text x="20" y="184" fill="#cbd5e1" fill-opacity="0.82" font-size="11" font-weight="700" font-family="monospace">${stamp} // ${evidence}</text>
    <text x="460" y="184" text-anchor="end" fill="#94a3b8" font-size="11" font-family="monospace">${coords}</text>
  </svg>`;

  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  plateCache[s.id] = uri;
  return uri;
}

function getSightingVisualSrc(s) {
  return (s.imageUrl && s.imageUrl.trim()) ? s.imageUrl.trim() : getFallbackPlateUri(s);
}

// ============================================================================
// 4. AUTH GUARD, PROGRESSION, SLIM HEADER & SIDE MENU DRAWER
// ============================================================================

function getMe() {
  if (!state.currentUserId) return null;
  return state.agents.find(a => a.id === state.currentUserId) || null;
}

function getAgent(id) {
  return state.agents.find(a => a.id === id) || SEED_AGENTS.find(a => a.id === id) || {
    id, handle: '@FieldAgent', name: 'Field Agent', initials: 'FA', color: '#475569', avatarPreset: 'compass',
    region: 'Unknown Sector', gear: '', bio: '', isPrivate: false, equippedTitle: 'night_owl',
    isAdmin: false, isBanned: false, baseUpvotes: 0, baseReports: 0, baseUncatReports: 0, baseLogs: 0, baseHours: 0
  };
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
  const allSightings = getAllSightings(true);
  const userSightings = allSightings.filter(s => s.agentId === agentId);
  const liveUpvotes = userSightings.reduce((sum, s) => sum + (s.upvotes || 0), 0);
  const isMe = agentId === state.currentUserId;

  const reports = (IS_LIVE || isMe) ? userSightings.length : Math.max(agent.baseReports || 0, userSightings.length);
  const uncatReports = (IS_LIVE || isMe)
    ? userSightings.filter(s => s.category === 'uncatalogued').length
    : Math.max(agent.baseUncatReports || 0, userSightings.filter(s => s.category === 'uncatalogued').length);
  const upvotes = (IS_LIVE || isMe) ? liveUpvotes : Math.max(agent.baseUpvotes || 0, liveUpvotes);
  const logs = isMe ? state.logs.length : (agent.baseLogs || 0);
  const hours = isMe
    ? Math.round(state.logs.reduce((sum, l) => sum + (Number(l.hours) || 0), 0) * 10) / 10
    : (agent.baseHours || 0);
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

function getAdminAttentionCount() {
  const openBugsCount = (state.feedbackItems || []).filter(f => f.kind === 'bug' && !['fixed', 'closed'].includes(f.status)).length;
  const pendingLoreCount = (state.communityLexicon || []).filter(l => l.status === 'pending').length;
  return state.flags.length + openBugsCount + pendingLoreCount;
}

function renderAllUI() {
  renderHeaderUI();
  if (activeView === 'home') {
    renderHome();
  } else if (activeView === 'map' && map) {
    populateMapCategorySelect();
    renderMapMarkers(false);
    if (dossierOpen) renderDossier();
  } else if (activeView === 'lexicon') {
    renderLexicon();
  } else if (activeView === 'logs') {
    renderLogsView();
  } else if (activeView === 'reports') {
    renderReportsView();
  }
  if (document.getElementById('sideMenuDrawer')?.classList.contains('open')) renderSideMenu();
  if (document.getElementById('partiesDrawer')?.classList.contains('open')) renderPartiesDrawer();
  if (document.getElementById('dmDrawer')?.classList.contains('open')) renderDmDrawer();
  if (document.getElementById('notifDrawer')?.classList.contains('open')) renderNotifDrawer();
}

function renderHeaderUI() {
  const me = getMe();
  const authSlot = document.getElementById('authHeaderSlot');
  const bannedBanner = document.getElementById('bannedBanner');
  const menuDot = document.getElementById('menuAttentionDot');

  if (me) {
    const myStats = getAgentStats(me.id);
    const pendingBadge = state.incomingAccessReqs.length > 0 ? `<span class="badge-dot" title="Pending private access requests">${state.incomingAccessReqs.length}</span>` : '';
    authSlot.innerHTML = `
      <div class="profile-chip" onclick="openAgentProfile('${me.id}')">
        ${renderAvatarHtml(me, 28)}
        <div class="profile-chip-meta hide-xs">
          <div class="profile-chip-handle">${escapeHtml(me.handle)}</div>
          <div class="profile-chip-title">${myStats.rank.badge} ${getEquippedTitleName(me.id)}</div>
        </div>
        ${pendingBadge}
      </div>
    `;
    if (bannedBanner) bannedBanner.classList.toggle('show', Boolean(me.isBanned));
  } else {
    authSlot.innerHTML = `<button class="btn btn-gold btn-report-top" onclick="openAuthModal()">Sign In</button>`;
    if (bannedBanner) bannedBanner.classList.remove('show');
  }

  const unreadDms = Object.values(state.dms).reduce((sum, thread) => sum + (thread.unread || 0), 0);
  const unreadNotifs = localNotifications.filter(n => !n.read).length;
  const adminAttn = (me && me.isAdmin) ? getAdminAttentionCount() : 0;
  const hasAttention = (unreadDms + unreadNotifs + adminAttn + state.incomingAccessReqs.length) > 0;
  if (menuDot) menuDot.style.display = hasAttention ? 'block' : 'none';
}

function openSideMenu() {
  closeAllDrawers();
  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('sideMenuDrawer').classList.add('open');
  setActiveMobileNav('menu');
  renderSideMenu();
}

function renderSideMenu() {
  const el = document.getElementById('sideMenuContent');
  if (!el) return;
  const me = getMe();
  const myStats = me ? getAgentStats(me.id) : null;
  const unreadDms = Object.values(state.dms).reduce((sum, t) => sum + (t.unread || 0), 0);
  const unreadNotifs = localNotifications.filter(n => !n.read).length;
  const myReportsCount = me ? state.sightings.filter(s => s.agentId === me.id).length : 0;
  const adminAttn = (me && me.isAdmin) ? getAdminAttentionCount() : 0;

  el.innerHTML = `
    ${me ? `
      <div class="side-profile-card" onclick="closeAllDrawers();openAgentProfile('${me.id}')">
        ${renderAvatarHtml(me, 42)}
        <div style="min-width:0;flex:1">
          <div style="font-weight:800;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(me.name)}</div>
          <div style="font-size:11.5px;color:#7dd3fc;font-weight:700">${escapeHtml(me.handle)}</div>
          <div style="font-size:10.5px;color:var(--gold);font-weight:700">${myStats.rank.badge} ${myStats.rank.name} &bull; ${myStats.hours}h</div>
        </div>
        <span style="color:var(--text-2);font-size:14px">→</span>
      </div>
    ` : `
      <div class="side-profile-card" onclick="closeAllDrawers();openAuthModal('signin')">
        <div class="avatar" style="width:40px;height:40px;background:var(--bg-3);font-size:18px">🔐</div>
        <div style="flex:1">
          <div style="font-weight:800;font-size:13.5px">Sign In / Join Atlas</div>
          <div style="font-size:11px;color:var(--text-2)">Save field logs, photos &amp; join parties</div>
        </div>
      </div>
    `}

    <div class="side-nav-group">
      <div class="side-nav-label">Explore</div>
      <button class="side-nav-item ${activeView === 'home' ? 'active' : ''}" onclick="goHome()">
        <span class="side-nav-item-left"><span class="side-nav-ico">🏠</span>Home Dossiers</span>
      </button>
      <button class="side-nav-item ${activeView === 'map' ? 'active' : ''}" onclick="openMapView('all')">
        <span class="side-nav-item-left"><span class="side-nav-ico">🗺️</span>Live Global Map</span>
        <span class="badge-pill">${getAllSightings(true).length}</span>
      </button>
      <button class="side-nav-item ${activeView === 'lexicon' ? 'active' : ''}" onclick="openLexiconView()">
        <span class="side-nav-item-left"><span class="side-nav-ico">📖</span>Field Lexicon &amp; Bestiary</span>
      </button>
    </div>

    <div class="side-nav-group">
      <div class="side-nav-label">Logs &amp; Reports (Separate)</div>
      <button class="side-nav-item ${activeView === 'logs' ? 'active' : ''}" onclick="openLogsView()">
        <span class="side-nav-item-left"><span class="side-nav-ico">📓</span>Field Journal (Old Logs)</span>
        <span class="badge-pill">${state.logs.length} &bull; ${myStats ? myStats.hours : 0}h</span>
      </button>
      <button class="side-nav-item ${activeView === 'reports' ? 'active' : ''}" onclick="openReportsView('mine')">
        <span class="side-nav-item-left"><span class="side-nav-ico">📍</span>Sighting Reports Archive</span>
        <span class="badge-pill">${myReportsCount}</span>
      </button>
    </div>

    <div class="side-nav-group">
      <div class="side-nav-label">Squad &amp; Comms</div>
      <button class="side-nav-item" onclick="openPartiesDrawer()">
        <span class="side-nav-item-left"><span class="side-nav-ico">🧭</span>Hunting Parties</span>
        <span class="badge-pill">${state.parties.length}</span>
      </button>
      <button class="side-nav-item" onclick="openDmDrawer()">
        <span class="side-nav-item-left"><span class="side-nav-ico">💬</span>Direct Messages</span>
        ${unreadDms > 0 ? `<span class="badge-dot">${unreadDms}</span>` : ''}
      </button>
      <button class="side-nav-item" onclick="openNotifDrawer()">
        <span class="side-nav-item-left"><span class="side-nav-ico">🔔</span>Notifications &amp; Alerts</span>
        ${unreadNotifs > 0 ? `<span class="badge-dot">${unreadNotifs}</span>` : ''}
      </button>
    </div>

    <div class="side-nav-group">
      <div class="side-nav-label">Settings, Help &amp; Legal</div>
      <button class="side-nav-item" onclick="closeAllDrawers();openSettingsModal()">
        <span class="side-nav-item-left"><span class="side-nav-ico">⚙️</span>App Settings &amp; Profile</span>
      </button>
      <button class="side-nav-item" onclick="closeAllDrawers();openTutorialModal(0)">
        <span class="side-nav-item-left"><span class="side-nav-ico">🎓</span>Quick Start Tutorial</span>
      </button>
      <button class="side-nav-item" onclick="closeAllDrawers();openHelpHubModal('guide')">
        <span class="side-nav-item-left"><span class="side-nav-ico">❓</span>Help, Bugs &amp; Suggestions</span>
      </button>
      <button class="side-nav-item" onclick="closeAllDrawers();openTermsModal()">
        <span class="side-nav-item-left"><span class="side-nav-ico">⚖️</span>Terms, Copyright &amp; Safety</span>
      </button>
      ${deferredInstallPrompt ? `
        <button class="side-nav-item" style="color:#fde68a" onclick="closeAllDrawers();promptInstallApp()">
          <span class="side-nav-item-left"><span class="side-nav-ico">📲</span>Install Phone App</span>
        </button>
      ` : ''}
      ${(me && me.isAdmin) ? `
        <button class="side-nav-item danger-accent" onclick="closeAllDrawers();openAdminModal()">
          <span class="side-nav-item-left"><span class="side-nav-ico">🛡️</span>Admin Moderation Console</span>
          ${adminAttn > 0 ? `<span class="badge-dot">${adminAttn}</span>` : ''}
        </button>
      ` : ''}
    </div>
  `;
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
  }, 3800);
}

// ============================================================================
// 5. AUTH MODAL (UNIQUE HANDLE & DISPLAY NAME + AVATAR PICKER + TERMS CHECK)
// ============================================================================

function selectAuthAvatar(presetId) {
  selectedAuthAvatarPreset = presetId;
  const grid = document.getElementById('authAvatarGridWrap');
  if (grid) grid.innerHTML = renderAvatarPickerGrid(selectedAuthAvatarPreset, 'selectAuthAvatar');
}

function openAuthModal(mode = 'signin') {
  if (!IS_LIVE) {
    showToast('Demo Mode active as @NightScout. Add Supabase keys in config.js for live accounts.');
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
            <div class="field"><label>Unique Agent Handle</label><input class="input" id="authHandle" required placeholder="@NightScout" /></div>
            <div class="field"><label>Unique Display Name</label><input class="input" id="authName" required placeholder="Your Field Name" /></div>
          </div>
          <div class="field">
            <label>Choose Your Field Avatar</label>
            <div id="authAvatarGridWrap">${renderAvatarPickerGrid(selectedAuthAvatarPreset, 'selectAuthAvatar')}</div>
          </div>
        ` : ''}
        <div class="field"><label>Email</label><input class="input" id="authEmail" type="email" required placeholder="agent@example.com" /></div>
        <div class="field"><label>Password (min 6 chars)</label><input class="input" id="authPass" type="password" minlength="6" required placeholder="••••••••" /></div>
        ${mode === 'signup' ? `
          <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:var(--text-1);cursor:pointer;line-height:1.4">
            <input type="checkbox" id="authAgreeTerms" required style="margin-top:2px;accent-color:var(--accent)" />
            <span>I agree to the <button type="button" class="link-btn" onclick="openTermsModal()">Terms of Use</button>, including the Copyright, Anti-Trespassing, and Anti-Doxxing policies.</span>
          </label>
        ` : ''}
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
    const rawHandle = document.getElementById('authHandle').value.trim();
    const handle = normalizeHandle(rawHandle);
    const display_name = document.getElementById('authName').value.trim();

    if (handle.length < 3) { showToast('❌ Agent handle must be at least 2 characters.'); return; }
    if (isHandleTaken(handle)) { showToast(`❌ Handle "${handle}" is already taken. Please pick a unique handle.`); return; }
    if (isDisplayNameTaken(display_name)) { showToast(`❌ Display Name "${display_name}" is already in use. Please pick a unique name.`); return; }

    const { error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { handle, display_name, avatar_preset: selectedAuthAvatarPreset } }
    });
    if (error) { showToast('❌ ' + error.message); return; }
    closeModal();
    showToast('✅ Account created! Check your email if confirmation is required, or sign in now.', true);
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
  if (typeof resetQuotaForGuest === 'function') resetQuotaForGuest();
  closeModal();
  showToast('Signed out.');
}

// ============================================================================
// 6. HOME SCREEN (CLEAN, STREAMLINED)
// ============================================================================

function renderHome() {
  const allSightings = getAllSightings(true);
  const uncatCount = allSightings.filter(s => s.category === 'uncatalogued').length;
  const me = getMe();
  const myStats = me ? getAgentStats(me.id) : null;

  if (typeof renderHomeSpotlight === 'function') renderHomeSpotlight();
  document.getElementById('homeStatsStrip').innerHTML = `
    <div class="stat-box" style="cursor:pointer" onclick="openReportsView('community')"><div class="stat-num">${allSightings.length}</div><div class="stat-lbl">Global Sightings</div></div>
    <div class="stat-box" style="cursor:pointer" onclick="openMapView('uncatalogued')"><div class="stat-num">${uncatCount}</div><div class="stat-lbl">Uncatalogued (?)</div></div>
    <div class="stat-box" style="cursor:pointer" onclick="openPartiesDrawer()"><div class="stat-num">${state.parties.length}</div><div class="stat-lbl">Hunting Parties</div></div>
    <div class="stat-box" style="cursor:pointer" onclick="${me ? `openAgentProfile('${me.id}')` : 'openAuthModal()'}">
      <div class="stat-num" style="color:var(--gold)">${myStats ? `${myStats.rank.badge} R${myStats.rankLevel}` : '🔐'}</div>
      <div class="stat-lbl">${myStats ? myStats.rank.name : 'Sign In'}</div>
    </div>
  `;

  document.getElementById('cryptidGrid').innerHTML = CATEGORIES.map(cat => {
    const count = allSightings.filter(s => s.category === cat.id).length;
    const subPillsHtml = (cat.subCards && cat.subCards.length) ? `
      <div class="subcard-pills">
        ${cat.subCards.map(sc => {
          const scCount = allSightings.filter(s => s.category === cat.id && s.subType === sc.id).length;
          return `<span class="subcard-pill" style="--sub-color:${sc.color}" onclick="event.stopPropagation();openMapView('${cat.id}', null, '${sc.id}')">${sc.shortName} (${scCount})</span>`;
        }).join('')}
      </div>
    ` : '';

    return `
      <article class="cryptid-card" style="--entity-color:${cat.color}" onclick="openMapView('${cat.id}')">
        <div class="card-top">
          <div class="card-emblem">${cat.svg}</div>
          <div>
            <div class="card-name">${cat.name}</div>
            <div class="card-class">${cat.classification}</div>
          </div>
        </div>
        ${subPillsHtml}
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
  switchView('home');
  renderHome();
}

// ============================================================================
// 7. MAP ENGINE, CARD POPUPS, PIN REPORTING & DOSSIER SUB-CARDS
// ============================================================================

function initMapIfNeeded() {
  if (map) { setTimeout(() => map.invalidateSize(), 80); return; }
  map = L.map('map', { zoomControl: false, worldCopyJump: true }).setView([38.5, -94.0], 4);
  const cartoKey = (CONFIG.CARTO_API_KEY || '').trim();
  const tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' + (cartoKey ? `?key=${encodeURIComponent(cartoKey)}` : '');
  L.tileLayer(tileUrl, {
    attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 19
  }).addTo(map);
  L.control.zoom({ position: 'bottomleft' }).addTo(map);

  markersLayer = createMarkersLayer().addTo(map);
  partyMarkersLayer = L.layerGroup().addTo(map);
  triangulationLayer = L.layerGroup().addTo(map);
  nearMeLayer = L.layerGroup().addTo(map);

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
  if (!sel) return;
  const total = getAllSightings(showArchival).length;
  sel.innerHTML = `<option value="all">🌐 All (${total})</option>` +
    CATEGORIES.map(c => `<option value="${c.id}">● ${c.name}</option>`).join('') +
    `<option value="uncatalogued">? Uncatalogued</option>`;
  sel.value = currentCategory;
}

function openMapView(categoryId = 'all', focusCoords = null, subCardId = null) {
  switchView('map');
  initMapIfNeeded();
  currentCategory = categoryId;
  activeSubCardId = subCardId;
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
  activeSubCardId = null;
  if (catId !== 'all') dossierOpen = true;
  updateDossierVisibility();
  renderMapMarkers(true);
  renderDossier();
}

function selectDossierSubCard(subId) {
  activeSubCardId = subId || null;
  renderDossier();
  renderMapMarkers(true);
}

function toggleFilterMode() {
  filterMode = filterMode === 'highlight' ? 'isolate' : 'highlight';
  const btn = document.getElementById('modeToggleBtn');
  if (btn) btn.textContent = filterMode === 'highlight' ? 'Highlight' : 'Isolate';
  renderMapMarkers(false);
}

function toggleArchival() {
  showArchival = !showArchival;
  document.getElementById('archivalToggleBtn').classList.toggle('active', showArchival);
  populateMapCategorySelect();
  renderMapMarkers(false);
  if (dossierOpen) renderDossier();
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

function isSightingUpvoted(s) {
  return s.isArchival ? state.archivalUpvotedIds.includes(s.id) : state.upvotedIds.includes(s.id);
}

function buildSightingPopupHTML(s) {
  const agent = getAgent(s.agentId);
  const me = getMe();
  const upvoted = isSightingUpvoted(s);
  const color = getSightingColor(s);
  const label = getSightingCategoryLabel(s);
  const canDelete = !s.isArchival && me && (me.isAdmin || me.id === s.agentId);
  const eraClass = s.isArchival ? (s.era === 'Historical' ? 'historical' : 'modern') : 'live';
  const eraLabel = s.isArchival ? (s.era || 'Archive') : 'Live Report';
  const visualSrc = getSightingVisualSrc(s);
  const fallbackSrc = getFallbackPlateUri(s);

  return `
    <div class="cc-popup-card">
      <div class="cc-popup-hero">
        <img src="${escapeAttr(visualSrc)}" alt="${escapeAttr(s.title)}" onerror="this.onerror=null;this.src='${escapeAttr(fallbackSrc)}'" />
        <div class="cc-popup-hero-overlay">
          <div class="cc-popup-badges">
            <span class="cc-popup-cat-pill" style="--cat-color:${color}">${escapeHtml(label)}</span>
            <span class="era-badge ${eraClass}">${escapeHtml(eraLabel)}</span>
          </div>
          <div style="font-size:10px;color:#e2e8f0;font-weight:700;text-shadow:0 1px 4px #000">
            ${s.caseCode ? `Case ${escapeHtml(s.caseCode)} &bull; ` : ''}${escapeHtml(s.date)}
          </div>
        </div>
      </div>
      <div class="cc-popup-body">
        <div class="cc-popup-title">${escapeHtml(s.title)}</div>
        <div class="cc-popup-meta">
          <span>📍 ${escapeHtml(s.location)}</span>
          <span>&bull; ${Number(s.lat).toFixed(3)}, ${Number(s.lng).toFixed(3)}</span>
        </div>
        <p class="cc-popup-desc">${escapeHtml(s.desc)}</p>
        <div class="cc-popup-reporter">
          ${s.isArchival
            ? `Registry: <strong style="color:#cbd5e1">Global Field Archives</strong> &bull; ${escapeHtml(s.evidenceType || 'Archival Plate')}`
            : `Logged by <span class="agent-link" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span> ${renderProInlineBadge(agent)} <span style="color:#f59e0b;font-weight:700">&bull; ${getEquippedTitleName(agent.id)}</span>`
          }
        </div>
        <div class="popup-actions">
          <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}')">▲ ${s.upvotes}</button>
          <button class="btn btn-xs btn-primary" onclick="openSightingCaseModal('${s.id}')">📖 Full Case</button>
          ${!s.isArchival ? `<button class="btn btn-xs" onclick="openAgentProfile('${agent.id}')">Profile</button>` : ''}
          ${(!s.isArchival && (!me || agent.id !== me.id)) ? `<button class="btn btn-xs btn-primary" onclick="openDmWith('${agent.id}')">💬 DM</button>` : ''}
          <button class="btn btn-xs btn-danger" title="Report pin for doxxing, trespassing, copyright, or spam" onclick="openPinReportModal('${s.id}')">🚩 Report Pin</button>
          ${canDelete ? `<button class="btn btn-xs btn-danger" onclick="deleteSighting('${s.id}')">🗑️</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderMapMarkers(fitBounds = false) {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();
  partyMarkersLayer.clearLayers();
  const focusLatLngs = [];
  const sightingsList = getAllSightings(showArchival);

  sightingsList.forEach(s => {
    const isUncat = s.category === 'uncatalogued';
    if (isUncat && !showUncatalogued && currentCategory !== 'uncatalogued') return;

    let isMatch = currentCategory === 'all' || s.category === currentCategory;
    if (isMatch && currentCategory === 'spirits' && activeSubCardId) {
      isMatch = s.subType === activeSubCardId;
    }
    if (!isMatch && filterMode === 'isolate') return;

    let icon;
    if (isUncat) {
      icon = L.divIcon({
        className: '',
        html: `<div class="cc-pin-uncat" style="opacity:${isMatch ? 1 : 0.28}"><span>?</span></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
    } else {
      const pinColor = getSightingColor(s);
      const cls = isMatch ? (currentCategory !== 'all' ? 'cc-pin pulse' : 'cc-pin') : 'cc-pin dimmed';
      icon = L.divIcon({
        className: '',
        html: `<div class="${cls}" style="--pin-color:${pinColor}"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
    }
    const marker = L.marker([s.lat, s.lng], { icon }).addTo(markersLayer);
    marker.bindPopup(() => buildSightingPopupHTML(getSightingById(s.id) || s), { maxWidth: 320, minWidth: 270 });
    marker._sightingId = s.id;
    if (isMatch) focusLatLngs.push([s.lat, s.lng]);
  });

  if (showPartyPins) {
    state.parties.forEach(p => {
      const icon = L.divIcon({ className: '', html: `<div class="cc-pin-party">🧭</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      const m = L.marker([p.lat, p.lng], { icon }).addTo(partyMarkersLayer);
      m.bindPopup(`
        <div class="cc-popup-card">
          <div class="cc-popup-body">
            <div style="font-size:10px;font-weight:800;color:#4ade80;text-transform:uppercase">Hunting Party ${p.inviteOnly ? '• 🔒 Invite Only' : '• 🌐 Public'}</div>
            <div class="cc-popup-title">${escapeHtml(p.name)}</div>
            <div class="cc-popup-meta">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents</div>
            <p class="cc-popup-desc">${escapeHtml(p.pinnedTopic || p.desc)}</p>
            <div class="popup-actions">
              <button class="btn btn-sm btn-primary" onclick="openPartiesDrawer('${p.id}')">Open Party Thread</button>
            </div>
          </div>
        </div>
      `, { maxWidth: 300 });
    });
  }

  if (fitBounds && focusLatLngs.length > 0) {
    map.fitBounds(L.latLngBounds(focusLatLngs), { padding: [55, 55], maxZoom: 7 });
  }
}

function flyToSighting(sightingId) {
  const s = getSightingById(sightingId);
  if (!s) return;
  if (s.isArchival && !showArchival) {
    showArchival = true;
    const btn = document.getElementById('archivalToggleBtn');
    if (btn) btn.classList.add('active');
  }
  if (activeView !== 'map') {
    openMapView(s.category === 'uncatalogued' ? 'uncatalogued' : s.category, null, s.subType || null);
  }
  setTimeout(() => {
    let targetLayer = null;
    markersLayer.eachLayer(layer => {
      if (layer._sightingId === sightingId) targetLayer = layer;
    });
    if (targetLayer && typeof markersLayer.zoomToShowLayer === 'function') {
      markersLayer.zoomToShowLayer(targetLayer, () => {
        map.panTo([s.lat, s.lng]);
        setTimeout(() => targetLayer.openPopup(), 220);
      });
    } else {
      map.flyTo([s.lat, s.lng], 10, { duration: 0.95 });
      if (targetLayer) setTimeout(() => targetLayer.openPopup(), 450);
    }
  }, 140);
}

async function toggleUpvote(sightingId, event) {
  if (event) event.stopPropagation();
  const s = getSightingById(sightingId);
  if (!s) return;

  if (s.isArchival) {
    const already = state.archivalUpvotedIds.includes(sightingId);
    if (already) {
      state.archivalUpvotedIds = state.archivalUpvotedIds.filter(id => id !== sightingId);
    } else {
      state.archivalUpvotedIds.push(sightingId);
      showToast(`▲ Corroborated archival record "${s.title}"!`);
    }
    saveArchivalUpvotes();
    renderAllUI();
    return;
  }

  if (!requireSignedInActive()) return;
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

function flagSighting(sightingId) {
  openPinReportModal(sightingId);
}

function openPinReportModal(sightingId) {
  if (!requireSignedInActive()) return;
  const s = getSightingById(sightingId);
  if (!s) { showToast('Pin not found.'); return; }
  const reasons = PIN_REPORT_REASONS.length ? PIN_REPORT_REASONS : [
    'Doxxing / Private Residence or Personal Info',
    'Trespassing / Restricted or Dangerous Property',
    'Copyright Infringement / Stolen Media',
    'Spam / Hoax / Map Misuse',
    'Harassment / Threats / Inappropriate Content',
    'Inaccurate Coordinates or Historical Error'
  ];

  openModal(`
    <div class="modal-head" style="background:rgba(239,68,68,0.16)">
      <div>
        <div style="font-weight:800;font-size:16px">🚩 Report Map Pin</div>
        <div style="font-size:12px;color:var(--text-2)">${escapeHtml(s.title)} (${escapeHtml(s.location)})</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="terms-section critical">
        <h4>Zero-Tolerance Safety Enforcement</h4>
        <p>Pins containing <strong>private home addresses / doxxing</strong>, encouraging <strong>illegal trespassing</strong>, or using <strong>stolen copyrighted media</strong> are prioritized for removal.</p>
      </div>
      <form onsubmit="submitPinReport(event, '${escapeAttr(s.id)}')" style="display:flex;flex-direction:column;gap:11px">
        <div class="field">
          <label>Violation / Report Category</label>
          <select class="select" id="pinReportCategory" required>
            ${reasons.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Details for Moderation Review</label>
          <textarea class="textarea" id="pinReportDetails" required placeholder="Explain the issue (e.g., private residential address, fenced restricted property, copyrighted image source, or wrong coordinates)..."></textarea>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button type="button" class="btn" onclick="openTermsModal()">⚖️ View Terms</button>
          <button type="submit" class="btn btn-danger" style="color:#fff;background:linear-gradient(135deg,#dc2626,#b91c1c)">🚩 Submit Pin Report</button>
        </div>
      </form>
    </div>
  `);
}

async function submitPinReport(e, sightingId) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const s = getSightingById(sightingId);
  const category = document.getElementById('pinReportCategory').value;
  const details = document.getElementById('pinReportDetails').value.trim();
  const fullReason = `[${category}] ${details}`;

  if (IS_LIVE) {
    const insertRow = {
      reporter_id: state.currentUserId,
      reason: fullReason,
      reason_category: category
    };
    if (s && s.isArchival) {
      insertRow.sighting_id = null;
      insertRow.archival_sighting_id = sightingId;
    } else {
      insertRow.sighting_id = sightingId;
    }
    let { error } = await sb.from('sighting_flags').insert(insertRow);
    if (error && s && !s.isArchival) {
      // Fallback for pre-v6 schema
      const retry = await sb.from('sighting_flags').insert({
        sighting_id: sightingId, reporter_id: state.currentUserId, reason: fullReason
      });
      error = retry.error;
    }
    if (error) {
      showToast('⚠️ Run the v6 supabase-schema.sql in Supabase to enable archival pin reports.');
      return;
    }
    await refreshFromSupabase();
  } else {
    state.flags.unshift({
      id: 'f_' + Date.now(),
      sightingId,
      reasonCategory: category,
      reporterId: state.currentUserId,
      reason: fullReason,
      date: todayIso()
    });
    saveDemoState();
    renderHeaderUI();
  }
  closeModal();
  showToast('🚩 Pin reported to Admin Moderation Queue. Thank you for keeping the atlas safe!', true);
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

function renderIntelSections(entity) {
  const strengths = entity.strengths || [];
  const warnings = entity.warnings || [];
  const weaknesses = entity.weaknesses || [];
  return `
    ${strengths.length ? `
      <div class="intel-box strengths">
        <div class="intel-title">⚡ Documented Strengths</div>
        <ul class="intel-list">${strengths.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
      </div>
    ` : ''}
    ${warnings.length ? `
      <div class="intel-box warnings">
        <div class="intel-title">⚠️ Field Warnings &amp; Protocol</div>
        <ul class="intel-list">${warnings.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
      </div>
    ` : ''}
    ${weaknesses.length ? `
      <div class="intel-box weaknesses">
        <div class="intel-title">🛡️ Documented Weaknesses / Deterrents</div>
        <ul class="intel-list">${weaknesses.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
      </div>
    ` : ''}
  `;
}

function renderDossier() {
  const panel = document.getElementById('dossierPanel');
  const allList = getAllSightings(showArchival);

  if (currentCategory === 'all') {
    const recent = [...allList].reverse().slice(0, 20);
    panel.innerHTML = `
      <div class="dossier-head"><div style="flex:1"><div style="font-weight:800;font-size:15px">🌐 Global Anomaly Feed</div><div style="font-size:11px;color:var(--text-2)">${allList.length} total sightings (Live + Archives)</div></div><button class="btn btn-sm" onclick="toggleDossier()">✕</button></div>
      <div class="dossier-body">${recent.map(renderDossierSightingRow).join('')}</div>
    `;
    return;
  }

  if (currentCategory === 'uncatalogued') {
    const list = allList.filter(s => s.category === 'uncatalogued');
    panel.innerHTML = `
      <div class="dossier-head"><div style="flex:1"><div style="font-weight:800;font-size:15px;color:#fbbf24">? Uncatalogued Cryptids</div><div style="font-size:11px;color:var(--text-2)">${list.length} regional &amp; global anomalies</div></div><button class="btn btn-sm" onclick="toggleDossier()">✕</button></div>
      <div class="dossier-body">${list.map(renderDossierSightingRow).join('')}</div>
    `;
    return;
  }

  const cat = getCategory(currentCategory);
  const activeSub = getSubCard(cat, activeSubCardId);
  const displayEntity = activeSub || cat;
  let list = allList.filter(s => s.category === cat.id);
  if (activeSub) list = list.filter(s => s.subType === activeSub.id);

  const subCardsBlock = (cat.subCards && cat.subCards.length) ? `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px">
        <div class="mini-stat-lbl">Metaphysical Sub-Cards (Same Dossier)</div>
        ${activeSub ? `<button class="btn btn-xs" onclick="selectDossierSubCard(null)">Show All 3</button>` : ''}
      </div>
      <div class="subcard-grid">
        ${cat.subCards.map(sc => {
          const isAct = activeSubCardId === sc.id;
          const cnt = allList.filter(s => s.category === cat.id && s.subType === sc.id).length;
          return `
            <button class="subcard-btn ${isAct ? 'active' : ''}" style="--sub-color:${sc.color}" onclick="selectDossierSubCard('${sc.id}')">
              <div>${sc.svg}</div>
              <div class="subcard-btn-title">${sc.shortName}</div>
              <div class="subcard-btn-sub">${cnt} reports</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  panel.innerHTML = `
    <div class="dossier-head" style="border-top:3px solid ${displayEntity.color}">
      <div class="card-emblem" style="--entity-color:${displayEntity.color};width:48px;height:48px">${displayEntity.svg}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:800;font-size:16px">${displayEntity.name}</div>
        <div style="font-size:11px;font-weight:700;color:${displayEntity.color};text-transform:uppercase">${displayEntity.classification}</div>
      </div>
      <button class="btn btn-sm" onclick="toggleDossier()">✕</button>
    </div>
    <div class="dossier-body">
      ${subCardsBlock}
      ${displayEntity.imageUrl ? `
        <div class="case-hero" style="height:145px">
          <img src="${escapeAttr(displayEntity.imageUrl)}" alt="${escapeAttr(displayEntity.name)}" onerror="this.parentElement.style.display='none'" />
        </div>
        ${displayEntity.imageCaption ? `<div class="case-caption">${escapeHtml(displayEntity.imageCaption)}</div>` : ''}
      ` : ''}
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn btn-sm btn-gold" style="flex:1" onclick="openTriangulateModal(null, '${activeSub ? `${cat.id}:${activeSub.id}` : cat.id}')">🎯 Triangulate Activity</button>
        <button class="btn btn-sm" onclick="openLexiconView('${cat.id}')">📖 Lexicon</button>
      </div>
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Threat Level</div><div class="mini-stat-val" style="color:${displayEntity.color}">${displayEntity.threat}</div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Peak Activity</div><div class="mini-stat-val">${displayEntity.activity}</div></div>
      </div>
      <div class="mini-stat"><div class="mini-stat-lbl">Primary Habitat</div><div class="mini-stat-val" style="font-size:12.5px">${displayEntity.habitat}</div></div>
      <div><div class="mini-stat-lbl" style="margin-bottom:6px">Field Traits</div><div class="trait-tags">${displayEntity.traits.map(t => `<span class="trait-tag">${t}</span>`).join('')}</div></div>
      <div><div class="mini-stat-lbl" style="margin-bottom:6px">Field Lore &amp; Classification</div><div class="lore-box">${displayEntity.lore}</div></div>
      ${renderIntelSections(displayEntity)}
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:8px">Logged Sightings (${list.length})</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${list.length ? list.map(renderDossierSightingRow).join('') : '<div style="font-size:12px;color:var(--text-2)">No sightings logged in this filter yet.</div>'}
        </div>
      </div>
    </div>
  `;
}

function renderDossierSightingRow(s) {
  const agent = getAgent(s.agentId);
  const upvoted = isSightingUpvoted(s);
  const eraClass = s.isArchival ? (s.era === 'Historical' ? 'historical' : 'modern') : 'live';
  const eraLabel = s.isArchival ? (s.era || 'Archive') : 'Live';
  const uncatTag = s.category === 'uncatalogued' ? `<span class="badge-pill" style="color:#fbbf24">? ${escapeHtml(s.uncatName || 'Unknown')}</span>` : '';
  const subTag = s.subType ? `<span class="badge-pill" style="color:${getSightingColor(s)}">${escapeHtml(s.subType.toUpperCase())}</span>` : '';
  const thumbSrc = getSightingVisualSrc(s);
  const fallbackSrc = getFallbackPlateUri(s);

  return `
    <div class="sighting-item" onclick="flyToSighting('${s.id}')">
      <img class="sighting-thumb" loading="lazy" decoding="async" src="${escapeAttr(thumbSrc)}" alt="" onerror="this.onerror=null;this.src='${escapeAttr(fallbackSrc)}'" />
      <div class="sighting-item-body">
        <div class="sighting-item-top">
          <div class="sighting-item-title">${escapeHtml(s.title)}</div>
          <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}', event)">▲ ${s.upvotes}</button>
        </div>
        <div class="sighting-item-meta">
          <span class="era-badge ${eraClass}">${eraLabel}</span>
          ${typeof renderEvidenceBadgeHtml === 'function' ? renderEvidenceBadgeHtml(s) : ''}
          ${subTag}${uncatTag}
          <span>📍 ${escapeHtml(s.location)}</span>
          <span>&bull; ${s.date}</span>
          ${!s.isArchival ? `<span>&bull; <span class="agent-link" onclick="event.stopPropagation();openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span></span>` : ''}
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 8. HUNTING PARTIES DRAWER (WITH CHAT PHOTOS + LINKED FIELD LOGS + UNIQUE NAMES)
// ============================================================================

function closeAllDrawers() {
  document.getElementById('drawerBackdrop').classList.remove('open');
  const sd = document.getElementById('sideMenuDrawer');
  if (sd) sd.classList.remove('open');
  document.getElementById('partiesDrawer').classList.remove('open');
  document.getElementById('dmDrawer').classList.remove('open');
  const nd = document.getElementById('notifDrawer');
  if (nd) nd.classList.remove('open');
}

function registerLinkedLogCard(logRef) {
  if (!logRef) return '';
  const key = 'll_' + (logRef.id || Date.now()) + '_' + Math.random().toString(36).slice(2, 6);
  linkedLogCache[key] = logRef;
  const thumb = (Array.isArray(logRef.images) && logRef.images[0]) || logRef.imageUrl || '';
  return `
    <div class="linked-log-card" onclick="openLinkedLogPreview('${key}')">
      ${thumb ? `<img class="linked-log-thumb" loading="lazy" decoding="async" src="${escapeAttr(thumb)}" alt="Log photo" />` : `<div class="linked-log-thumb" style="display:grid;place-items:center;background:var(--bg-0);font-size:20px">📓</div>`}
      <div class="linked-log-info">
        <div class="linked-log-eyebrow">📓 Linked Field Log &bull; ${escapeHtml(logRef.hours || 0)}h</div>
        <div class="linked-log-title">${escapeHtml(logRef.title || 'Field Investigation Log')}</div>
        <div class="linked-log-meta">📍 ${escapeHtml(logRef.location || 'Field')} &bull; ${escapeHtml(logRef.date || '')}${logRef.authorHandle ? ` &bull; ${escapeHtml(logRef.authorHandle)}` : ''}</div>
      </div>
    </div>
  `;
}

function openLinkedLogPreview(cacheKey) {
  const l = linkedLogCache[cacheKey];
  if (!l) return;
  const imgs = Array.isArray(l.images) ? l.images : (l.imageUrl ? [l.imageUrl] : []);
  const cat = getCategory(l.category);
  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-size:11px;font-weight:800;color:#7dd3fc;text-transform:uppercase">📓 Shared Field Investigation Log</div>
        <div style="font-weight:850;font-size:16px">${escapeHtml(l.title)}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Location &amp; Date</div><div class="mini-stat-val" style="font-size:12.5px">📍 ${escapeHtml(l.location)}<br><span style="color:var(--text-2);font-weight:600">${escapeHtml(l.date || '')}</span></div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Class &amp; Duration</div><div class="mini-stat-val" style="font-size:12.5px">${cat ? escapeHtml(cat.name) : 'Uncatalogued'}<br><span style="color:var(--gold);font-weight:700">⏱ ${escapeHtml(l.hours || 0)} hours</span></div></div>
      </div>
      ${l.authorHandle ? `<div style="font-size:12px;color:var(--text-2)">Logged by <strong style="color:#7dd3fc">${escapeHtml(l.authorHandle)}</strong></div>` : ''}
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">Field Notes</div>
        <div class="lore-box" style="white-space:pre-wrap">${escapeHtml(l.notes)}</div>
      </div>
      ${imgs.length ? `
        <div>
          <div class="mini-stat-lbl" style="margin-bottom:6px">Attached Journal Photos (${imgs.length})</div>
          <div class="record-photos-row">
            ${imgs.map(src => `<img class="record-photo-thumb" loading="lazy" decoding="async" style="width:110px;height:86px" src="${escapeAttr(src)}" onclick="openImageLightbox('${escapeAttr(src)}', '${escapeAttr(l.title)}')" />`).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `);
}

async function handlePartyChatPhotoSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    pendingPartyPhotoDataUrl = await uploadCompressedImage(file, 'party', 820, 0.76);
    renderPartiesDrawer();
  } catch (e) {
    showToast('❌ Could not load image file.');
  }
}

function clearPendingPartyAttachments() {
  pendingPartyPhotoDataUrl = '';
  pendingPartyLogRef = null;
  renderPartiesDrawer();
}

function openLogAttachPicker(targetType, targetId) {
  if (!requireSignedInActive()) return;
  if (!state.logs.length) {
    showToast('📓 You have no Field Logs yet. Create one in Field Journal first!');
    return;
  }
  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:15px">📓 Link a Field Log in Chat</div>
        <div style="font-size:12px;color:var(--text-2)">Select a journal log to attach as an interactive card</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      ${[...state.logs].reverse().map(l => {
        const imgs = Array.isArray(l.images) ? l.images : [];
        return `
          <div class="party-card" style="cursor:pointer" onclick="attachLogToComposer('${targetType}','${escapeAttr(targetId)}','${escapeAttr(l.id)}')">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <strong style="font-size:13.5px">${escapeHtml(l.title)}</strong>
              <span class="badge-pill" style="color:var(--gold)">⏱ ${l.hours}h</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-2)">📍 ${escapeHtml(l.location)} &bull; ${escapeHtml(l.date)}${imgs.length ? ` &bull; 📷 ${imgs.length} photo${imgs.length > 1 ? 's' : ''}` : ''}</div>
            <div style="font-size:12px;color:var(--text-1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(l.notes)}</div>
          </div>
        `;
      }).join('')}
    </div>
  `);
}

function attachLogToComposer(targetType, targetId, logId) {
  const l = state.logs.find(x => x.id === logId);
  const me = getMe();
  if (!l) return;
  const snapshot = {
    id: l.id,
    title: l.title,
    category: l.category,
    location: l.location,
    date: l.date,
    hours: l.hours,
    notes: l.notes,
    images: Array.isArray(l.images) ? l.images.slice(0, 2) : [],
    authorHandle: me ? me.handle : '@FieldAgent'
  };
  closeModal();
  if (targetType === 'party') {
    pendingPartyLogRef = snapshot;
    openPartiesDrawer(targetId);
  } else {
    pendingDmLogRef = snapshot;
    openDmDrawer(targetId);
  }
  showToast(`📓 Attached "${l.title}" — hit Send to share in chat.`);
}

async function openPartiesDrawer(focusPartyId = null) {
  closeAllDrawers();
  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('partiesDrawer').classList.add('open');
  setActiveMobileNav('parties');
  if (focusPartyId) {
    const p = state.parties.find(x => x.id === focusPartyId);
    const me = getMe();
    if (p && state.currentUserId && (p.members.includes(state.currentUserId) || p.leaderId === state.currentUserId || (me && me.isAdmin))) {
      activePartyChatId = focusPartyId;
      if (IS_LIVE) await loadPartyMessagesLive(focusPartyId);
    } else {
      activePartyChatId = null;
    }
  }
  renderPartiesDrawer();
}

async function openPartyChat(partyId) {
  const party = state.parties.find(p => p.id === partyId);
  const me = getMe();
  if (party && state.currentUserId && !(me && me.isAdmin) && party.leaderId !== state.currentUserId && (party.bannedMembers || []).includes(state.currentUserId)) {
    showToast('⛔ You have been banned from this hunting party.');
    return;
  }
  activePartyChatId = partyId;
  editingPartyMsgId = null;
  if (IS_LIVE) await loadPartyMessagesLive(partyId);
  renderPartiesDrawer();
}

function togglePartyRosterPanel() {
  partyRosterExpanded = !partyRosterExpanded;
  renderPartiesDrawer();
}

function renderPartiesDrawer() {
  const container = document.getElementById('partiesDrawerContent');
  const titleEl = document.getElementById('partiesDrawerTitle');
  const subEl = document.getElementById('partiesDrawerSub');
  const formBtn = document.getElementById('formPartyBtn');
  const myId = state.currentUserId;
  const me = getMe();

  if (activePartyChatId) {
    const party = state.parties.find(p => p.id === activePartyChatId);
    if (!party) { activePartyChatId = null; renderPartiesDrawer(); return; }

    const isLeader = Boolean(myId && party.leaderId === myId);
    const isAdmin = Boolean(me && me.isAdmin);
    const canManage = isLeader || isAdmin;

    titleEl.textContent = `🧭 ${party.name}`;
    subEl.textContent = `${party.region} • ${party.members.length} Agent${party.members.length === 1 ? '' : 's'} ${party.inviteOnly ? '• 🔒 ' + (party.inviteCode || 'Invite Only') : '• 🌐 Public'}`;
    formBtn.style.display = 'none';

    const bannedList = party.bannedMembers || [];
    const banReasons = party.banReasons || {};

    const pendingApprovalsHtml = (canManage && party.pendingRequests.length > 0) ? `
      <div style="background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.42);border-radius:11px;padding:9px 10px;display:flex;flex-direction:column;gap:6px">
        <div style="font-size:11px;font-weight:800;color:#fcd34d">⏳ Pending Join Requests (${party.pendingRequests.length})</div>
        ${party.pendingRequests.map(uid => {
          const u = getAgent(uid);
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;flex-wrap:wrap">
              <span class="agent-link" onclick="openAgentProfile('${u.id}')">${escapeHtml(u.handle)}</span>
              <div style="display:flex;gap:5px">
                <button class="btn btn-xs btn-primary" onclick="approvePartyMember('${party.id}','${uid}')">✓ Approve</button>
                <button class="btn btn-xs" onclick="removePartyMember('${party.id}','${uid}', true)">✕ Deny</button>
                <button class="btn btn-xs btn-danger" onclick="banPartyMember('${party.id}','${uid}')">⛔ Ban</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    const bannedRosterHtml = (canManage && bannedList.length > 0) ? `
      <div class="banned-roster-box">
        <div style="font-size:11px;font-weight:800;color:#fca5a5">🚫 Banned from Party (${bannedList.length})</div>
        ${bannedList.map(bid => {
          const b = getAgent(bid);
          const reason = banReasons[bid] || 'Removed & banned by party creator';
          return `
            <div class="banned-roster-row">
              <div class="roster-user" onclick="openAgentProfile('${b.id}')">
                ${renderAvatarHtml(b, 24, 'opacity:0.75')}
                <div class="roster-user-info">
                  <div class="roster-handle" style="color:#fecaca">${escapeHtml(b.handle)}</div>
                  <div class="roster-sub" style="color:#fca5a5">${escapeHtml(reason)}</div>
                </div>
              </div>
              <button class="btn btn-xs btn-primary" onclick="unbanPartyMember('${party.id}','${bid}')">✅ Unban</button>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    const rosterPanelHtml = partyRosterExpanded ? `
      <div class="roster-panel">
        <div class="roster-panel-head">
          <div style="font-size:11.5px;font-weight:800;color:var(--text-1)">👥 Members in Group (${party.members.length})${canManage && bannedList.length ? ` • <span style="color:#fca5a5">${bannedList.length} Banned</span>` : ''}</div>
          <div style="display:flex;gap:5px">
            ${party.inviteOnly && party.inviteCode ? `<button class="btn btn-xs" onclick="copyText('${escapeAttr(party.inviteCode)}')">📋 ${escapeHtml(party.inviteCode)}</button>` : ''}
            <button class="btn btn-xs" onclick="togglePartyRosterPanel()">Hide</button>
          </div>
        </div>
        ${party.members.map(aid => {
          const a = getAgent(aid);
          const isRowLeader = aid === party.leaderId;
          const isRowMe = aid === myId;
          const role = (party.memberRoles && party.memberRoles[aid]) || (isRowLeader ? 'Leader' : 'Scout');

          return `
            <div class="roster-row">
              <div class="roster-row-top">
                <div class="roster-user" onclick="openAgentProfile('${a.id}')">
                  ${renderAvatarHtml(a, 26)}
                  <div class="roster-user-info">
                    <div class="roster-handle">${escapeHtml(a.handle)} ${renderProInlineBadge(a)} ${isRowLeader ? '<span style="color:#fbbf24" title="Party Creator">★ Creator</span>' : ''} ${isRowMe ? '<span style="color:var(--text-2);font-weight:600">(You)</span>' : ''}</div>
                    <div class="roster-sub">${escapeHtml(a.name)} &bull; ${escapeHtml(role)}</div>
                  </div>
                </div>
                ${!canManage ? `<span class="badge-pill">${escapeHtml(role)}</span>` : ''}
              </div>
              <div class="roster-controls">
                ${!isRowMe ? `<button class="btn btn-xs btn-primary" title="Direct Message ${escapeAttr(a.handle)}" onclick="openDmWith('${a.id}')">💬 DM</button>` : ''}
                ${canManage ? `
                  <select class="role-select" title="Assign squad role" onchange="updatePartyMemberRole('${party.id}','${aid}', this.value)">
                    ${PARTY_ROLES.map(r => `<option value="${r}" ${r === role ? 'selected' : ''}>${r}</option>`).join('')}
                  </select>
                ` : ''}
                ${(canManage && !isRowLeader) ? `
                  <button class="btn btn-xs" title="Remove from party" onclick="removePartyMember('${party.id}','${aid}', false)">Remove</button>
                  <button class="btn btn-xs btn-danger" title="Ban from this party permanently" onclick="banPartyMember('${party.id}','${aid}')">⛔ Ban</button>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
        ${bannedRosterHtml}
      </div>
    ` : '';

    const pinnedDisplay = (party.pinnedTopic && party.pinnedTopic.trim()) ? party.pinnedTopic.trim() : party.desc;

    const pendingBarHtml = (pendingPartyPhotoDataUrl || pendingPartyLogRef) ? `
      <div class="chat-pending-bar">
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          ${pendingPartyPhotoDataUrl ? `<img src="${escapeAttr(pendingPartyPhotoDataUrl)}" alt="Attachment" />` : ''}
          <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            ${pendingPartyPhotoDataUrl ? '<strong style="color:#7dd3fc">📷 Photo ready</strong> ' : ''}
            ${pendingPartyLogRef ? `<strong style="color:#fde68a">📓 Log: ${escapeHtml(pendingPartyLogRef.title)}</strong>` : ''}
          </div>
        </div>
        <button class="btn btn-xs btn-danger" onclick="clearPendingPartyAttachments()">✕</button>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="thread-toolbar">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <button class="btn btn-xs" onclick="activePartyChatId=null;editingPartyMsgId=null;renderPartiesDrawer()">← All Parties</button>
          ${isLeader ? `<span class="creator-badge">★ Creator</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
          <button class="btn btn-xs ${partyRosterExpanded ? 'btn-primary' : ''}" onclick="togglePartyRosterPanel()">👥 Group (${party.members.length})</button>
          ${canManage ? `<button class="btn btn-xs" onclick="openEditPartyModal('${party.id}')">⚙️ Edit</button>` : ''}
          <button class="btn btn-xs" onclick="locateParty('${party.id}')">📍 Locate</button>
        </div>
      </div>

      <div class="drawer-body" style="gap:10px">
        <div class="pinned-topic-bar">
          <div style="min-width:0;flex:1">
            <div class="pinned-topic-label">📌 Pinned Thread Briefing</div>
            <div class="pinned-topic-text">${escapeHtml(pinnedDisplay)}</div>
          </div>
          ${canManage ? `<button class="btn btn-xs" onclick="editPinnedTopicPrompt('${party.id}')">✏️ Edit Pin</button>` : ''}
        </div>

        ${pendingApprovalsHtml}
        ${rosterPanelHtml}

        <div class="chat-messages" id="partyChatList">
          ${(party.messages || []).length === 0 ? `
            <div style="text-align:center;color:var(--text-2);padding:20px 10px;font-size:12.5px">
              No transmissions yet. Share a photo, link a Field Log, triangulate a target, or drop a briefing below.
            </div>
          ` : (party.messages || []).map(m => {
            const a = getAgent(m.agentId);
            const mine = m.agentId === myId;
            const senderRole = (party.memberRoles && party.memberRoles[m.agentId]) || (m.agentId === party.leaderId ? 'Leader' : 'Scout');
            const isEditing = editingPartyMsgId === m.id;
            const canDeleteMsg = mine || canManage;

            return `
              <div class="chat-msg ${mine ? 'mine' : ''}">
                <div class="chat-msg-head">
                  <span class="agent-link" onclick="openAgentProfile('${a.id}')">${escapeHtml(a.handle)}</span> ${renderProInlineBadge(a)}
                  <span class="badge-pill" style="font-size:9.5px;padding:1px 6px">${escapeHtml(senderRole)}</span>
                  <span style="color:var(--text-2)">• ${m.time}${m.editedAt ? ' (edited)' : ''}</span>
                </div>
                ${isEditing ? `
                  <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
                    <input class="input" id="editMsgInput_${m.id}" value="${escapeAttr(m.text)}" onkeydown="if(event.key==='Enter') saveEditedPartyMessage('${party.id}','${m.id}')" />
                    <div style="display:flex;gap:5px">
                      <button class="btn btn-xs btn-primary" onclick="saveEditedPartyMessage('${party.id}','${m.id}')">Save</button>
                      <button class="btn btn-xs" onclick="editingPartyMsgId=null;renderPartiesDrawer()">Cancel</button>
                    </div>
                  </div>
                ` : `
                  ${m.text ? `<div class="chat-msg-body">${escapeHtml(m.text)}</div>` : ''}
                `}
                ${m.imageUrl ? `<div class="chat-img-wrap" onclick="openImageLightbox('${escapeAttr(m.imageUrl)}', '${escapeAttr(a.handle)} in ${escapeAttr(party.name)}')"><img loading="lazy" decoding="async" src="${escapeAttr(m.imageUrl)}" alt="Shared photo" /></div>` : ''}
                ${m.logRef ? registerLinkedLogCard(m.logRef) : ''}
                ${m.coords ? `<div class="coord-pill ${(m.coords.label || '').includes('TRIANGULATED') ? 'tri-pill' : ''}" onclick="flyToCoords(${m.coords.lat},${m.coords.lng},'${escapeAttr(m.coords.label)}')">${(m.coords.label || '').includes('TRIANGULATED') ? '🎯' : '📍'} ${escapeHtml(m.coords.label)} (${m.coords.lat}, ${m.coords.lng})</div>` : ''}
                ${!isEditing ? `
                  <div class="chat-msg-actions">
                    ${!mine ? `<button class="btn btn-xs" onclick="openDmWith('${a.id}')">💬 DM</button>` : ''}
                    ${mine ? `<button class="btn btn-xs" onclick="startEditPartyMessage('${m.id}')">✏️ Edit</button>` : ''}
                    ${canDeleteMsg ? `<button class="btn btn-xs btn-danger" onclick="deletePartyMessage('${party.id}','${m.id}')">🗑️</button>` : ''}
                    ${(canManage && !mine && m.agentId !== party.leaderId && !bannedList.includes(m.agentId)) ? `<button class="btn btn-xs btn-danger" title="Ban ${escapeAttr(a.handle)} from this party" onclick="banPartyMember('${party.id}','${a.id}')">⛔ Ban</button>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="chat-composer">
        ${pendingBarHtml}
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <button class="btn btn-xs btn-gold" onclick="openTriangulateModal('${party.id}')">🎯 Triangulate</button>
          <button class="btn btn-xs" onclick="shareMapCoordsToParty('${party.id}')">📍 Pin</button>
          <label class="btn btn-xs" style="cursor:pointer">
            📷 Photo
            <input type="file" accept="image/*" style="display:none" onchange="handlePartyChatPhotoSelect(this)" />
          </label>
          <button class="btn btn-xs" onclick="openLogAttachPicker('party','${party.id}')">📓 Link Log</button>
        </div>
        <div class="chat-input-row">
          <input class="input" id="partyChatInput" placeholder="Transmit to party..." onkeydown="if(event.key==='Enter') sendPartyMessage('${party.id}')" />
          <button class="btn btn-primary" onclick="sendPartyMessage('${party.id}')">Send</button>
        </div>
      </div>
    `;
    const list = document.getElementById('partyChatList');
    if (list && !editingPartyMsgId) list.scrollTop = list.scrollHeight;
    return;
  }

  titleEl.textContent = '🧭 Hunting Parties';
  subEl.textContent = 'Join public expeditions or manage your own squad thread';
  formBtn.style.display = 'inline-flex';
  const filtered = activePartyTab === 'joined' ? state.parties.filter(p => myId && (p.members.includes(myId) || p.leaderId === myId)) : state.parties;

  container.innerHTML = `
    <div class="drawer-body">
      <div class="tabs">
        <button class="tab-btn ${activePartyTab === 'all' ? 'active' : ''}" onclick="activePartyTab='all';renderPartiesDrawer()">All (${state.parties.length})</button>
        <button class="tab-btn ${activePartyTab === 'joined' ? 'active' : ''}" onclick="activePartyTab='joined';renderPartiesDrawer()">Joined (${state.parties.filter(p => myId && (p.members.includes(myId) || p.leaderId === myId)).length})</button>
      </div>
      ${filtered.length === 0 ? `<div style="text-align:center;color:var(--text-2);padding:24px;font-size:13px">No hunting parties here yet. Click "+ Form Party" above to start one.</div>` : filtered.map(p => {
        const cat = getCategory(p.category);
        const leader = getAgent(p.leaderId);
        const isLeader = myId && p.leaderId === myId;
        const isBannedFromThis = Boolean(myId && !isLeader && !(me && me.isAdmin) && (p.bannedMembers || []).includes(myId));
        const joined = myId && !isBannedFromThis && (p.members.includes(myId) || isLeader);
        const pending = myId && !isBannedFromThis && (p.pendingRequests || []).includes(myId);
        return `
          <div class="party-card" style="${isBannedFromThis ? 'border-color:rgba(239,68,68,0.45);opacity:0.82' : ''}">
            <div class="party-head">
              <div>
                <div class="party-title">${escapeHtml(p.name)} ${isLeader ? '<span class="creator-badge" style="margin-left:4px">★ Yours</span>' : ''}</div>
                <div class="party-meta">📍 ${escapeHtml(p.region)} &bull; Leader: <span class="agent-link" onclick="openAgentProfile('${leader.id}')">${escapeHtml(leader.handle)}</span></div>
              </div>
              <span class="badge-pill" style="color:${p.inviteOnly ? '#fbbf24' : '#4ade80'}">${p.inviteOnly ? '🔒 Invite Only' : '🌐 Public'}</span>
            </div>
            <div style="font-size:12px;color:var(--text-1)">${escapeHtml(p.desc)}</div>
            <div class="party-meta"><span style="color:${cat ? cat.color : '#fbbf24'};font-weight:700">Target: ${cat ? cat.name : 'Uncatalogued'}</span> &bull; ${p.members.length} Agent${p.members.length === 1 ? '' : 's'}${isLeader && (p.bannedMembers || []).length ? ` &bull; <span style="color:#fca5a5">${p.bannedMembers.length} Banned</span>` : ''}</div>
            <div class="party-actions">
              ${isBannedFromThis ? `
                <span class="badge-pill" style="color:#fca5a5;border-color:rgba(239,68,68,0.5)">⛔ Banned from Party</span>
                <button class="btn btn-sm" onclick="locateParty('${p.id}')">📍 Locate</button>
              ` : joined ? `
                <button class="btn btn-sm btn-primary" onclick="openPartyChat('${p.id}')">💬 Open Thread</button>
                ${isLeader ? `<button class="btn btn-sm btn-gold" onclick="openEditPartyModal('${p.id}')">⚙️ Manage</button>` : ''}
                <button class="btn btn-sm" onclick="locateParty('${p.id}')">📍 Locate</button>
                ${!isLeader ? `<button class="btn btn-sm btn-danger" onclick="leaveParty('${p.id}')">Leave</button>` : ''}
              ` : p.inviteOnly ? `
                <button class="btn btn-sm btn-gold" onclick="promptInviteCode('${p.id}')">🔑 Code</button>
                ${pending
                  ? `<button class="btn btn-sm" onclick="${IS_LIVE ? '' : `approvePartyMember('${p.id}','${myId}')`}">⏳ Pending${IS_LIVE ? '' : ' (Simulate)'}</button>`
                  : `<button class="btn btn-sm" onclick="requestPartyInvite('${p.id}')">✉️ Request</button>`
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
  const pCheck = state.parties.find(x => x.id === partyId);
  if (pCheck && (pCheck.bannedMembers || []).includes(state.currentUserId)) {
    showToast('⛔ You have been banned from joining this hunting party.');
    return;
  }
  if (IS_LIVE) {
    const { error } = await sb.from('party_members').insert({ party_id: partyId, agent_id: state.currentUserId, status: 'member', role: 'Scout' });
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p && !p.members.includes(state.currentUserId)) {
      p.members.push(state.currentUserId);
      p.memberRoles = p.memberRoles || {};
      p.memberRoles[state.currentUserId] = 'Scout';
    }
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
  if ((p.bannedMembers || []).includes(state.currentUserId)) {
    showToast('⛔ You have been banned from this hunting party.');
    return;
  }
  const code = prompt(`Enter invite code for ${p.name}${IS_LIVE ? '' : ' (Demo hint: ' + p.inviteCode + ')'}:`);
  if (!code) return;

  if (IS_LIVE) {
    const { data, error } = await sb.rpc('join_party_with_code', { p_party_id: partyId, p_code: code.trim() });
    if (error) {
      if (code.trim().toUpperCase() === (p.inviteCode || '').toUpperCase()) {
        await joinParty(partyId);
        openPartyChat(partyId);
      } else {
        showToast('❌ Invalid invite code.');
      }
      return;
    }
    if (data === true) {
      await refreshFromSupabase();
      openPartyChat(partyId);
      showToast('🔓 Invite code accepted! Joined party.', true);
    } else {
      showToast('❌ Invalid invite code.');
    }
    return;
  }

  if (code.trim().toUpperCase() === (p.inviteCode || '').toUpperCase()) {
    await joinParty(partyId);
    openPartyChat(partyId);
  } else {
    showToast('❌ Invalid invite code.');
  }
}

async function requestPartyInvite(partyId) {
  if (!requireSignedInActive()) return;
  const pCheck = state.parties.find(x => x.id === partyId);
  if (pCheck && (pCheck.bannedMembers || []).includes(state.currentUserId)) {
    showToast('⛔ You have been banned from this hunting party.');
    return;
  }
  if (IS_LIVE) {
    const { error } = await sb.from('party_members').insert({ party_id: partyId, agent_id: state.currentUserId, status: 'pending', role: 'Scout' });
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
    const { error } = await sb.from('party_members').update({ status: 'member', role: 'Scout' }).eq('party_id', partyId).eq('agent_id', agentId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.pendingRequests = p.pendingRequests.filter(x => x !== agentId);
      if (!p.members.includes(agentId)) p.members.push(agentId);
      p.memberRoles = p.memberRoles || {};
      p.memberRoles[agentId] = 'Scout';
    }
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('✅ Member approved!', true);
}

async function updatePartyMemberRole(partyId, agentId, newRole) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    const { error } = await sb.from('party_members').update({ role: newRole }).eq('party_id', partyId).eq('agent_id', agentId);
    if (error) { showToast('⚠️ Run supabase-schema.sql to enable role editing.'); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.memberRoles = p.memberRoles || {};
      p.memberRoles[agentId] = newRole;
      saveDemoState();
      renderPartiesDrawer();
    }
  }
  showToast(`🎖️ Updated role to ${newRole}.`);
}

async function removePartyMember(partyId, agentId, isDenial = false) {
  if (!requireSignedInActive()) return;
  const party = state.parties.find(x => x.id === partyId);
  if (party && agentId === party.leaderId) { showToast('Cannot remove the party creator.'); return; }
  const a = getAgent(agentId);
  if (!isDenial && !confirm(`Remove ${a.handle} from "${party ? party.name : 'this party'}"?`)) return;

  if (IS_LIVE) {
    const { error } = await sb.from('party_members').delete().eq('party_id', partyId).eq('agent_id', agentId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    if (party) {
      party.members = party.members.filter(x => x !== agentId);
      party.pendingRequests = party.pendingRequests.filter(x => x !== agentId);
    }
    saveDemoState();
    renderPartiesDrawer();
  }
  if (document.getElementById('modalBackdrop').classList.contains('open')) openEditPartyModal(partyId);
  showToast(isDenial ? `Denied join request from ${a.handle}.` : `Removed ${a.handle} from party.`);
}

async function banPartyMember(partyId, agentId) {
  if (!requireSignedInActive()) return;
  const party = state.parties.find(x => x.id === partyId);
  if (!party) return;
  if (agentId === party.leaderId) { showToast('Cannot ban the party creator.'); return; }
  const a = getAgent(agentId);
  const reason = prompt(`Ban ${a.handle} from "${party.name}"? They will be removed and blocked from rejoining.\n\nOptional reason:`, 'Disruptive behavior / removed by party creator');
  if (reason === null) return;
  const cleanReason = reason.trim() || 'Banned by party creator';

  if (IS_LIVE) {
    const { error } = await sb.from('party_members').upsert(
      { party_id: partyId, agent_id: agentId, status: 'banned', role: 'Banned', ban_reason: cleanReason },
      { onConflict: 'party_id,agent_id' }
    );
    if (error) { showToast('⚠️ Run supabase-schema.sql in Supabase to enable party bans.'); return; }
    await refreshFromSupabase();
  } else {
    party.members = party.members.filter(x => x !== agentId);
    party.pendingRequests = (party.pendingRequests || []).filter(x => x !== agentId);
    party.bannedMembers = party.bannedMembers || [];
    party.banReasons = party.banReasons || {};
    if (!party.bannedMembers.includes(agentId)) party.bannedMembers.push(agentId);
    party.banReasons[agentId] = cleanReason;
    saveDemoState();
    renderPartiesDrawer();
  }
  if (document.getElementById('modalBackdrop').classList.contains('open')) openEditPartyModal(partyId);
  showToast(`⛔ Banned ${a.handle} from "${party.name}".`);
}

async function unbanPartyMember(partyId, agentId) {
  if (!requireSignedInActive()) return;
  const party = state.parties.find(x => x.id === partyId);
  if (!party) return;
  const a = getAgent(agentId);

  if (IS_LIVE) {
    const { error } = await sb.from('party_members').delete().eq('party_id', partyId).eq('agent_id', agentId).eq('status', 'banned');
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    party.bannedMembers = (party.bannedMembers || []).filter(x => x !== agentId);
    if (party.banReasons) delete party.banReasons[agentId];
    saveDemoState();
    renderPartiesDrawer();
  }
  if (document.getElementById('modalBackdrop').classList.contains('open')) openEditPartyModal(partyId);
  showToast(`✅ Unbanned ${a.handle} from "${party.name}".`, true);
}

async function editPinnedTopicPrompt(partyId) {
  if (!requireSignedInActive()) return;
  const party = state.parties.find(p => p.id === partyId);
  if (!party) return;
  const next = prompt('Edit Pinned Thread Briefing:', party.pinnedTopic || party.desc);
  if (next === null) return;

  if (IS_LIVE) {
    const { error } = await sb.from('hunting_parties').update({ pinned_topic: next.trim() }).eq('id', partyId);
    if (error) { showToast('⚠️ Run supabase-schema.sql in Supabase to save thread edits.'); return; }
    await refreshFromSupabase();
  } else {
    party.pinnedTopic = next.trim();
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('📌 Pinned thread briefing updated!', true);
}

function startEditPartyMessage(msgId) {
  editingPartyMsgId = msgId;
  renderPartiesDrawer();
  const inp = document.getElementById(`editMsgInput_${msgId}`);
  if (inp) { inp.focus(); inp.select(); }
}

async function saveEditedPartyMessage(partyId, msgId) {
  if (!requireSignedInActive()) return;
  const inp = document.getElementById(`editMsgInput_${msgId}`);
  const nextText = inp ? inp.value.trim() : '';
  if (!nextText) return;

  if (IS_LIVE) {
    const { error } = await sb.from('party_messages').update({ body: nextText, edited_at: new Date().toISOString() }).eq('id', msgId);
    if (error) { showToast('⚠️ Run supabase-schema.sql to enable message editing.'); return; }
    editingPartyMsgId = null;
    await loadPartyMessagesLive(partyId);
    renderPartiesDrawer();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    const m = p && (p.messages || []).find(x => x.id === msgId);
    if (m) { m.text = nextText; m.editedAt = nowTime(); }
    editingPartyMsgId = null;
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('✏️ Message updated.');
}

async function deletePartyMessage(partyId, msgId) {
  if (!requireSignedInActive()) return;
  if (!confirm('Delete this transmission from the party thread?')) return;

  if (IS_LIVE) {
    const { error } = await sb.from('party_messages').delete().eq('id', msgId);
    if (error) { showToast('❌ ' + error.message); return; }
    await loadPartyMessagesLive(partyId);
    renderPartiesDrawer();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) p.messages = (p.messages || []).filter(m => m.id !== msgId);
    saveDemoState();
    renderPartiesDrawer();
  }
  showToast('🗑️ Message deleted.');
}

function openEditPartyModal(partyId) {
  if (!requireSignedInActive()) return;
  const party = state.parties.find(p => p.id === partyId);
  if (!party) return;
  const code = party.inviteCode || generateInviteCode();

  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:16px">⚙️ Edit Party &amp; Thread Settings</div>
        <div style="font-size:12px;color:var(--text-2)">Creator / Leader Controls for ${escapeHtml(party.name)}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitEditParty(event, '${party.id}')" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Unique Party / Thread Name</label><input class="input" id="editPartyName" required value="${escapeAttr(party.name)}" /></div>
        <div class="grid-2">
          <div class="field"><label>Target Class</label><select class="select" id="editPartyCat">${CATEGORIES.map(c => `<option value="${c.id}" ${c.id === party.category ? 'selected' : ''}>${c.name}</option>`).join('')}<option value="uncatalogued" ${party.category === 'uncatalogued' ? 'selected' : ''}>Uncatalogued (?)</option></select></div>
          <div class="field"><label>Region</label><input class="input" id="editPartyRegion" required value="${escapeAttr(party.region)}" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Staging Latitude</label><input class="input" id="editPartyLat" type="number" step="0.0001" value="${party.lat}" required /></div>
          <div class="field"><label>Staging Longitude</label><input class="input" id="editPartyLng" type="number" step="0.0001" value="${party.lng}" required /></div>
        </div>
        <div class="field"><label>Pinned Thread Briefing</label><input class="input" id="editPartyPin" value="${escapeAttr(party.pinnedTopic || '')}" placeholder="e.g., Sweep starts 11:00 PM at North Overlook..." /></div>
        <div class="field"><label>Expedition Description</label><textarea class="textarea" id="editPartyDesc" required>${escapeHtml(party.desc)}</textarea></div>
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Invite-Only Party</div><div style="font-size:11px;color:var(--text-2)">Require invite code or leader approval</div></div>
          <input type="checkbox" id="editPartyInviteOnly" ${party.inviteOnly ? 'checked' : ''} onchange="document.getElementById('editInviteCodeBox').style.display=this.checked?'flex':'none'" style="width:20px;height:20px;accent-color:var(--accent)" />
        </div>
        <div id="editInviteCodeBox" style="display:${party.inviteOnly ? 'flex' : 'none'};align-items:center;justify-content:space-between;background:var(--bg-2);border:1px solid rgba(245,158,11,0.45);border-radius:10px;padding:10px 12px;gap:8px">
          <div><div style="font-size:11px;color:var(--text-2)">Invite Code</div><div id="editPartyCodeDisplay" style="font-size:15px;font-weight:900;color:#fcd34d;letter-spacing:0.08em">${escapeHtml(code)}</div></div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn btn-sm" onclick="document.getElementById('editPartyCodeDisplay').textContent=generateInviteCode()">🔄 New</button>
            <button type="button" class="btn btn-sm" onclick="copyText(document.getElementById('editPartyCodeDisplay').textContent)">📋 Copy</button>
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Save Party &amp; Thread Changes</button>
      </form>
      <div style="padding-top:10px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div style="font-size:11.5px;color:var(--text-2)">Danger Zone: permanently delete this party &amp; its thread</div>
        <button class="btn btn-sm btn-danger" onclick="deleteParty('${party.id}')">🗑️ Disband Party</button>
      </div>
    </div>
  `);
}

async function submitEditParty(e, partyId) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const newName = document.getElementById('editPartyName').value.trim();
  if (isPartyNameTaken(newName, partyId)) {
    showToast(`❌ A hunting party named "${newName}" already exists. Thread names must be unique.`);
    return;
  }
  const inviteOnly = document.getElementById('editPartyInviteOnly').checked;
  const inviteCode = inviteOnly ? document.getElementById('editPartyCodeDisplay').textContent.trim() : '';
  const updates = {
    name: newName,
    category: document.getElementById('editPartyCat').value,
    region: document.getElementById('editPartyRegion').value.trim(),
    lat: parseFloat(document.getElementById('editPartyLat').value),
    lng: parseFloat(document.getElementById('editPartyLng').value),
    pinned_topic: document.getElementById('editPartyPin').value.trim(),
    description: document.getElementById('editPartyDesc').value.trim(),
    invite_only: inviteOnly,
    invite_code: ''
  };

  if (IS_LIVE) {
    const { error } = await sb.from('hunting_parties').update(updates).eq('id', partyId);
    if (error) {
      if (error.code === '23505') showToast('❌ That hunting party name is already taken. Choose a unique name.');
      else showToast('⚠️ Update failed: ' + error.message);
      return;
    }
    if (inviteOnly && inviteCode) {
      const { error: secErr } = await sb.from('party_secrets').upsert({ party_id: partyId, invite_code: inviteCode, updated_at: new Date().toISOString() }, { onConflict: 'party_id' });
      if (secErr) await sb.from('hunting_parties').update({ invite_code: inviteCode }).eq('id', partyId);
    } else {
      try { await sb.from('party_secrets').delete().eq('party_id', partyId); } catch (delErr) {}
    }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.name = updates.name; p.category = updates.category; p.region = updates.region;
      p.lat = updates.lat; p.lng = updates.lng; p.pinnedTopic = updates.pinned_topic;
      p.desc = updates.description; p.inviteOnly = updates.invite_only; p.inviteCode = inviteCode;
    }
    saveDemoState();
    renderAllUI();
  }
  closeModal();
  showToast(`✅ Updated "${updates.name}"!`, true);
}

async function deleteParty(partyId) {
  if (!requireSignedInActive()) return;
  if (!confirm('Permanently disband this Hunting Party and delete all messages in its thread?')) return;

  if (IS_LIVE) {
    const { error } = await sb.from('hunting_parties').delete().eq('id', partyId);
    if (error) { showToast('❌ ' + error.message); return; }
    activePartyChatId = null;
    await refreshFromSupabase();
  } else {
    state.parties = state.parties.filter(p => p.id !== partyId);
    activePartyChatId = null;
    saveDemoState();
    renderAllUI();
  }
  closeModal();
  showToast('🗑️ Hunting party disbanded.');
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
  const radiusMatch = String(label || '').match(/~([0-9.]+)\s*mi/i);
  if (radiusMatch) {
    const radMiles = parseFloat(radiusMatch[1]) || 25;
    openMapView('all');
    setTimeout(() => {
      plotTriangulationOnMap({
        targetLabel: String(label).replace(/^🎯\s*TRIANGULATED:\s*/i, ''),
        lat,
        lng,
        outerRadiusMiles: radMiles,
        coreRadiusMiles: Math.max(4, Math.round(radMiles * 0.42 * 10) / 10),
        confidence: 'Shared Squad Zone',
        points: []
      });
    }, 180);
    return;
  }
  openMapView('all', { lat, lng, zoom: 11 });
  setTimeout(() => {
    L.popup().setLatLng([lat, lng]).setContent(`<div class="cc-popup-card"><div class="cc-popup-body"><div class="cc-popup-title">📍 ${escapeHtml(label)}</div><div class="cc-popup-meta">${lat}, ${lng}</div></div></div>`).openOn(map);
  }, 450);
}

async function sendPartyMessage(partyId, coords = null) {
  if (!requireSignedInActive()) return;
  const input = document.getElementById('partyChatInput');
  const rawText = input ? input.value.trim() : '';
  const hasPhoto = Boolean(pendingPartyPhotoDataUrl);
  const hasLog = Boolean(pendingPartyLogRef);
  const text = rawText || (coords ? 'Shared live waypoint:' : hasLog ? `Shared field log: ${pendingPartyLogRef.title}` : hasPhoto ? 'Shared field photo' : '');
  if (!text && !hasPhoto && !hasLog) return;

  const imgToSend = pendingPartyPhotoDataUrl || null;
  const logToSend = pendingPartyLogRef || null;

  if (IS_LIVE) {
    const row = {
      party_id: partyId,
      agent_id: state.currentUserId,
      body: text,
      coord_lat: coords ? coords.lat : null,
      coord_lng: coords ? coords.lng : null,
      coord_label: coords ? coords.label : null
    };
    if (imgToSend) row.image_url = imgToSend;
    if (logToSend) row.log_ref = logToSend;

    const { error } = await sb.from('party_messages').insert(row);
    if (error) {
      if (/rate limit/i.test(String(error.message || ''))) showToast('⏳ ' + error.message);
      else showToast('⚠️ ' + (error.message || 'Could not send message. Run latest supabase-schema.sql.'));
      return;
    }
    if (input) input.value = '';
    pendingPartyPhotoDataUrl = '';
    pendingPartyLogRef = null;
    await loadPartyMessagesLive(partyId);
    renderPartiesDrawer();
    return;
  }

  const p = state.parties.find(x => x.id === partyId);
  p.messages.push({
    id: 'pm_' + Date.now(),
    agentId: state.currentUserId,
    time: nowTime(),
    text,
    imageUrl: imgToSend || '',
    logRef: logToSend,
    coords
  });
  if (input) input.value = '';
  pendingPartyPhotoDataUrl = '';
  pendingPartyLogRef = null;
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
// 9. DIRECT MESSAGES DRAWER (WITH CHAT PHOTOS + LINKED FIELD LOGS)
// ============================================================================

async function handleDmPhotoSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    pendingDmPhotoDataUrl = await uploadCompressedImage(file, 'dm', 820, 0.76);
    renderDmDrawer();
  } catch (e) {
    showToast('❌ Could not load image file.');
  }
}

function clearPendingDmAttachments() {
  pendingDmPhotoDataUrl = '';
  pendingDmLogRef = null;
  renderDmDrawer();
}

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

    const pendingBarHtml = (pendingDmPhotoDataUrl || pendingDmLogRef) ? `
      <div class="chat-pending-bar">
        <div style="display:flex;align-items:center;gap:8px;min-width:0">
          ${pendingDmPhotoDataUrl ? `<img src="${escapeAttr(pendingDmPhotoDataUrl)}" alt="Attachment" />` : ''}
          <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            ${pendingDmPhotoDataUrl ? '<strong style="color:#7dd3fc">📷 Photo ready</strong> ' : ''}
            ${pendingDmLogRef ? `<strong style="color:#fde68a">📓 Log: ${escapeHtml(pendingDmLogRef.title)}</strong>` : ''}
          </div>
        </div>
        <button class="btn btn-xs btn-danger" onclick="clearPendingDmAttachments()">✕</button>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="thread-toolbar">
        <button class="btn btn-xs" onclick="activeDmAgentId=null;renderDmDrawer()">← Inbox</button>
        <button class="btn btn-xs" onclick="openAgentProfile('${agent.id}')">View Dossier</button>
      </div>
      <div class="drawer-body">
        <div class="chat-messages" id="dmChatList">
          ${thread.messages.length === 0 ? `<div style="text-align:center;color:var(--text-2);padding:24px;font-size:13px">Start a direct field thread with ${escapeHtml(agent.handle)}. Share photos, waypoints, or linked Field Logs below.</div>` : thread.messages.map(m => {
            const mine = m.from === myId;
            const sender = getAgent(m.from);
            return `
              <div class="chat-msg ${mine ? 'mine' : ''}">
                <div class="chat-msg-head"><span class="agent-link" onclick="openAgentProfile('${sender.id}')">${escapeHtml(sender.handle)}</span><span style="color:var(--text-2)">• ${m.time}</span></div>
                ${m.text ? `<div class="chat-msg-body">${escapeHtml(m.text)}</div>` : ''}
                ${m.imageUrl ? `<div class="chat-img-wrap" onclick="openImageLightbox('${escapeAttr(m.imageUrl)}', 'Shared by ${escapeAttr(sender.handle)}')"><img loading="lazy" decoding="async" src="${escapeAttr(m.imageUrl)}" alt="Shared DM photo" /></div>` : ''}
                ${m.logRef ? registerLinkedLogCard(m.logRef) : ''}
                ${m.coords ? `<div class="coord-pill ${(m.coords.label || '').includes('TRIANGULATED') ? 'tri-pill' : ''}" onclick="flyToCoords(${m.coords.lat},${m.coords.lng},'${escapeAttr(m.coords.label)}')">${(m.coords.label || '').includes('TRIANGULATED') ? '🎯' : '📍'} ${escapeHtml(m.coords.label)} (${m.coords.lat}, ${m.coords.lng})</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="chat-composer">
        ${pendingBarHtml}
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-xs" onclick="shareMapCoordsToDm('${agent.id}')">📍 Coords</button>
          <label class="btn btn-xs" style="cursor:pointer">
            📷 Photo
            <input type="file" accept="image/*" style="display:none" onchange="handleDmPhotoSelect(this)" />
          </label>
          <button class="btn btn-xs" onclick="openLogAttachPicker('dm','${agent.id}')">📓 Link Log</button>
        </div>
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
  const others = state.agents.filter(a => a.id !== myId && a.id !== 'cc_archives');
  const filtered = searchQuery ? others.filter(a => (a.handle + ' ' + a.name + ' ' + a.region).toLowerCase().includes(searchQuery.toLowerCase())) : others;

  container.innerHTML = `
    <div class="drawer-body">
      <input class="input" placeholder="Search Field Agents (@handle, region)..." value="${escapeAttr(searchQuery)}" oninput="renderDmDrawer(this.value)" />
      ${filtered.length === 0 ? `<div style="text-align:center;color:var(--text-2);padding:20px;font-size:12.5px">No other Field Agents found yet.</div>` : filtered.map(a => {
        const thread = state.dms[a.id];
        const last = thread && thread.messages.length ? thread.messages[thread.messages.length - 1] : null;
        const unread = thread ? thread.unread : 0;
        return `
          <div class="party-card" style="cursor:pointer;flex-direction:row;align-items:center;gap:11px" onclick="openDmDrawer('${a.id}')">
            ${renderAvatarHtml(a, 36)}
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-weight:800;font-size:13px">${escapeHtml(a.handle)} ${a.isPrivate ? '🔒' : ''}</span>${unread > 0 ? `<span class="badge-dot">${unread}</span>` : `<span style="font-size:11px;color:var(--text-2)">${last ? last.time : 'New'}</span>`}</div>
              <div style="font-size:12px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last ? escapeHtml(last.text || (last.imageUrl ? '📷 Photo' : '📓 Linked Log')) : `${escapeHtml(a.region)} • Tap to DM`}</div>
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
  const rawText = input ? input.value.trim() : '';
  const hasPhoto = Boolean(pendingDmPhotoDataUrl);
  const hasLog = Boolean(pendingDmLogRef);
  const text = rawText || (coords ? 'Shared coordinate:' : hasLog ? `Shared field log: ${pendingDmLogRef.title}` : hasPhoto ? 'Shared field photo' : '');
  if (!text && !hasPhoto && !hasLog) return;

  const imgToSend = pendingDmPhotoDataUrl || null;
  const logToSend = pendingDmLogRef || null;

  if (IS_LIVE) {
    const row = {
      sender_id: state.currentUserId,
      recipient_id: agentId,
      body: text,
      coord_lat: coords ? coords.lat : null,
      coord_lng: coords ? coords.lng : null,
      coord_label: coords ? coords.label : null
    };
    if (imgToSend) row.image_url = imgToSend;
    if (logToSend) row.log_ref = logToSend;

    const { error } = await sb.from('direct_messages').insert(row);
    if (error) {
      showToast('⚠️ Run the v6 supabase-schema.sql in Supabase to send photos/logs in DMs.');
      return;
    }
    if (input) input.value = '';
    pendingDmPhotoDataUrl = '';
    pendingDmLogRef = null;
    await refreshFromSupabase();
    return;
  }

  if (!state.dms[agentId]) state.dms[agentId] = { unread: 0, messages: [] };
  state.dms[agentId].messages.push({
    id: 'd_' + Date.now(),
    from: state.currentUserId,
    time: nowTime(),
    text,
    imageUrl: imgToSend || '',
    logRef: logToSend,
    coords
  });
  if (input) input.value = '';
  pendingDmPhotoDataUrl = '';
  pendingDmLogRef = null;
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
// 10. MODALS: PROFILE (WITH THEMED AVATAR PICKER), ADMIN, SEPARATE LOGS &
//     REPORTS VIEWS, REPORT SIGHTING, CREATE PARTY (UNIQUE NAMES)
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
        <div style="display:flex;align-items:center;gap:10px">${renderAvatarHtml(agent, 38)}<div><div style="font-weight:800;font-size:15px">${escapeHtml(agent.handle)} 🔒</div><div style="font-size:12px;color:var(--text-2)">Private Field Dossier</div></div></div>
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

  const agentSightings = getAllSightings(true).filter(s => s.agentId === agentId);
  const agentParties = state.parties.filter(p => p.members.includes(agentId) || p.leaderId === agentId);
  const nextRankHtml = stats.nextRank ? `
    <div style="font-size:11px;color:var(--text-2);margin-top:8px">Next Rank: <strong style="color:var(--text-0)">${stats.nextRank.badge} ${stats.nextRank.name}</strong></div>
    <div class="grid-2" style="margin-top:6px">
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Upvotes</span><span>${stats.upvotes}/${stats.nextRank.minUpvotes}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.upvotes/stats.nextRank.minUpvotes)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Reports</span><span>${stats.reports}/${stats.nextRank.minReports}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.reports/stats.nextRank.minReports)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Logs</span><span>${stats.logs}/${stats.nextRank.minLogs}</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.logs/stats.nextRank.minLogs)*100)}%"></div></div></div>
      <div><div style="font-size:11px;display:flex;justify-content:space-between"><span>Hours</span><span>${stats.hours}/${stats.nextRank.minHours}h</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,(stats.hours/stats.nextRank.minHours)*100)}%"></div></div></div>
    </div>
  ` : `<div style="font-size:12px;color:#4ade80;margin-top:6px;font-weight:700">Maximum Apex Investigator Rank Reached!</div>`;

  const incomingAccessHtml = (isMe && state.incomingAccessReqs.length > 0) ? `
    <div style="background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.4);border-radius:12px;padding:11px;display:flex;flex-direction:column;gap:7px">
      <div style="font-size:11.5px;font-weight:800;color:#7dd3fc">🔓 Private Profile Access Requests (${state.incomingAccessReqs.length})</div>
      ${state.incomingAccessReqs.map(req => {
        const u = getAgent(req.requesterId);
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px">
            <span class="agent-link" onclick="openAgentProfile('${u.id}')">${escapeHtml(u.handle)} (${escapeHtml(u.name)})</span>
            <div style="display:flex;gap:5px">
              <button class="btn btn-xs btn-primary" onclick="respondProfileAccess('${u.id}', true)">Approve</button>
              <button class="btn btn-xs btn-danger" onclick="respondProfileAccess('${u.id}', false)">Deny</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  openModal(`
    <div class="modal-head">
      <div style="display:flex;align-items:center;gap:11px">
        ${renderAvatarHtml(agent, 44)}
        <div>
          <div style="font-weight:800;font-size:16px">${escapeHtml(agent.name)} <span style="color:#7dd3fc;font-size:13px">${escapeHtml(agent.handle)}</span> ${renderProInlineBadge(agent)} ${agent.isBanned ? '<span class="badge-pill" style="color:#fca5a5">BANNED</span>' : ''}</div>
          <div style="font-size:12px;color:var(--gold);font-weight:700">${stats.rank.badge} ${stats.rank.name} &bull; "${getEquippedTitleName(agentId)}"</div>
        </div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="rank-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div><div style="font-size:11px;color:var(--text-2);text-transform:uppercase;font-weight:700">Field Progression</div><div style="font-size:15px;font-weight:800;color:#fcd34d">Rank ${stats.rankLevel}: ${stats.rank.badge} ${stats.rank.name}</div></div>
          <div style="display:flex;gap:6px;font-size:12px;font-weight:700;flex-wrap:wrap">
            <span class="badge-pill">▲ ${stats.upvotes}</span><span class="badge-pill">📍 ${stats.reports}</span><span class="badge-pill">📓 ${stats.logs}</span><span class="badge-pill">⏱ ${stats.hours}h</span>
          </div>
        </div>
        ${nextRankHtml}
      </div>

      ${incomingAccessHtml}

      ${isMe ? `
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Private Account</div><div style="font-size:11px;color:var(--text-2)">Require approval before others can view your full dossier.</div></div>
          <div class="switch ${agent.isPrivate ? 'on' : ''}" onclick="toggleMyPrivacy()"></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" style="flex:1" onclick="openEditProfileModal()">✏️ Edit Profile, Avatar &amp; Gear</button>
          ${IS_LIVE ? `<button class="btn btn-danger" onclick="signOutLive()">Sign Out</button>` : ''}
        </div>
      ` : `
        <div style="display:flex;gap:8px">
          ${agent.id !== 'cc_archives' ? `<button class="btn btn-primary" style="flex:1" onclick="openDmWith('${agent.id}')">💬 Direct Message</button>` : ''}
          ${(isAdminViewer && agent.id !== 'cc_archives') ? `<button class="btn btn-danger" onclick="toggleBanAgent('${agent.id}')">${agent.isBanned ? 'Unban Agent' : '⛔ Ban Agent'}</button>` : ''}
        </div>
      `}

      <div class="mini-stat">
        <div class="mini-stat-lbl">Region &amp; Field Gear</div>
        <div style="font-size:13px;margin-top:4px"><strong>📍 ${escapeHtml(agent.region)}</strong></div>
        <div style="font-size:12px;color:var(--text-2);margin-top:3px">🎒 ${escapeHtml(agent.gear)}</div>
        <div style="font-size:12px;color:var(--text-1);margin-top:6px">${escapeHtml(agent.bio)}</div>
      </div>

      ${agentParties.length ? `
        <div>
          <div class="mini-stat-lbl" style="margin-bottom:6px">Active Hunting Parties (${agentParties.length})</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${agentParties.map(p => `
              <div class="party-card" style="padding:9px 11px;cursor:pointer" onclick="closeModal();openPartiesDrawer('${p.id}')">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <strong style="font-size:12.5px">🧭 ${escapeHtml(p.name)}</strong>
                  <span class="badge-pill">${p.leaderId === agentId ? '★ Leader' : escapeHtml((p.memberRoles && p.memberRoles[agentId]) || 'Member')}</span>
                </div>
                <div style="font-size:11px;color:var(--text-2)">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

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
          ${agentSightings.length ? agentSightings.slice(0, 15).map(s => `
            <div class="sighting-item" onclick="closeModal();flyToSighting('${s.id}')">
              <div class="sighting-item-body">
                <div class="sighting-item-top"><div class="sighting-item-title">${escapeHtml(s.title)}</div><span class="badge-pill">▲ ${s.upvotes}</span></div>
                <div class="sighting-item-meta">📍 ${escapeHtml(s.location)} &bull; ${s.date}</div>
              </div>
            </div>
          `).join('') : '<span style="font-size:12px;color:var(--text-2)">No sightings logged yet.</span>'}
        </div>
      </div>
    </div>
  `);
}

function selectEditAvatar(presetId) {
  selectedEditAvatarPreset = presetId;
  const wrap = document.getElementById('editAvatarGridWrap');
  if (wrap) wrap.innerHTML = renderAvatarPickerGrid(selectedEditAvatarPreset, 'selectEditAvatar');
}

function openEditProfileModal() {
  const me = getMe();
  if (!me) return;
  selectedEditAvatarPreset = me.avatarPreset || 'compass';
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">✏️ Edit Field Agent Dossier</div><div style="font-size:12px;color:var(--text-2)">${escapeHtml(me.handle)}</div></div>
      <button class="btn btn-sm" onclick="openAgentProfile('${me.id}')">← Back</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitEditProfile(event)" style="display:flex;flex-direction:column;gap:12px">
        <div class="field">
          <label>Choose Themed Profile Picture</label>
          <div id="editAvatarGridWrap">${renderAvatarPickerGrid(selectedEditAvatarPreset, 'selectEditAvatar')}</div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Unique Display Name</label><input class="input" id="profName" required value="${escapeAttr(me.name)}" /></div>
          <div class="field"><label>Fallback Initials Color</label><input class="input" id="profColor" type="color" value="${escapeAttr(me.color)}" style="height:40px;padding:4px" /></div>
        </div>
        <div class="field"><label>Region / Sector</label><input class="input" id="profRegion" required value="${escapeAttr(me.region)}" placeholder="e.g., Northeast Georgia / Appalachia" /></div>
        <div class="field"><label>Field Gear Loadout</label><input class="input" id="profGear" value="${escapeAttr(me.gear)}" placeholder="e.g., FLIR Thermal, EMF Meter, Parabolic Mic" /></div>
        <div class="field"><label>Bio</label><textarea class="textarea" id="profBio">${escapeHtml(me.bio)}</textarea></div>
        <button type="submit" class="btn btn-primary">Save Profile &amp; Avatar</button>
      </form>
    </div>
  `);
}

async function submitEditProfile(e) {
  e.preventDefault();
  const me = getMe();
  if (!me) return;
  const display_name = document.getElementById('profName').value.trim();
  if (isDisplayNameTaken(display_name, me.id)) {
    showToast(`❌ Display Name "${display_name}" is already taken. All agent names must be unique.`);
    return;
  }
  const avatar_color = document.getElementById('profColor').value;
  const avatar_preset = selectedEditAvatarPreset || 'compass';
  const region = document.getElementById('profRegion').value.trim();
  const gear = document.getElementById('profGear').value.trim();
  const bio = document.getElementById('profBio').value.trim();
  const initials = (display_name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2) || 'FA').toUpperCase();

  if (IS_LIVE) {
    let { error } = await sb.from('profiles').update({
      display_name, avatar_color, avatar_preset, region, gear, bio, initials
    }).eq('id', me.id);
    if (error && error.code === '23505') {
      showToast('❌ That Display Name is already in use. Choose a unique name.');
      return;
    }
    if (error) {
      // Fallback if v6 avatar_preset column not added yet
      const retry = await sb.from('profiles').update({ display_name, avatar_color, region, gear, bio, initials }).eq('id', me.id);
      if (retry.error) { showToast('❌ ' + retry.error.message); return; }
      showToast('⚠️ Profile saved! Run v6 supabase-schema.sql to persist themed avatars in cloud.');
    }
    await refreshFromSupabase();
  } else {
    me.name = display_name; me.color = avatar_color; me.avatarPreset = avatar_preset;
    me.region = region; me.gear = gear; me.bio = bio; me.initials = initials;
    saveDemoState();
    renderAllUI();
  }
  showToast('✅ Profile & avatar updated!', true);
  openAgentProfile(me.id);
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

async function respondProfileAccess(requesterId, approve) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    if (approve) {
      await sb.from('profile_access_requests').update({ status: 'approved' }).eq('target_agent_id', state.currentUserId).eq('requester_id', requesterId);
    } else {
      await sb.from('profile_access_requests').delete().eq('target_agent_id', state.currentUserId).eq('requester_id', requesterId);
    }
    await refreshFromSupabase();
  }
  showToast(approve ? '✅ Access approved!' : 'Access request denied.');
  openAgentProfile(state.currentUserId);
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
  if (document.getElementById('modalBackdrop').classList.contains('open')) openAgentProfile(me.id);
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
// ADMIN MODERATION PANEL
// ============================================================================

function openAdminModal() {
  const me = getMe();
  if (!me || !me.isAdmin) { showToast('⛔ Admin privileges required.'); return; }

  const bugs = (state.feedbackItems || []).filter(f => f.kind === 'bug');
  const openBugs = bugs.filter(b => !['fixed', 'closed'].includes(b.status));
  const suggestions = [...(state.feedbackItems || []).filter(f => f.kind === 'suggestion')].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  const commLore = state.communityLexicon || [];
  const pendingLore = commLore.filter(l => l.status === 'pending');

  const flagsHtml = state.flags.length === 0
    ? '<div style="text-align:center;color:var(--text-2);padding:20px">No reported pins in queue.</div>'
    : state.flags.map(f => {
        const s = getSightingById(f.sightingId);
        const rep = getAgent(f.reporterId);
        return `
          <div class="party-card" style="border-color:rgba(239,68,68,0.45)">
            <div class="party-head">
              <div>
                <div class="party-title">🚩 ${s ? escapeHtml(s.title) : 'Removed Sighting'} ${(s && s.isHidden) ? '<span class="hidden-pin-badge">AUTO-HIDDEN</span>' : ''}</div>
                <div class="party-meta">Reported by ${escapeHtml(rep.handle)} on ${f.date}</div>
              </div>
              <span class="badge-pill" style="color:#fca5a5">${escapeHtml(f.reasonCategory || 'Review')}</span>
            </div>
            <div style="font-size:12px;color:#fecaca">${escapeHtml(f.reason)}</div>
            <div class="party-actions">
              ${s ? `<button class="btn btn-sm" onclick="closeModal();flyToSighting('${s.id}')">Inspect Pin</button>` : ''}
              ${(s && !s.isArchival && s.isHidden) ? `<button class="btn btn-sm btn-primary" onclick="restoreHiddenSighting('${s.id}')">✅ Restore Pin</button>` : ''}
              ${(s && !s.isArchival) ? `<button class="btn btn-sm btn-danger" onclick="deleteSighting('${s.id}')">🗑️ Delete Report</button>` : ''}
              <button class="btn btn-sm" onclick="dismissFlag('${f.id}')">✓ Dismiss</button>
            </div>
          </div>
        `;
      }).join('');

  const bugsHtml = bugs.length === 0
    ? '<div style="text-align:center;color:var(--text-2);padding:20px">No bug reports submitted yet.</div>'
    : bugs.map(b => {
        const rep = getAgent(b.userId);
        return `
          <div class="party-card" style="border-color:rgba(239,68,68,0.38)">
            <div class="party-head">
              <div>
                <div class="party-title">🐛 ${escapeHtml(b.title)}</div>
                <div class="party-meta">${escapeHtml(rep.handle)} &bull; ${escapeHtml(b.category)} &bull; ${escapeHtml(b.date)}</div>
              </div>
              <div style="display:flex;gap:5px;align-items:center">
                <span class="sev-chip ${escapeAttr(b.severity)}">${escapeHtml(b.severity)}</span>
                <span class="status-chip ${escapeAttr(b.status)}">${escapeHtml(b.status.replace('_', ' '))}</span>
              </div>
            </div>
            <div style="font-size:12px;color:var(--text-1)">${escapeHtml(b.description)}</div>
            ${b.deviceInfo ? `<div style="font-size:10.5px;color:var(--text-2);font-family:monospace">📱 ${escapeHtml(b.deviceInfo)}</div>` : ''}
            ${b.adminResponse ? `<div class="admin-reply-box"><strong>Admin Reply:</strong> ${escapeHtml(b.adminResponse)}</div>` : ''}
            <div class="party-actions">
              <select class="role-select" onchange="updateFeedbackStatus('${b.id}', this.value)">
                ${['open', 'investigating', 'in_progress', 'fixed', 'closed'].map(st => `<option value="${st}" ${b.status === st ? 'selected' : ''}>Status: ${st.replace('_', ' ')}</option>`).join('')}
              </select>
              <button class="btn btn-xs btn-primary" onclick="replyToFeedback('${b.id}')">💬 Reply</button>
              <button class="btn btn-xs btn-danger" onclick="deleteFeedbackItem('${b.id}')">🗑️ Delete</button>
            </div>
          </div>
        `;
      }).join('');

  const suggestionsHtml = suggestions.length === 0
    ? '<div style="text-align:center;color:var(--text-2);padding:20px">No community suggestions yet.</div>'
    : suggestions.map(sg => {
        const rep = getAgent(sg.userId);
        return `
          <div class="party-card" style="border-color:rgba(245,158,11,0.35)">
            <div class="party-head">
              <div>
                <div class="party-title">💡 ${escapeHtml(sg.title)}</div>
                <div class="party-meta">${escapeHtml(rep.handle)} &bull; ${escapeHtml(sg.category)} &bull; ${escapeHtml(sg.date)}</div>
              </div>
              <div style="display:flex;gap:5px;align-items:center">
                <span class="badge-pill" style="color:#fde68a">▲ ${sg.upvotes || 0}</span>
                <span class="status-chip ${escapeAttr(sg.status)}">${escapeHtml(sg.status.replace('_', ' '))}</span>
              </div>
            </div>
            <div style="font-size:12px;color:var(--text-1)">${escapeHtml(sg.description)}</div>
            ${sg.adminResponse ? `<div class="admin-reply-box"><strong>Admin Reply:</strong> ${escapeHtml(sg.adminResponse)}</div>` : ''}
            <div class="party-actions">
              <select class="role-select" onchange="updateFeedbackStatus('${sg.id}', this.value)">
                ${['submitted', 'reviewing', 'planned', 'in_progress', 'shipped', 'declined'].map(st => `<option value="${st}" ${sg.status === st ? 'selected' : ''}>Status: ${st.replace('_', ' ')}</option>`).join('')}
              </select>
              <button class="btn btn-xs btn-primary" onclick="replyToFeedback('${sg.id}')">💬 Reply</button>
              <button class="btn btn-xs btn-danger" onclick="deleteFeedbackItem('${sg.id}')">🗑️ Delete</button>
            </div>
          </div>
        `;
      }).join('');

  const loreQueueHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <div style="font-size:12px;color:var(--text-2)">Approve community-submitted bestiary entries or publish new lore straight to the live cloud.</div>
      <button class="btn btn-xs btn-gold" onclick="openProposeLexiconModal()">+ Publish New Lore Live</button>
    </div>
    ${commLore.length === 0 ? '<div style="text-align:center;color:var(--text-2);padding:20px">No live community lexicon entries yet.</div>' : commLore.map(l => {
      const author = getAgent(l.authorId);
      return `
        <div class="party-card" style="border-color:${l.status === 'pending' ? 'rgba(245,158,11,0.5)' : 'var(--border)'}">
          <div class="party-head">
            <div>
              <div class="party-title">📖 ${escapeHtml(l.name)}</div>
              <div class="party-meta">By ${escapeHtml(author.handle)} &bull; ${escapeHtml(l.group)} &bull; 📍 ${escapeHtml(l.region)}</div>
            </div>
            <span class="status-chip ${escapeAttr(l.status)}">${escapeHtml(l.status)}</span>
          </div>
          <div style="font-size:12px;color:var(--text-1)">${escapeHtml(l.summary)}</div>
          <div class="party-actions">
            ${l.status !== 'approved' ? `<button class="btn btn-xs btn-primary" onclick="moderateCommunityLexicon('${l.id}', 'approved')">✓ Approve &amp; Publish Live</button>` : ''}
            ${l.status === 'pending' ? `<button class="btn btn-xs" onclick="moderateCommunityLexicon('${l.id}', 'rejected')">✕ Reject</button>` : ''}
            <button class="btn btn-xs btn-danger" onclick="deleteCommunityLexicon('${l.id}')">🗑️ Delete</button>
          </div>
        </div>
      `;
    }).join('')}
  `;

  const allReportsHtml = state.sightings.length === 0
    ? '<div style="text-align:center;color:var(--text-2);padding:20px">No live user reports submitted yet.</div>'
    : [...state.sightings].reverse().map(s => {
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

  const agentsHtml = state.agents.filter(a => a.id !== me.id && a.id !== 'cc_archives').map(a => `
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

  const sp = state.spotlight || { eyebrow: '🌟 Weekly Regional Spotlight', title: '', body: '', category: 'all', lat: 34.7393, lng: -83.3935, zoom: 7, isActive: true };
  const spotlightAdminHtml = `
    <form onsubmit="saveSpotlightSettings(event)" style="display:flex;flex-direction:column;gap:10px;background:var(--bg-2);padding:13px;border-radius:12px;border:1px solid rgba(245,158,11,0.42)">
      <div style="font-weight:850;font-size:13.5px;color:#fde68a">🌟 Edit Weekly Regional Spotlight (Live Cloud)</div>
      <div style="font-size:11.5px;color:var(--text-2)">Changes publish immediately to everyone's Home screen without redeploying code.</div>
      <div class="switch-row">
        <div><div style="font-size:12.5px;font-weight:700">Show Spotlight Banner on Home</div><div style="font-size:11px;color:var(--text-2)">Toggle off anytime to hide the weekly prompt</div></div>
        <input type="checkbox" id="spActive" ${sp.isActive ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--gold)" />
      </div>
      <div class="grid-2">
        <div class="field"><label>Eyebrow Tag</label><input class="input" id="spEyebrow" required value="${escapeAttr(sp.eyebrow || '🌟 Weekly Regional Spotlight')}" /></div>
        <div class="field"><label>Focus Category</label><select class="select" id="spCategory"><option value="all" ${sp.category === 'all' ? 'selected' : ''}>🌐 All Categories</option>${CATEGORIES.map(c => `<option value="${c.id}" ${sp.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}<option value="uncatalogued" ${sp.category === 'uncatalogued' ? 'selected' : ''}>? Uncatalogued</option></select></div>
      </div>
      <div class="field"><label>Spotlight Headline</label><input class="input" id="spTitle" required value="${escapeAttr(sp.title || '')}" placeholder="e.g., Great Lakes Dogman Corridor Week" /></div>
      <div class="field"><label>Community Prompt / Description</label><textarea class="textarea" id="spBody" required style="min-height:70px">${escapeHtml(sp.body || '')}</textarea></div>
      <div class="grid-2">
        <div class="field"><label>Center Latitude</label><input class="input" id="spLat" type="number" step="any" value="${sp.lat ?? 34.7393}" required /></div>
        <div class="field"><label>Center Longitude</label><input class="input" id="spLng" type="number" step="any" value="${sp.lng ?? -83.3935}" required /></div>
      </div>
      <div class="field"><label>Map Zoom Level (4–12)</label><input class="input" id="spZoom" type="number" min="4" max="12" value="${sp.zoom || 7}" required /></div>
      <button type="submit" class="btn btn-gold">🚀 Publish Spotlight Live</button>
    </form>
  `;

  const activeContent =
    activeAdminTab === 'flags' ? flagsHtml :
    activeAdminTab === 'spotlight' ? spotlightAdminHtml :
    activeAdminTab === 'bugs' ? bugsHtml :
    activeAdminTab === 'suggestions' ? suggestionsHtml :
    activeAdminTab === 'lore' ? loreQueueHtml :
    activeAdminTab === 'reports' ? allReportsHtml :
    agentsHtml;

  openModal(`
    <div class="modal-head" style="background:rgba(239,68,68,0.14)">
      <div>
        <div style="font-weight:800;font-size:16px">🛡️ Admin Moderation &amp; Evolution Console</div>
        <div style="font-size:12px;color:var(--text-2)">Review pin reports, bugs, suggestions, live lore &amp; accounts</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="tabs wrap-tabs">
        <button class="tab-btn ${activeAdminTab === 'flags' ? 'active' : ''}" onclick="activeAdminTab='flags';openAdminModal()">🚩 Pins (${state.flags.length})</button>
        <button class="tab-btn ${activeAdminTab === 'bugs' ? 'active' : ''}" onclick="activeAdminTab='bugs';openAdminModal()">🐛 Bugs (${openBugs.length})</button>
        <button class="tab-btn ${activeAdminTab === 'suggestions' ? 'active' : ''}" onclick="activeAdminTab='suggestions';openAdminModal()">💡 Ideas (${suggestions.length})</button>
        <button class="tab-btn ${activeAdminTab === 'lore' ? 'active' : ''}" onclick="activeAdminTab='lore';openAdminModal()">📖 Lore (${pendingLore.length})</button>
        <button class="tab-btn ${activeAdminTab === 'reports' ? 'active' : ''}" onclick="activeAdminTab='reports';openAdminModal()">📍 Reports (${state.sightings.length})</button>
        <button class="tab-btn ${activeAdminTab === 'agents' ? 'active' : ''}" onclick="activeAdminTab='agents';openAdminModal()">👤 Users</button>
        <button class="tab-btn ${activeAdminTab === 'spotlight' ? 'active' : ''}" onclick="activeAdminTab='spotlight';openAdminModal()">🌟 Spotlight</button>
      </div>
      ${activeContent}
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
  showToast('Report dismissed.');
}

async function toggleBanAgent(agentId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  const target = getAgent(agentId);
  const nextBan = !target.isBanned;
  let reason = '';
  if (nextBan) {
    reason = prompt(`Enter ban reason for ${target.handle}:`, 'Violation of Terms of Use (doxxing, trespassing, or misuse)') || 'Account suspended by admin';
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
// 11. SEPARATE FIELD JOURNAL (OLD LOGS WITH PHOTOS & CHAT LINKING)
//     AND SEPARATE SIGHTING REPORTS ARCHIVE VIEW
// ============================================================================

function openLogbookModal() {
  openLogsView();
}

function openLogsView() {
  if (!requireSignedInActive()) return;
  switchView('logs');
  const sel = document.getElementById('logsCategoryFilter');
  if (sel && sel.options.length === 0) {
    sel.innerHTML = `<option value="all">All Classes</option>` +
      CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('') +
      `<option value="uncatalogued">Uncatalogued (?)</option>`;
  }
  renderLogsView();
}

function renderLogsView() {
  const statsEl = document.getElementById('logsStatsBar');
  const gridEl = document.getElementById('logsListGrid');
  if (!statsEl || !gridEl) return;

  const totalHours = Math.round(state.logs.reduce((s, l) => s + (Number(l.hours) || 0), 0) * 10) / 10;
  const totalPhotos = state.logs.reduce((s, l) => s + (Array.isArray(l.images) ? l.images.length : 0), 0);

  statsEl.innerHTML = `
    <div class="stat-box"><div class="stat-num">${state.logs.length}</div><div class="stat-lbl">Saved Journal Logs</div></div>
    <div class="stat-box"><div class="stat-num" style="color:var(--gold)">${totalHours}h</div><div class="stat-lbl">Investigation Hours</div></div>
    <div class="stat-box"><div class="stat-num" style="color:#7dd3fc">${totalPhotos}</div><div class="stat-lbl">Attached Photos</div></div>
  `;

  const q = (document.getElementById('logsSearchInput')?.value || '').trim().toLowerCase();
  const catFilter = document.getElementById('logsCategoryFilter')?.value || 'all';

  const filtered = [...state.logs].reverse().filter(l => {
    if (catFilter !== 'all' && l.category !== catFilter) return false;
    if (!q) return true;
    return (l.title + ' ' + l.location + ' ' + l.notes + ' ' + l.date).toLowerCase().includes(q);
  });

  if (!filtered.length) {
    gridEl.innerHTML = `
      <div class="lore-box" style="grid-column:1/-1;text-align:center;padding:28px">
        <div style="font-size:28px;margin-bottom:6px">📓</div>
        <div style="font-weight:800;font-size:15px">No Field Logs Found</div>
        <p style="font-size:12.5px;color:var(--text-2);margin:6px 0 14px">Record your private field notes, attach photos from your outings, and link any log into Hunting Party threads or DMs.</p>
        <button class="btn btn-primary" onclick="openLogEditorModal()">+ Create Your First Field Log</button>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filtered.map(l => {
    const cat = getCategory(l.category);
    const imgs = Array.isArray(l.images) ? l.images : [];
    return `
      <article class="record-card">
        <div class="record-card-head">
          <div style="min-width:0">
            <div style="font-size:10.5px;font-weight:800;color:${cat ? cat.color : '#fbbf24'};text-transform:uppercase">${cat ? escapeHtml(cat.name) : '? Uncatalogued'}</div>
            <div class="record-card-title">${escapeHtml(l.title)}</div>
          </div>
          <span class="badge-pill" style="color:var(--gold)">⏱ ${l.hours}h</span>
        </div>
        <div class="record-card-meta">
          <span>📍 ${escapeHtml(l.location)}</span>
          <span>&bull; 📅 ${escapeHtml(l.date)}</span>
          ${imgs.length ? `<span>&bull; 📷 ${imgs.length} photo${imgs.length > 1 ? 's' : ''}</span>` : ''}
        </div>
        <div class="record-card-notes">${escapeHtml(l.notes)}</div>
        ${imgs.length ? `
          <div class="record-photos-row">
            ${imgs.map(src => `<img class="record-photo-thumb" loading="lazy" decoding="async" src="${escapeAttr(src)}" alt="Journal photo" onclick="openImageLightbox('${escapeAttr(src)}', '${escapeAttr(l.title)}')" />`).join('')}
          </div>
        ` : ''}
        <div class="record-card-actions">
          <button class="btn btn-xs btn-primary" onclick="openShareLogDestinationModal('${escapeAttr(l.id)}')">🔗 Link in Chat</button>
          <button class="btn btn-xs" onclick="openLogEditorModal('${escapeAttr(l.id)}')">✏️ Edit / Photos</button>
          <button class="btn btn-xs btn-danger" onclick="deleteFieldLog('${escapeAttr(l.id)}')">🗑️ Delete</button>
        </div>
      </article>
    `;
  }).join('');
}

async function handleLogPhotoUpload(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  for (const file of files) {
    if (pendingLogImages.length >= 4) {
      showToast('📷 Max 4 photos per journal entry.');
      break;
    }
    try {
      const dataUrl = await uploadCompressedImage(file, 'journal', 860, 0.76);
      pendingLogImages.push(dataUrl);
    } catch (e) {}
  }
  input.value = '';
  renderPendingLogPhotosPreview();
}

function removePendingLogImage(idx) {
  pendingLogImages.splice(idx, 1);
  renderPendingLogPhotosPreview();
}

function renderPendingLogPhotosPreview() {
  const wrap = document.getElementById('logPhotosPreviewWrap');
  if (!wrap) return;
  if (!pendingLogImages.length) {
    wrap.innerHTML = '<div style="font-size:11.5px;color:var(--text-2)">No photos attached yet (up to 4 photos saved to your journal).</div>';
    return;
  }
  wrap.innerHTML = `
    <div class="multi-photo-preview">
      ${pendingLogImages.map((src, i) => `
        <div class="multi-photo-item">
          <img src="${escapeAttr(src)}" alt="Journal photo ${i + 1}" />
          <button type="button" class="multi-photo-remove" onclick="removePendingLogImage(${i})">✕</button>
        </div>
      `).join('')}
    </div>
  `;
}

function openLogEditorModal(logId = null) {
  if (!requireSignedInActive()) return;
  const existing = logId ? state.logs.find(x => x.id === logId) : null;
  editingLogId = existing ? existing.id : null;
  pendingLogImages = existing && Array.isArray(existing.images) ? [...existing.images] : [];

  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:16px">📓 ${existing ? 'Edit Field Journal Entry' : 'New Field Journal Entry'}</div>
        <div style="font-size:12px;color:var(--text-2)">Private field notes &amp; photos — counts toward investigation hours</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitFieldLog(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Log Title</label><input class="input" id="logTitle" required value="${existing ? escapeAttr(existing.title) : ''}" placeholder="e.g., Yonah Mountain Night Sweep" /></div>
        <div class="grid-2">
          <div class="field"><label>Cryptid / Anomaly Class</label><select class="select" id="logCategory">${CATEGORIES.map(c => `<option value="${c.id}" ${existing && existing.category === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}<option value="uncatalogued" ${existing && existing.category === 'uncatalogued' ? 'selected' : ''}>Uncatalogued (?)</option></select></div>
          <div class="field"><label>Hours Spent</label><input class="input" id="logHours" type="number" step="0.5" min="0.5" max="48" value="${existing ? existing.hours : 2.5}" required /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Location</label><input class="input" id="logLocation" required value="${existing ? escapeAttr(existing.location) : ''}" placeholder="e.g., Demorest, GA" /></div>
          <div class="field"><label>Date</label><input class="input" id="logDate" type="date" value="${existing ? escapeAttr(existing.date) : todayIso()}" required /></div>
        </div>
        <div class="field"><label>Field Notes</label><textarea class="textarea" id="logNotes" required placeholder="Audio, thermal readings, tracks, EMF spikes, weather, equipment notes...">${existing ? escapeHtml(existing.notes) : ''}</textarea></div>
        <div class="field">
          <label>Attach Photos to Journal (Optional, up to 4)</label>
          <input class="input" type="file" accept="image/*" multiple onchange="handleLogPhotoUpload(this)" style="padding:7px" />
          <div id="logPhotosPreviewWrap" style="margin-top:6px"></div>
        </div>
        <button type="submit" class="btn btn-primary">${existing ? 'Save Journal Changes' : 'Save Investigation Log'}</button>
      </form>
    </div>
  `);
  renderPendingLogPhotosPreview();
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
    notes: document.getElementById('logNotes').value.trim(),
    images: [...pendingLogImages]
  };

  if (IS_LIVE) {
    const dbRow = {
      agent_id: state.currentUserId,
      title: entry.title,
      category: entry.category,
      hours: entry.hours,
      location: entry.location,
      log_date: entry.date,
      notes: entry.notes,
      images: entry.images,
      image_url: entry.images[0] || null
    };
    let res;
    if (editingLogId) {
      res = await sb.from('field_logs').update(dbRow).eq('id', editingLogId);
    } else {
      res = await sb.from('field_logs').insert(dbRow);
    }
    if (res.error) {
      // Fallback if v6 images column not yet migrated
      delete dbRow.images; delete dbRow.image_url;
      const retry = editingLogId
        ? await sb.from('field_logs').update(dbRow).eq('id', editingLogId)
        : await sb.from('field_logs').insert(dbRow);
      if (retry.error) { showToast('❌ ' + retry.error.message); return; }
      if (entry.images.length) showToast('⚠️ Log saved! Run v6 supabase-schema.sql to save journal photos to cloud.');
    }
    await refreshFromSupabase();
  } else {
    if (editingLogId) {
      const idx = state.logs.findIndex(x => x.id === editingLogId);
      if (idx >= 0) state.logs[idx] = { id: editingLogId, ...entry };
    } else {
      state.logs.push({ id: 'l_' + Date.now(), ...entry });
    }
    saveDemoState();
  }
  editingLogId = null;
  pendingLogImages = [];
  closeModal();
  showToast('📓 Field journal entry saved!', true);
  checkProgressionUnlocks();
  renderAllUI();
}

async function deleteFieldLog(logId) {
  if (!requireSignedInActive()) return;
  if (!confirm('Delete this Field Journal entry permanently?')) return;
  if (IS_LIVE) {
    const { error } = await sb.from('field_logs').delete().eq('id', logId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.logs = state.logs.filter(l => l.id !== logId);
    saveDemoState();
    renderAllUI();
  }
  showToast('🗑️ Journal entry deleted.');
}

function openShareLogDestinationModal(logId) {
  if (!requireSignedInActive()) return;
  const l = state.logs.find(x => x.id === logId);
  if (!l) return;
  const myId = state.currentUserId;
  const myParties = state.parties.filter(p => p.members.includes(myId) || p.leaderId === myId);
  const dmAgents = state.agents.filter(a => a.id !== myId && a.id !== 'cc_archives');

  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:15px">🔗 Link Field Log in Chat</div>
        <div style="font-size:12px;color:var(--text-2)">${escapeHtml(l.title)}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:7px">Your Hunting Party Threads (${myParties.length})</div>
        <div style="display:flex;flex-direction:column;gap:7px">
          ${myParties.length ? myParties.map(p => `
            <button class="party-card" style="cursor:pointer;text-align:left;color:var(--text-0)" onclick="attachLogToComposer('party','${escapeAttr(p.id)}','${escapeAttr(l.id)}')">
              <strong style="font-size:13px">🧭 ${escapeHtml(p.name)}</strong>
              <span style="font-size:11px;color:var(--text-2)">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents</span>
            </button>
          `).join('') : '<div style="font-size:12px;color:var(--text-2)">Join or form a Hunting Party to share logs in party chat.</div>'}
        </div>
      </div>
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:7px">Direct Message an Agent</div>
        <div style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto">
          ${dmAgents.length ? dmAgents.map(a => `
            <button class="party-card" style="cursor:pointer;flex-direction:row;align-items:center;gap:10px;text-align:left;color:var(--text-0)" onclick="attachLogToComposer('dm','${escapeAttr(a.id)}','${escapeAttr(l.id)}')">
              ${renderAvatarHtml(a, 30)}
              <div>
                <div style="font-weight:800;font-size:12.5px">${escapeHtml(a.handle)}</div>
                <div style="font-size:11px;color:var(--text-2)">${escapeHtml(a.name)}</div>
              </div>
            </button>
          `).join('') : '<div style="font-size:12px;color:var(--text-2)">No other agents available to DM yet.</div>'}
        </div>
      </div>
    </div>
  `);
}

// SEPARATE SIGHTING REPORTS ARCHIVE VIEW
function openReportsView(tab = 'mine') {
  reportsArchiveTab = tab || 'mine';
  switchView('reports');
  const sel = document.getElementById('reportsCategoryFilter');
  if (sel && sel.options.length === 0) {
    sel.innerHTML = `<option value="all">All Classes</option>` +
      CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('') +
      `<option value="uncatalogued">Uncatalogued (?)</option>`;
  }
  renderReportsView();
}

function renderReportsView() {
  const tabsEl = document.getElementById('reportsArchiveTabs');
  const gridEl = document.getElementById('reportsListGrid');
  if (!tabsEl || !gridEl) return;

  const me = getMe();
  const myReports = me ? state.sightings.filter(s => s.agentId === me.id) : [];
  const liveReports = state.sightings;
  const archivalReports = ARCHIVAL_SIGHTINGS;

  tabsEl.innerHTML = `
    <button class="tab-btn ${reportsArchiveTab === 'mine' ? 'active' : ''}" onclick="reportsArchiveTab='mine';renderReportsView()">My Reports (${myReports.length})</button>
    <button class="tab-btn ${reportsArchiveTab === 'community' ? 'active' : ''}" onclick="reportsArchiveTab='community';renderReportsView()">Live Community (${liveReports.length})</button>
    <button class="tab-btn ${reportsArchiveTab === 'archival' ? 'active' : ''}" onclick="reportsArchiveTab='archival';renderReportsView()">Archival (${archivalReports.length})</button>
  `;

  const q = (document.getElementById('reportsSearchInput')?.value || '').trim().toLowerCase();
  const catFilter = document.getElementById('reportsCategoryFilter')?.value || 'all';

  let sourceList = reportsArchiveTab === 'mine' ? myReports : reportsArchiveTab === 'community' ? liveReports : getAllSightings(true).filter(s => s.isArchival);
  const filtered = [...sourceList].reverse().filter(s => {
    if (catFilter !== 'all' && s.category !== catFilter) return false;
    if (!q) return true;
    const a = getAgent(s.agentId);
    return (s.title + ' ' + s.location + ' ' + s.desc + ' ' + (s.uncatName || '') + ' ' + a.handle).toLowerCase().includes(q);
  });

  if (!filtered.length) {
    gridEl.innerHTML = `
      <div class="lore-box" style="grid-column:1/-1;text-align:center;padding:28px">
        <div style="font-size:28px;margin-bottom:6px">📍</div>
        <div style="font-weight:800;font-size:15px">${reportsArchiveTab === 'mine' ? 'You Have No Public Sighting Reports Yet' : 'No Matching Reports'}</div>
        <p style="font-size:12.5px;color:var(--text-2);margin:6px 0 14px">Public Sighting Reports appear on the global map and stay completely separate from your private Field Journal logs.</p>
        <button class="btn btn-primary" onclick="openReportModal()">+ Submit Sighting Report</button>
      </div>
    `;
    return;
  }

  gridEl.innerHTML = filtered.map(s => {
    const agent = getAgent(s.agentId);
    const color = getSightingColor(s);
    const label = getSightingCategoryLabel(s);
    const upvoted = isSightingUpvoted(s);
    const canDelete = !s.isArchival && me && (me.isAdmin || me.id === s.agentId);
    const thumb = getSightingVisualSrc(s);
    const fallback = getFallbackPlateUri(s);

    return `
      <article class="record-card">
        <div style="display:flex;gap:11px;align-items:flex-start">
          <img class="sighting-thumb" loading="lazy" decoding="async" style="width:78px;height:78px" src="${escapeAttr(thumb)}" alt="" onerror="this.onerror=null;this.src='${escapeAttr(fallback)}'" />
          <div style="flex:1;min-width:0">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px">
              <span style="font-size:10.5px;font-weight:800;color:${color};text-transform:uppercase">${escapeHtml(label)}</span>
              <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}', event)">▲ ${s.upvotes}</button>
            </div>
            <div class="record-card-title" style="margin-top:2px">${escapeHtml(s.title)}</div>
            <div class="record-card-meta" style="margin-top:3px">
              <span>📍 ${escapeHtml(s.location)}</span>
              <span>&bull; ${escapeHtml(s.date)}</span>
              ${!s.isArchival ? `<span>&bull; <span class="agent-link" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span></span>` : ''}
            </div>
          </div>
        </div>
        <div class="record-card-notes" style="font-size:12.5px;color:var(--text-2)">${escapeHtml(s.desc)}</div>
        <div class="record-card-actions">
          <button class="btn btn-xs btn-primary" onclick="flyToSighting('${s.id}')">🗺️ Pin on Map</button>
          <button class="btn btn-xs" onclick="openSightingCaseModal('${s.id}')">📖 Full Case</button>
          <button class="btn btn-xs btn-danger" onclick="openPinReportModal('${s.id}')">🚩 Report Pin</button>
          ${canDelete ? `<button class="btn btn-xs btn-danger" onclick="deleteSighting('${s.id}')">🗑️ Delete</button>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

// ============================================================================
// REPORT SIGHTING & CREATE PARTY MODALS
// ============================================================================

function handleReportCategoryChange(val) {
  const uncatWrap = document.getElementById('uncatNameWrap');
  const subWrap = document.getElementById('subTypeWrap');
  if (uncatWrap) uncatWrap.style.display = val === 'uncatalogued' ? 'flex' : 'none';
  if (subWrap) subWrap.style.display = val === 'spirits' ? 'flex' : 'none';
}

async function handleReportImageFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    pendingReportImageDataUrl = await uploadCompressedImage(file, 'sightings', 920, 0.78);
    const preview = document.getElementById('repImgPreview');
    const box = document.getElementById('repImgPreviewBox');
    if (preview && box) { preview.src = pendingReportImageDataUrl; box.classList.add('show'); }
  } catch (e) {
    showToast('❌ Could not load image.');
  }
}

function clearPendingReportImage() {
  pendingReportImageDataUrl = '';
  const box = document.getElementById('repImgPreviewBox');
  const fileInp = document.getElementById('repImgFile');
  if (box) box.classList.remove('show');
  if (fileInp) fileInp.value = '';
}

function openReportModal(prefillLat = 34.565, prefillLng = -83.545) {
  if (!requireSignedInActive()) return;
  pendingReportImageDataUrl = '';
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">📍 Report New Sighting</div><div style="font-size:12px;color:var(--text-2)">Publishes a public pin on the atlas (never pin private homes or trespass)</div></div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitSighting(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Title</label><input class="input" id="repTitle" required placeholder="e.g., Red-Eyed Silhouette Over Bridge" /></div>
        <div class="grid-2">
          <div class="field"><label>Category</label><select class="select" id="repCategory" onchange="handleReportCategoryChange(this.value)">${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}<option value="uncatalogued">? Uncatalogued Cryptid</option></select></div>
          <div class="field"><label>Date</label><input class="input" id="repDate" type="date" value="${todayIso()}" required /></div>
        </div>
        <div class="field" id="subTypeWrap" style="display:none">
          <label>Metaphysical Sub-Card</label>
          <select class="select" id="repSubType">
            <option value="ghosts">Ghosts &amp; Apparitions</option>
            <option value="demons">Demons &amp; Malevolent Entities</option>
            <option value="angels">Angels &amp; Radiant Entities</option>
          </select>
        </div>
        <div class="field" id="uncatNameWrap" style="display:none"><label>Uncatalogued Cryptid Name</label><input class="input" id="repUncatName" placeholder="e.g., Wampus Cat, Skinwalker" /></div>
        <div class="field"><label>General Public Location Name (No Street Addresses)</label><input class="input" id="repLocation" required placeholder="e.g., Tallulah Gorge Rim, GA" /></div>
        <div class="grid-2">
          <div class="field"><label>Latitude</label><input class="input" id="repLat" type="number" step="0.0001" value="${prefillLat}" required /></div>
          <div class="field"><label>Longitude</label><input class="input" id="repLng" type="number" step="0.0001" value="${prefillLng}" required /></div>
        </div>
        <button type="button" class="btn" onclick="pickCoordsForReport()">🗺️ Pick Coordinates on Map</button>
        <div class="grid-2">
          <div class="field"><label>Upload Photo (Optional)</label><input class="input" id="repImgFile" type="file" accept="image/*" onchange="handleReportImageFile(this)" style="padding:7px" /></div>
          <div class="field"><label>Or Paste Image URL</label><input class="input" id="repImgUrl" type="url" placeholder="https://..." /></div>
        </div>
        <div class="img-preview-box" id="repImgPreviewBox">
          <img id="repImgPreview" alt="Evidence preview" />
          <button type="button" class="btn btn-xs btn-danger" style="align-self:flex-end" onclick="clearPendingReportImage()">Remove Photo</button>
        </div>
        <div class="field"><label>Details &amp; Evidence</label><textarea class="textarea" id="repDesc" required placeholder="Describe what you witnessed, duration, lighting, audio, or readings..."></textarea></div>
        <div style="font-size:11px;color:var(--text-2);line-height:1.4">By submitting, you confirm this pin obeys our <button type="button" class="link-btn" onclick="openTermsModal()">Terms of Use</button> (no doxxing, private homes, trespassing, or stolen copyrighted images).</div>
        <button type="submit" class="btn btn-primary">Publish Sighting to Live Map</button>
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
  const subType = cat === 'spirits' ? document.getElementById('repSubType').value : null;
  const lat = parseFloat(document.getElementById('repLat').value);
  const lng = parseFloat(document.getElementById('repLng').value);
  const title = document.getElementById('repTitle').value.trim();
  const location = document.getElementById('repLocation').value.trim();
  const date = document.getElementById('repDate').value;
  const desc = document.getElementById('repDesc').value.trim();
  const uncatName = cat === 'uncatalogued' ? (document.getElementById('repUncatName').value.trim() || 'Unknown Anomaly') : null;
  const imageUrl = pendingReportImageDataUrl || (document.getElementById('repImgUrl').value.trim() || null);

  if (IS_LIVE) {
    const payload = {
      agent_id: state.currentUserId, category: cat, uncat_name: uncatName,
      title, location, lat, lng, sighting_date: date, description: desc
    };
    if (subType) payload.sub_type = subType;
    if (imageUrl) payload.image_url = imageUrl;

    const { error } = await sb.from('sightings').insert(payload);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.sightings.push({
      id: 's_' + Date.now(), isArchival: false, era: 'Live',
      category: cat, subType, uncatName, title, location, lat, lng,
      date, agentId: state.currentUserId, upvotes: 1, desc, imageUrl: imageUrl || ''
    });
    saveDemoState();
  }
  pendingReportImageDataUrl = '';
  closeModal();
  showToast(`📍 Published "${title}" to the live map!`);
  checkProgressionUnlocks();
  renderHome();
  openMapView(cat, { lat, lng, zoom: 9 }, subType);
}

function openCreatePartyModal() {
  if (!requireSignedInActive()) return;
  const code = generateInviteCode();
  openModal(`
    <div class="modal-head">
      <div><div style="font-weight:800;font-size:16px">🧭 Form Hunting Party</div><div style="font-size:12px;color:var(--text-2)">Thread name must be unique across Creature Cartography</div></div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitNewParty(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Unique Party / Thread Name</label><input class="input" id="partyName" required placeholder="e.g., North Georgia Trackers" /></div>
        <div class="grid-2">
          <div class="field"><label>Target</label><select class="select" id="partyCat">${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}<option value="uncatalogued">Uncatalogued (?)</option></select></div>
          <div class="field"><label>Region</label><input class="input" id="partyRegion" required placeholder="e.g., Habersham County, GA" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Latitude</label><input class="input" id="partyLat" type="number" step="0.0001" value="34.5653" required /></div>
          <div class="field"><label>Longitude</label><input class="input" id="partyLng" type="number" step="0.0001" value="-83.5450" required /></div>
        </div>
        <div class="field"><label>Pinned Thread Briefing (Optional)</label><input class="input" id="partyPin" placeholder="e.g., Meet at overlook 10 PM, bring thermal & radios" /></div>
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
  const partyName = document.getElementById('partyName').value.trim();
  if (isPartyNameTaken(partyName)) {
    showToast(`❌ A hunting party named "${partyName}" already exists. Please choose a unique thread name.`);
    return;
  }
  const inviteOnly = document.getElementById('partyInviteOnly').checked;
  const inviteCode = inviteOnly ? document.getElementById('partyCodeDisplay').textContent.trim() : '';
  const payload = {
    name: partyName,
    category: document.getElementById('partyCat').value,
    region: document.getElementById('partyRegion').value.trim(),
    lat: parseFloat(document.getElementById('partyLat').value),
    lng: parseFloat(document.getElementById('partyLng').value),
    pinnedTopic: document.getElementById('partyPin').value.trim(),
    desc: document.getElementById('partyDesc').value.trim()
  };

  let createdId = null;
  if (IS_LIVE) {
    const insertRow = {
      name: payload.name, category: payload.category, region: payload.region,
      lat: payload.lat, lng: payload.lng, leader_id: state.currentUserId,
      invite_only: inviteOnly, invite_code: '', description: payload.desc
    };
    if (payload.pinnedTopic) insertRow.pinned_topic = payload.pinnedTopic;

    const { data, error } = await sb.from('hunting_parties').insert(insertRow).select().single();
    if (error) {
      if (error.code === '23505') showToast('❌ That hunting party name is already taken. Choose a unique name.');
      else showToast('❌ ' + error.message);
      return;
    }
    createdId = data.id;
    if (inviteOnly && inviteCode) {
      const { error: secErr } = await sb.from('party_secrets').upsert({ party_id: createdId, invite_code: inviteCode }, { onConflict: 'party_id' });
      if (secErr) {
        // Fallback for pre-v6.7 schema
        await sb.from('hunting_parties').update({ invite_code: inviteCode }).eq('id', createdId);
      }
    }
    await sb.from('party_members').insert({ party_id: createdId, agent_id: state.currentUserId, status: 'member', role: 'Leader' });
    await refreshFromSupabase();
  } else {
    createdId = 'p_' + Date.now();
    state.parties.unshift({
      id: createdId, ...payload, leaderId: state.currentUserId, inviteOnly, inviteCode,
      members: [state.currentUserId],
      memberRoles: { [state.currentUserId]: 'Leader' },
      pendingRequests: [],
      bannedMembers: [],
      banReasons: {},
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
// 12. UTILITIES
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

// ============================================================================
// 13. CREATURE TRIANGULATION ENGINE
// ============================================================================

function haversineMiles(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getTriangulationTargetOptions() {
  const opts = [];
  CATEGORIES.forEach(c => {
    opts.push({ key: c.id, label: `● ${c.name}` });
    if (c.subCards && c.subCards.length) {
      c.subCards.forEach(sc => opts.push({ key: `${c.id}:${sc.id}`, label: `  ↳ ${sc.name}` }));
    }
  });
  const uncatNames = Array.from(new Set(
    getAllSightings(true).filter(s => s.category === 'uncatalogued' && s.uncatName).map(s => s.uncatName.trim())
  )).sort();
  opts.push({ key: 'uncatalogued', label: '? All Uncatalogued Cryptids' });
  uncatNames.forEach(name => opts.push({ key: `uncat:${name}`, label: `  ? ${name}` }));
  return opts;
}

function getSightingsMatchingTarget(targetKey, includeArchival = true) {
  const all = getAllSightings(includeArchival);
  if (!targetKey || targetKey === 'all') return all;
  if (targetKey.startsWith('uncat:')) {
    const q = targetKey.slice(6).toLowerCase();
    return all.filter(s => (s.uncatName || '').toLowerCase() === q || (s.title || '').toLowerCase().includes(q));
  }
  if (targetKey.startsWith('text:')) {
    const q = targetKey.slice(5).toLowerCase();
    return all.filter(s => (s.title + ' ' + (s.uncatName || '') + ' ' + s.desc).toLowerCase().includes(q));
  }
  if (targetKey.includes(':')) {
    const [catId, subId] = targetKey.split(':');
    return all.filter(s => s.category === catId && s.subType === subId);
  }
  return all.filter(s => s.category === targetKey);
}

function getTriangulationTargetLabel(targetKey) {
  if (!targetKey || targetKey === 'all') return 'All Anomalies';
  if (targetKey.startsWith('uncat:')) return targetKey.slice(6);
  if (targetKey.startsWith('text:')) return targetKey.slice(5);
  if (targetKey.includes(':')) {
    const [catId, subId] = targetKey.split(':');
    const cat = getCategory(catId);
    const sub = getSubCard(cat, subId);
    return sub ? sub.name : targetKey;
  }
  if (targetKey === 'uncatalogued') return 'Uncatalogued Cryptids';
  const cat = getCategory(targetKey);
  return cat ? cat.name : targetKey;
}

function computeTriangulation(targetKey, anchorLat, anchorLng, scopeMiles, includeArchival = true) {
  const matching = getSightingsMatchingTarget(targetKey, includeArchival);
  if (!matching.length) return null;

  let working = matching;
  let expandedNotice = '';

  if (scopeMiles > 0 && anchorLat != null && anchorLng != null) {
    const local = matching.filter(s => haversineMiles(anchorLat, anchorLng, s.lat, s.lng) <= scopeMiles);
    if (local.length >= 2) {
      working = local;
    } else if (local.length === 1) {
      const sorted = [...matching].sort((a, b) => haversineMiles(anchorLat, anchorLng, a.lat, a.lng) - haversineMiles(anchorLat, anchorLng, b.lat, b.lng));
      working = sorted.slice(0, Math.min(4, sorted.length));
      expandedNotice = `Only 1 report within ${scopeMiles} mi — auto-expanded to ${working.length} nearest sightings.`;
    } else {
      const sorted = [...matching].sort((a, b) => haversineMiles(anchorLat, anchorLng, a.lat, a.lng) - haversineMiles(anchorLat, anchorLng, b.lat, b.lng));
      working = sorted.slice(0, Math.min(5, sorted.length));
      expandedNotice = `No reports within ${scopeMiles} mi — triangulating ${working.length} closest sightings.`;
    }
  }

  const nowYear = new Date().getFullYear();
  let sumX = 0, sumY = 0, sumZ = 0, totalW = 0;

  const weightedPoints = working.map(s => {
    const yr = parseInt(String(s.date || '2000').slice(0, 4), 10) || 2000;
    const age = Math.max(0, nowYear - yr);
    const recencyWeight = s.isArchival ? Math.max(0.45, 1.35 - age * 0.008) : 2.2;
    const upvoteWeight = 1 + Math.log2(1 + Math.max(0, s.upvotes || 0)) * 0.35;
    const weight = recencyWeight * upvoteWeight;

    const latR = (s.lat * Math.PI) / 180;
    const lngR = (s.lng * Math.PI) / 180;
    sumX += Math.cos(latR) * Math.cos(lngR) * weight;
    sumY += Math.cos(latR) * Math.sin(lngR) * weight;
    sumZ += Math.sin(latR) * weight;
    totalW += weight;
    return { ...s, weight };
  });

  const avgX = sumX / totalW, avgY = sumY / totalW, avgZ = sumZ / totalW;
  const hyp = Math.sqrt(avgX * avgX + avgY * avgY);
  const estLat = Number(((Math.atan2(avgZ, hyp) * 180) / Math.PI).toFixed(4));
  const estLng = Number(((Math.atan2(avgY, avgX) * 180) / Math.PI).toFixed(4));

  let weightedSqDist = 0;
  weightedPoints.forEach(p => {
    const d = haversineMiles(estLat, estLng, p.lat, p.lng);
    p.distFromCenter = Math.round(d * 10) / 10;
    weightedSqDist += p.weight * d * d;
  });

  const rmsMiles = weightedPoints.length > 1 ? Math.sqrt(weightedSqDist / totalW) : 12;
  const outerRadiusMiles = Math.max(8, Math.min(450, Math.round(rmsMiles * 1.15 * 10) / 10));
  const coreRadiusMiles = Math.max(3.5, Math.round(outerRadiusMiles * 0.42 * 10) / 10);

  let confidence = 'Low (Single Sighting)';
  if (weightedPoints.length >= 4 && outerRadiusMiles <= 120) confidence = 'High (Tight Cluster)';
  else if (weightedPoints.length >= 3 && outerRadiusMiles <= 250) confidence = 'Moderate–High';
  else if (weightedPoints.length >= 2) confidence = 'Moderate (Wide Corridor)';

  weightedPoints.sort((a, b) => a.distFromCenter - b.distFromCenter);

  return {
    targetKey, targetLabel: getTriangulationTargetLabel(targetKey),
    lat: estLat, lng: estLng, outerRadiusMiles, coreRadiusMiles,
    outerRadiusKm: Math.round(outerRadiusMiles * 1.60934 * 10) / 10,
    confidence, usedScope: scopeMiles, expandedNotice, points: weightedPoints
  };
}

function openTriangulateModal(partyId = null, prefillTarget = null) {
  const party = partyId ? state.parties.find(p => p.id === partyId) : null;
  const defaultTarget = prefillTarget || (party ? party.category : (currentCategory !== 'all' ? currentCategory : 'dogman'));
  const anchorLat = party ? party.lat : 34.5653;
  const anchorLng = party ? party.lng : -83.5450;
  const options = getTriangulationTargetOptions();

  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(217,119,6,0.22), rgba(19,28,40,0.95))">
      <div>
        <div style="font-weight:850;font-size:16px">🎯 Triangulate Approximate Creature Location</div>
        <div style="font-size:12px;color:var(--text-2)">${party ? `Hunting Party: ${escapeHtml(party.name)} (${escapeHtml(party.region)})` : 'Weighted spherical centroid from corroborated sightings'}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="grid-2">
        <div class="field">
          <label>Target Entity / Class</label>
          <select class="select" id="triTargetSelect" onchange="recalculateTriangulateModal('${partyId || ''}', ${anchorLat}, ${anchorLng})">
            ${options.map(o => `<option value="${escapeAttr(o.key)}" ${o.key === defaultTarget ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Search Radius</label>
          <select class="select" id="triScopeSelect" onchange="recalculateTriangulateModal('${partyId || ''}', ${anchorLat}, ${anchorLng})">
            <option value="200">Local Sector (200 mi)</option>
            <option value="500" selected>Regional Corridor (500 mi)</option>
            <option value="1200">Continental (1,200 mi)</option>
            <option value="0">All Global Sightings</option>
          </select>
        </div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-1);cursor:pointer">
        <input type="checkbox" id="triIncludeArchival" checked onchange="recalculateTriangulateModal('${partyId || ''}', ${anchorLat}, ${anchorLng})" style="accent-color:var(--gold)" />
        Include Preloaded Historical &amp; Modern Archival Sightings
      </label>
      <div id="triResultsArea"></div>
    </div>
  `);
  recalculateTriangulateModal(partyId || '', anchorLat, anchorLng);
}

function recalculateTriangulateModal(partyId, anchorLat, anchorLng) {
  const targetKey = document.getElementById('triTargetSelect').value;
  const scopeMiles = parseInt(document.getElementById('triScopeSelect').value, 10) || 0;
  const includeArchival = document.getElementById('triIncludeArchival').checked;
  const res = computeTriangulation(targetKey, anchorLat, anchorLng, scopeMiles, includeArchival);
  lastComputedTriangulation = res;

  const area = document.getElementById('triResultsArea');
  if (!res) {
    area.innerHTML = `<div class="lore-box" style="text-align:center;color:#fca5a5">No sightings found for this target yet.</div>`;
    return;
  }

  area.innerHTML = `
    <div class="tri-summary-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div style="font-weight:850;font-size:14px;color:#fde68a">🎯 Estimated Zone: ${escapeHtml(res.targetLabel)}</div>
        <span class="badge-pill" style="color:#86efac;border-color:rgba(34,197,94,0.45)">${escapeHtml(res.confidence)}</span>
      </div>
      ${res.expandedNotice ? `<div style="font-size:11.5px;color:#fcd34d">ℹ️ ${escapeHtml(res.expandedNotice)}</div>` : ''}
      <div class="tri-metrics-grid">
        <div class="tri-metric"><div class="tri-metric-val">${res.lat}, ${res.lng}</div><div class="tri-metric-lbl">Est. Centroid</div></div>
        <div class="tri-metric"><div class="tri-metric-val">±${res.outerRadiusMiles} mi</div><div class="tri-metric-lbl">Probable Range</div></div>
        <div class="tri-metric"><div class="tri-metric-val">${res.points.length} Reports</div><div class="tri-metric-lbl">Core: ${res.coreRadiusMiles} mi</div></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn btn-primary" style="flex:1" onclick="applyTriangulationToMap()">🗺️ Plot Zone on Live Map</button>
        ${partyId ? `<button class="btn btn-gold" style="flex:1" onclick="broadcastTriangulationToParty('${partyId}')">📡 Post to Party Thread</button>` : ''}
      </div>
    </div>
    <div style="margin-top:12px">
      <div class="mini-stat-lbl" style="margin-bottom:6px">Contributing Sightings (${res.points.length})</div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto">
        ${res.points.map(p => `
          <div class="party-card" style="padding:8px 10px;gap:3px;cursor:pointer" onclick="closeModal();flyToSighting('${p.id}')">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700">
              <span>${escapeHtml(p.title)}</span>
              <span style="color:#fde68a">${p.distFromCenter} mi</span>
            </div>
            <div style="font-size:11px;color:var(--text-2)">📍 ${escapeHtml(p.location)} &bull; ${p.date} &bull; ▲ ${p.upvotes}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function applyTriangulationToMap() {
  if (!lastComputedTriangulation) return;
  closeModal();
  openMapView('all');
  setTimeout(() => plotTriangulationOnMap(lastComputedTriangulation), 180);
}

function plotTriangulationOnMap(tri) {
  if (!map || !triangulationLayer) return;
  triangulationLayer.clearLayers();
  activeTriangulation = tri;

  const outerMeters = (tri.outerRadiusMiles || 20) * 1609.34;
  const coreMeters = (tri.coreRadiusMiles || 8) * 1609.34;

  const outerCircle = L.circle([tri.lat, tri.lng], {
    radius: outerMeters, color: '#f59e0b', weight: 2, dashArray: '8 6', fillColor: '#f59e0b', fillOpacity: 0.11
  }).addTo(triangulationLayer);

  L.circle([tri.lat, tri.lng], {
    radius: coreMeters, color: '#ef4444', weight: 2, fillColor: '#ef4444', fillOpacity: 0.22
  }).addTo(triangulationLayer);

  (tri.points || []).forEach(p => {
    L.polyline([[p.lat, p.lng], [tri.lat, tri.lng]], {
      color: '#38bdf8', weight: 1.8, opacity: 0.72, dashArray: '5 6'
    }).addTo(triangulationLayer);
  });

  const icon = L.divIcon({ className: '', html: `<div class="cc-pin-triangulate">🎯</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
  const targetMarker = L.marker([tri.lat, tri.lng], { icon, zIndexOffset: 900 }).addTo(triangulationLayer);
  targetMarker.bindPopup(`
    <div class="cc-popup-card">
      <div class="cc-popup-body">
        <div style="font-size:10px;font-weight:800;color:#fcd34d;text-transform:uppercase">🎯 Triangulated Zone</div>
        <div class="cc-popup-title">${escapeHtml(tri.targetLabel)}</div>
        <div class="cc-popup-meta">📍 ${tri.lat}, ${tri.lng} &bull; ±${tri.outerRadiusMiles} mi</div>
        <p class="cc-popup-desc">Core: <strong>${tri.coreRadiusMiles} mi</strong> &bull; ${escapeHtml(tri.confidence)}</p>
        <div class="popup-actions"><button class="btn btn-xs btn-danger" onclick="clearTriangulationOverlay()">✕ Clear Zone</button></div>
      </div>
    </div>
  `, { maxWidth: 300 }).openPopup();

  const clearBtn = document.getElementById('clearTriBtn');
  if (clearBtn) clearBtn.style.display = 'inline-flex';
  map.fitBounds(outerCircle.getBounds(), { padding: [50, 50], maxZoom: 9 });
  showToast(`🎯 Triangulated ${tri.targetLabel} zone (±${tri.outerRadiusMiles} mi)`, true);
}

function clearTriangulationOverlay() {
  if (triangulationLayer) triangulationLayer.clearLayers();
  activeTriangulation = null;
  const clearBtn = document.getElementById('clearTriBtn');
  if (clearBtn) clearBtn.style.display = 'none';
  showToast('Cleared triangulation overlay.');
}

async function broadcastTriangulationToParty(partyId) {
  if (!requireSignedInActive() || !lastComputedTriangulation) return;
  const tri = lastComputedTriangulation;
  const label = `TRIANGULATED: ${tri.targetLabel} (~${tri.outerRadiusMiles} mi zone | ${tri.points.length} reports)`;
  const text = `🎯 Triangulated approximate location for ${tri.targetLabel}: center ${tri.lat}, ${tri.lng} (±${tri.outerRadiusMiles} mi probable range, ${tri.coreRadiusMiles} mi hot-zone). Tap the zone pill below to plot it on your map.`;

  if (IS_LIVE) {
    const { error } = await sb.from('party_messages').insert({
      party_id: partyId, agent_id: state.currentUserId, body: text,
      coord_lat: tri.lat, coord_lng: tri.lng, coord_label: label
    });
    if (error) { showToast('❌ ' + error.message); return; }
    await loadPartyMessagesLive(partyId);
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.messages.push({ id: 'pm_' + Date.now(), agentId: state.currentUserId, time: nowTime(), text, coords: { lat: tri.lat, lng: tri.lng, label } });
      saveDemoState();
    }
  }
  closeModal();
  renderPartiesDrawer();
  showToast('📡 Triangulated search zone posted to party thread!', true);
}

// ============================================================================
// 14. FULL CASE MODAL & LEXICON / BESTIARY ENGINE
// ============================================================================

function openSightingCaseModal(sightingId) {
  const s = getSightingById(sightingId);
  if (!s) return;
  const agent = getAgent(s.agentId);
  const upvoted = isSightingUpvoted(s);
  const color = getSightingColor(s);
  const label = getSightingCategoryLabel(s);
  const visualSrc = getSightingVisualSrc(s);
  const fallbackSrc = getFallbackPlateUri(s);
  const triTarget = s.category === 'uncatalogued' && s.uncatName
    ? `uncat:${s.uncatName}`
    : (s.subType ? `${s.category}:${s.subType}` : s.category);

  openModal(`
    <div class="modal-head" style="border-top:3px solid ${color}">
      <div style="min-width:0">
        <div style="font-size:11px;font-weight:800;color:${color};text-transform:uppercase">${escapeHtml(label)} &bull; ${escapeHtml(s.caseCode || (s.isArchival ? 'ARCHIVAL RECORD' : 'LIVE REPORT'))}</div>
        <div style="font-weight:850;font-size:16px">${escapeHtml(s.title)}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="case-hero">
        <img src="${escapeAttr(visualSrc)}" alt="${escapeAttr(s.title)}" onerror="this.onerror=null;this.src='${escapeAttr(fallbackSrc)}'" />
      </div>
      ${s.imageCaption ? `<div class="case-caption">📷 ${escapeHtml(s.imageCaption)}</div>` : ''}
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Location &amp; Coordinates</div><div class="mini-stat-val" style="font-size:12.5px">📍 ${escapeHtml(s.location)}<br><span style="color:var(--text-2);font-weight:600">${Number(s.lat).toFixed(4)}, ${Number(s.lng).toFixed(4)}</span></div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Date &amp; Evidence Type</div><div class="mini-stat-val" style="font-size:12.5px">${escapeHtml(s.date)}<br><span style="color:var(--text-2);font-weight:600">${escapeHtml(s.evidenceType || 'Field Observation')}</span></div></div>
      </div>
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">Full Case Description &amp; Historical Account</div>
        <div class="lore-box">${escapeHtml(s.desc)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}');openSightingCaseModal('${s.id}')">▲ Corroborate (${s.upvotes})</button>
        <button class="btn btn-sm btn-primary" onclick="closeModal();flyToSighting('${s.id}')">🗺️ Pin on Map</button>
        <button class="btn btn-sm btn-gold" onclick="openTriangulateModal(null, '${escapeAttr(triTarget)}')">🎯 Triangulate</button>
        <button class="btn btn-sm btn-danger" onclick="openPinReportModal('${s.id}')">🚩 Report Pin</button>
        ${!s.isArchival ? `<button class="btn btn-sm" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</button>` : ''}
      </div>
    </div>
  `);
}

function getAllLexiconItems() {
  const items = [];
  CATEGORIES.forEach(c => {
    items.push({
      id: `cat_${c.id}`, name: c.name, subtitle: c.classification,
      group: c.id === 'haunted' ? 'Haunted Locations' : 'Core Dossiers',
      category: c.id, triKey: c.id, color: c.color, threat: c.threat,
      region: c.habitat, era: c.origin || c.activity,
      imageUrl: c.imageUrl || '', imageCaption: c.imageCaption || '',
      etymology: c.origin || '', summary: c.teaser, lore: c.lore,
      morphology: (c.traits || []).join(' • '),
      strengths: c.strengths || [], warnings: c.warnings || [], weaknesses: c.weaknesses || []
    });
    if (c.subCards && c.subCards.length) {
      c.subCards.forEach(sc => {
        items.push({
          id: `sub_${c.id}_${sc.id}`, name: sc.name, subtitle: sc.classification,
          group: 'Spirits Sub-Classes', category: c.id, subType: sc.id,
          triKey: `${c.id}:${sc.id}`, color: sc.color, threat: sc.threat,
          region: sc.habitat, era: sc.origin || sc.activity,
          imageUrl: sc.imageUrl || '', imageCaption: sc.imageCaption || '',
          etymology: sc.origin || '', summary: sc.teaser, lore: sc.lore,
          morphology: (sc.traits || []).join(' • '),
          strengths: sc.strengths || [], warnings: sc.warnings || [], weaknesses: sc.weaknesses || []
        });
      });
    }
  });
  LEXICON_ENTRIES.forEach(le => {
    items.push({ ...le, triKey: le.category === 'uncatalogued' ? `text:${le.matchQuery || le.name}` : le.category });
  });
  (state.communityLexicon || []).filter(l => l.status === 'approved').forEach(cl => {
    items.push({ ...cl, id: `comm_${cl.id}`, rawId: cl.id, triKey: cl.category === 'uncatalogued' ? `text:${cl.matchQuery || cl.name}` : cl.category });
  });
  return items;
}

function openLexiconView(prefillQuery = '') {
  switchView('lexicon');
  const inp = document.getElementById('lexiconSearchInput');
  if (inp && prefillQuery) inp.value = prefillQuery;
  renderLexicon();
}

function setLexiconFilter(f) {
  lexiconFilter = f;
  renderLexicon();
}

function renderLexicon() {
  const chipsEl = document.getElementById('lexiconFilterChips');
  const gridEl = document.getElementById('lexiconGrid');
  const inp = document.getElementById('lexiconSearchInput');
  if (!chipsEl || !gridEl) return;

  const q = (inp ? inp.value : '').trim().toLowerCase();
  const groups = ['all', 'Declassified Archives', 'Core Dossiers', 'Cryptids & Folklore', 'Haunted Locations', 'Spirits Sub-Classes', 'Community Lore'];
  chipsEl.innerHTML = groups.map(g => `
    <button class="lex-chip ${lexiconFilter === g ? 'active' : ''}" onclick="setLexiconFilter('${g}')">${g === 'all' ? '🌐 All Entries' : g}</button>
  `).join('');

  const allItems = getAllLexiconItems();
  const filtered = allItems.filter(it => {
    if (lexiconFilter === 'Community Lore') { if (!it.isCommunity) return false; }
    else if (lexiconFilter !== 'all' && it.group !== lexiconFilter) return false;
    if (!q) return true;
    const hay = [it.name, it.subtitle, it.region, it.summary, it.lore, it.morphology, (it.weaknesses || []).join(' ')].join(' ').toLowerCase();
    return hay.includes(q);
  });

  if (!filtered.length) {
    gridEl.innerHTML = `<div class="lore-box" style="grid-column:1/-1;text-align:center">No bestiary entries matched "${escapeHtml(q)}".</div>`;
    return;
  }

  gridEl.innerHTML = filtered.map(it => {
    const fallback = getFallbackPlateUri({ id: it.id, category: it.category || 'weird', subType: it.subType, title: it.name, lat: 34.5, lng: -83.5, era: 'Historical', caseCode: it.group, evidenceType: 'Lexicon' });
    const src = it.imageUrl || fallback;
    return `
      <article class="lex-card" style="--entity-color:${it.color}" onclick="openLexiconDetail('${it.id}')">
        <div class="lex-card-media">
          <img loading="lazy" decoding="async" src="${escapeAttr(src)}" alt="${escapeAttr(it.name)}" onerror="this.onerror=null;this.src='${escapeAttr(fallback)}'" />
          <div class="lex-card-media-overlay">
            <span class="cc-popup-cat-pill" style="--cat-color:${it.color};align-self:flex-start">${escapeHtml(it.group)}</span>
            <span style="font-size:10.5px;color:#e2e8f0;font-weight:700;text-shadow:0 1px 4px #000">Threat: ${escapeHtml(it.threat)}</span>
          </div>
        </div>
        <div class="lex-card-body">
          <div class="lex-card-sub">${escapeHtml(it.subtitle)}</div>
          <div class="lex-card-title">${escapeHtml(it.name)}</div>
          <p class="lex-card-desc">${escapeHtml(it.summary)}</p>
          <div class="lex-card-foot">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">📍 ${escapeHtml(it.region)}</span>
            <span style="color:${it.color};font-weight:800;flex-shrink:0">Read →</span>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function openLexiconDetail(itemId) {
  const it = getAllLexiconItems().find(x => x.id === itemId);
  if (!it) return;
  const fallback = getFallbackPlateUri({ id: it.id, category: it.category || 'weird', subType: it.subType, title: it.name, lat: 34.5, lng: -83.5, era: 'Historical', caseCode: it.group, evidenceType: 'Lexicon' });
  const src = it.imageUrl || fallback;

  const related = getAllSightings(true).filter(s => {
    if (it.matchQuery) return (s.title + ' ' + (s.uncatName || '') + ' ' + s.location).toLowerCase().includes(it.matchQuery.toLowerCase());
    if (it.subType) return s.category === it.category && s.subType === it.subType;
    return s.category === it.category;
  });

  openModal(`
    <div class="modal-head" style="border-top:3px solid ${it.color}">
      <div style="min-width:0">
        <div style="font-size:11px;font-weight:800;color:${it.color};text-transform:uppercase">${escapeHtml(it.group)} &bull; ${escapeHtml(it.subtitle)}</div>
        <div style="font-weight:850;font-size:17px">${escapeHtml(it.name)}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="case-hero">
        <img src="${escapeAttr(src)}" alt="${escapeAttr(it.name)}" onerror="this.onerror=null;this.src='${escapeAttr(fallback)}'" />
      </div>
      ${it.imageCaption ? `<div class="case-caption">📷 ${escapeHtml(it.imageCaption)}</div>` : ''}
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Threat Rating</div><div class="mini-stat-val" style="color:${it.color}">${escapeHtml(it.threat)}</div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Primary Region</div><div class="mini-stat-val" style="font-size:12px">${escapeHtml(it.region)}</div></div>
      </div>
      ${it.etymology ? `<div class="mini-stat"><div class="mini-stat-lbl">Origin &amp; Etymology</div><div style="font-size:12.5px;color:var(--text-1);margin-top:3px">${escapeHtml(it.etymology)}</div></div>` : ''}
      ${it.morphology ? `<div class="mini-stat"><div class="mini-stat-lbl">Morphology &amp; Signatures</div><div style="font-size:12.5px;color:var(--text-1);margin-top:3px">${escapeHtml(it.morphology)}</div></div>` : ''}
      <div><div class="mini-stat-lbl" style="margin-bottom:6px">Full Historical Record</div><div class="lore-box">${escapeHtml(it.lore)}</div></div>
      ${renderIntelSections(it)}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" style="flex:1" onclick="closeModal();openMapView('${it.category}', null, ${it.subType ? `'${it.subType}'` : 'null'})">🗺️ View on Map (${related.length})</button>
        <button class="btn btn-gold" style="flex:1" onclick="openTriangulateModal(null, '${escapeAttr(it.triKey)}')">🎯 Triangulate</button>
      </div>
      ${related.length ? `
        <div>
          <div class="mini-stat-lbl" style="margin-bottom:6px">Documented Locations &amp; Sightings (${related.length})</div>
          <div style="display:flex;flex-direction:column;gap:7px">
            ${related.slice(0, 8).map(r => `
              <div class="sighting-item" onclick="closeModal();flyToSighting('${r.id}')">
                <img class="sighting-thumb" loading="lazy" decoding="async" src="${escapeAttr(getSightingVisualSrc(r))}" alt="" onerror="this.onerror=null;this.src='${escapeAttr(getFallbackPlateUri(r))}'" />
                <div class="sighting-item-body">
                  <div class="sighting-item-title">${escapeHtml(r.title)}</div>
                  <div class="sighting-item-meta">📍 ${escapeHtml(r.location)} &bull; ${escapeHtml(r.date)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `);
}

// ============================================================================
// 15. SMARTPHONE PWA, NOTIFICATIONS & DEEP LINKS
// ============================================================================

function loadNotifPrefs() {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) return { sightings: true, parties: true, dms: true, ...JSON.parse(raw) };
  } catch (e) {}
  return { sightings: true, parties: true, dms: true };
}

function saveNotifPrefs() {
  try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(notifPrefs)); } catch (e) {}
}

function loadLocalNotifs() {
  try {
    const raw = localStorage.getItem(NOTIF_LOG_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return [
    {
      id: 'welcome_v64',
      kind: 'system',
      title: '📂 2026 Declassified Archives Integrated (v6.4)',
      body: 'Added Pentagon PURSUE UAP Releases 7–9, Skinwalker Ranch AAWSAP/BAASS files, USDA Forest Service Bigfoot FOIA memos, and the Dogman FOIA Audit.',
      time: nowTime(),
      read: false,
      url: '/?view=logs'
    }
  ];
}

function saveLocalNotifs() {
  try { localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(localNotifications.slice(0, 40))); } catch (e) {}
}

function pushAlertNotification(kind, title, body, url = '/?view=map') {
  if (kind !== 'system' && notifPrefs[kind] === false) return;
  localNotifications.unshift({ id: 'n_' + Date.now(), kind, title, body, time: nowTime(), read: false, url });
  saveLocalNotifs();
  renderHeaderUI();
  if (document.getElementById('notifDrawer') && document.getElementById('notifDrawer').classList.contains('open')) renderNotifDrawer();

  if ('Notification' in window && Notification.permission === 'granted') {
    if (swRegistration && swRegistration.showNotification) {
      swRegistration.showNotification(title, {
        body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
        tag: `cc-${kind}-${Date.now()}`, vibrate: [100, 50, 100], data: { url }
      }).catch(() => {});
    } else {
      try { new Notification(title, { body, icon: '/icons/icon-192.png' }); } catch (e) {}
    }
  }
}

function openNotifDrawer() {
  closeAllDrawers();
  document.getElementById('drawerBackdrop').classList.add('open');
  document.getElementById('notifDrawer').classList.add('open');
  localNotifications.forEach(n => { n.read = true; });
  saveLocalNotifs();
  renderHeaderUI();
  renderNotifDrawer();
}

function toggleNotifPref(key) {
  notifPrefs[key] = !notifPrefs[key];
  saveNotifPrefs();
  syncPushPrefsToSupabase();
  renderNotifDrawer();
}

async function enableDeviceNotifications() {
  if (!('Notification' in window)) { showToast('⚠️ This browser does not support system notifications.'); return; }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    showToast('✅ Smartphone / desktop notifications enabled!', true);
    await subscribeWebPushIfConfigured();
    pushAlertNotification('system', '🔔 Alerts Active', 'You will now receive live sighting, triangulation, and DM notifications.', '/?view=map');
  } else if (perm === 'denied') {
    showToast('⛔ Notifications blocked in browser/phone settings.');
  }
  renderNotifDrawer();
}

function sendTestNotification() {
  if ('Notification' in window && Notification.permission !== 'granted') { enableDeviceNotifications(); return; }
  pushAlertNotification('system', '🎯 Test Field Alert', 'Creature Cartography notifications are active on this device.', '/?view=map');
  showToast('🔔 Sent test notification!');
}

function clearAllNotifs() {
  localNotifications = [];
  saveLocalNotifs();
  renderHeaderUI();
  renderNotifDrawer();
}

function renderNotifDrawer() {
  const el = document.getElementById('notifDrawerContent');
  if (!el) return;
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  const permLabel = perm === 'granted' ? '✅ Enabled on This Device' : perm === 'denied' ? '⛔ Blocked in Device Settings' : perm === 'unsupported' ? 'Not Supported' : 'Tap to Enable Push Alerts';

  el.innerHTML = `
    <div class="drawer-body">
      <div class="rank-card" style="border-color:rgba(56,189,248,0.45)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <div style="font-size:11px;font-weight:800;color:#7dd3fc;text-transform:uppercase">Device Push Status</div>
            <div style="font-size:13.5px;font-weight:800;margin-top:2px">${permLabel}</div>
          </div>
          ${perm !== 'granted' ? `<button class="btn btn-sm btn-primary" onclick="enableDeviceNotifications()">🔔 Enable</button>` : `<button class="btn btn-sm btn-gold" onclick="sendTestNotification()">Test Alert</button>`}
        </div>
      </div>

      <div class="switch-row">
        <div><div style="font-size:12.5px;font-weight:700">📍 Live Sighting Alerts</div><div style="font-size:11px;color:var(--text-2)">Notify when new anomalies are pinned live</div></div>
        <div class="switch ${notifPrefs.sightings ? 'on' : ''}" onclick="toggleNotifPref('sightings')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:12.5px;font-weight:700">🧭 Hunting Party &amp; Triangulation</div><div style="font-size:11px;color:var(--text-2)">Notify on squad messages &amp; triangulated zones</div></div>
        <div class="switch ${notifPrefs.parties ? 'on' : ''}" onclick="toggleNotifPref('parties')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:12.5px;font-weight:700">💬 Direct Messages</div><div style="font-size:11px;color:var(--text-2)">Notify on incoming 1-on-1 agent DMs</div></div>
        <div class="switch ${notifPrefs.dms ? 'on' : ''}" onclick="toggleNotifPref('dms')"></div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
        <div class="mini-stat-lbl">Recent Activity Alerts (${localNotifications.length})</div>
        ${localNotifications.length ? `<button class="btn btn-xs" onclick="clearAllNotifs()">Clear All</button>` : ''}
      </div>

      ${localNotifications.length === 0 ? `<div style="text-align:center;color:var(--text-2);padding:20px;font-size:12.5px">No alerts yet.</div>` : localNotifications.map(n => `
        <div class="notif-item ${n.read ? '' : 'unread'}" onclick="handleNotifItemClick('${escapeAttr(n.url || '/')}')">
          <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:800">
            <span>${escapeHtml(n.title)}</span>
            <span style="font-size:10.5px;color:var(--text-2);font-weight:600">${escapeHtml(n.time || '')}</span>
          </div>
          <div style="font-size:12px;color:var(--text-1)">${escapeHtml(n.body)}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function handleNotifItemClick(urlStr) {
  closeAllDrawers();
  try {
    const u = new URL(urlStr, window.location.origin);
    const view = u.searchParams.get('view');
    const party = u.searchParams.get('party');
    const dm = u.searchParams.get('dm');
    if (party) { openPartiesDrawer(party); return; }
    if (dm) { openDmDrawer(dm); return; }
    if (view === 'lexicon') { openLexiconView(); return; }
    if (view === 'logs') { openLogsView(); return; }
    if (view === 'reports') { openReportsView('mine'); return; }
    if (view === 'map') { openMapView('all'); return; }
  } catch (e) {}
  openMapView('all');
}

async function subscribeWebPushIfConfigured() {
  if (!swRegistration || !swRegistration.pushManager || !CONFIG.VAPID_PUBLIC_KEY) {
    await syncPushPrefsToSupabase();
    return;
  }
  try {
    const sub = await swRegistration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(CONFIG.VAPID_PUBLIC_KEY)
    });
    const j = sub.toJSON();
    if (IS_LIVE && state.currentUserId && j.endpoint) {
      await sb.from('push_subscriptions').upsert({
        user_id: state.currentUserId, platform: 'web-push', endpoint_or_token: j.endpoint,
        p256dh: j.keys ? j.keys.p256dh : null, auth_key: j.keys ? j.keys.auth : null,
        prefs: notifPrefs, updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,endpoint_or_token' });
    }
  } catch (e) {}
}

async function syncPushPrefsToSupabase() {
  if (!IS_LIVE || !state.currentUserId) return;
  try {
    await sb.from('push_subscriptions').upsert({
      user_id: state.currentUserId, platform: 'device-prefs',
      endpoint_or_token: `device:${navigator.userAgent.slice(0, 60)}`,
      prefs: notifPrefs, updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,endpoint_or_token' });
  } catch (e) {}
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

function setActiveMobileNav(tab) {
  const ids = { home: 'mobNavHome', map: 'mobNavMap', lexicon: 'mobNavLexicon', parties: 'mobNavParties', menu: 'mobNavMenu' };
  Object.entries(ids).forEach(([k, id]) => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('active', k === tab);
  });
}

function promptInstallApp() {
  if (!deferredInstallPrompt) {
    showToast('📱 On Android/Chrome, tap the browser menu (⋮) → Install App / Add to Home Screen.');
    return;
  }
  deferredInstallPrompt.prompt();
  deferredInstallPrompt.userChoice.then(() => {
    deferredInstallPrompt = null;
    if (document.getElementById('sideMenuDrawer').classList.contains('open')) renderSideMenu();
  });
}

function initPWAAndDeepLinks() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => { swRegistration = reg; }).catch(() => {});
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'CC_NOTIFICATION_CLICK' && ev.data.url) handleNotifItemClick(ev.data.url);
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (document.getElementById('sideMenuDrawer').classList.contains('open')) renderSideMenu();
  });

  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const action = params.get('action');
  if (view === 'map') setTimeout(() => openMapView('all'), 250);
  else if (view === 'lexicon') setTimeout(() => openLexiconView(), 250);
  else if (view === 'logs') setTimeout(() => openLogsView(), 250);
  else if (view === 'reports') setTimeout(() => openReportsView('mine'), 250);
  else if (action === 'report') setTimeout(() => openReportModal(), 450);
}

// ============================================================================
// 16. FIRST-TIME TUTORIAL, SETTINGS MODAL & TERMS OF USE (COPYRIGHT / TRESPASSING / DOXXING)
// ============================================================================

function maybeShowFirstTimeTutorial() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') || params.get('action')) return;
    if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
      setTimeout(() => openTutorialModal(0), 450);
    }
  } catch (e) {}
}

function finishTutorial() {
  try { localStorage.setItem(TUTORIAL_SEEN_KEY, '1'); } catch (e) {}
  closeModal();
  showToast('🧭 Welcome to Creature Cartography! Open ☰ Menu anytime for tools & settings.', true);
}

function openTutorialModal(step = 0) {
  tutorialStep = Math.max(0, Math.min(3, step));
  const steps = [
    {
      iconHtml: `<img src="icons/icon-192.png" alt="Creature Cartography" />`,
      title: 'Welcome to Creature Cartography',
      subtitle: 'Global Cryptid, Folklore & Haunted Atlas',
      bullets: [
        '🗺️ <strong>Home & Live Map:</strong> Tap any of the 10 Dossier Cards on Home to jump straight to its pins, archival photos, strengths, warnings, and weaknesses.',
        '📖 <strong>Field Lexicon:</strong> Browse deep folklore accounts (including the Georgia Werewolf, Old Green Eyes, and haunted landmarks) or propose new entries.'
      ]
    },
    {
      iconHtml: '☰',
      title: 'Clean, Effortless Navigation',
      subtitle: 'Everything organized inside the Side Menu & Bottom Bar',
      bullets: [
        '☰ <strong>Top-Left Menu Button:</strong> Open your Field Menu anytime for Settings, Field Journal, Sighting Reports Archive, Direct Messages, Alerts, and Help.',
        '📱 <strong>Quick Bar:</strong> Jump between Home, Map, Lexicon, Hunting Parties, and Menu with zero clutter or overlapping buttons.'
      ]
    },
    {
      iconHtml: '📓',
      title: 'Field Journal vs. Sighting Reports',
      subtitle: 'Your private notes stay separate from public map pins',
      bullets: [
        '📓 <strong>Field Journal (Old Logs):</strong> Save private outings, hours, and up to <strong>4 photos per entry</strong>. Tap <strong>🔗 Link in Chat</strong> to share a log card into Party Chat or DMs.',
        '📍 <strong>Sighting Reports:</strong> Submit public map pins using <strong>+ Report</strong> and review all past submissions in the separate Sighting Reports archive.'
      ]
    },
    {
      iconHtml: '⚖️',
      title: 'Hunting Parties, Photos & Field Safety',
      subtitle: 'Coordinate responsibly & protect the community',
      bullets: [
        '🧭 <strong>Parties & DMs:</strong> Upload photos directly in Party Threads & DMs, and tap <strong>🎯 Triangulate</strong> to estimate a creature zone from sightings.',
        '🛡️ <strong>Zero Tolerance for Trespassing & Doxxing:</strong> Never enter restricted property or pin private residences. Tap <strong>🚩 Report Pin</strong> on any unsafe or stolen-media pin.'
      ]
    }
  ];

  const cur = steps[tutorialStep];
  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(14,165,233,0.18), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:15px">🎓 Quick Start Guide (${tutorialStep + 1} / ${steps.length})</div>
        <div style="font-size:11.5px;color:var(--text-2)">Replay anytime from ☰ Field Menu</div>
      </div>
      <button class="btn btn-sm" onclick="finishTutorial()">Skip</button>
    </div>
    <div class="modal-body">
      <div class="tut-progress">
        ${steps.map((_, i) => `<div class="tut-dot ${i === tutorialStep ? 'active' : ''}"></div>`).join('')}
      </div>
      <div class="tut-hero">
        <div class="tut-icon">${cur.iconHtml}</div>
        <div style="font-size:18px;font-weight:850">${cur.title}</div>
        <div style="font-size:12.5px;color:var(--text-2)">${cur.subtitle}</div>
      </div>
      <ul class="tut-list">
        ${cur.bullets.map(b => `<li><span>${b}</span></li>`).join('')}
      </ul>
      ${tutorialStep === steps.length - 1 ? `
        <div style="text-align:center;font-size:11.5px;color:var(--text-2)">
          By using Creature Cartography you agree to our <button class="link-btn" onclick="openTermsModal()">Terms of Use, Copyright, Anti-Trespassing &amp; Anti-Doxxing Policy</button>.
        </div>
      ` : ''}
      <div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px">
        ${tutorialStep > 0 ? `<button class="btn" onclick="openTutorialModal(${tutorialStep - 1})">← Back</button>` : `<button class="btn" onclick="finishTutorial()">Skip Tutorial</button>`}
        ${tutorialStep < steps.length - 1
          ? `<button class="btn btn-primary" onclick="openTutorialModal(${tutorialStep + 1})">Next →</button>`
          : `<button class="btn btn-primary" onclick="finishTutorial()">Start Exploring 🚀</button>`
        }
      </div>
    </div>
  `);
}

function openSettingsModal() {
  const me = getMe();
  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:850;font-size:16px">⚙️ App Settings &amp; Preferences</div>
        <div style="font-size:12px;color:var(--text-2)">Account, privacy, avatars, alerts &amp; legal</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      ${me ? `
        <div class="side-profile-card" onclick="openEditProfileModal()">
          ${renderAvatarHtml(me, 44)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:800;font-size:14px">${escapeHtml(me.name)} (${escapeHtml(me.handle)})</div>
            <div style="font-size:11.5px;color:#7dd3fc">Tap to change your Themed Profile Picture, Name &amp; Gear →</div>
          </div>
        </div>
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Private Field Dossier</div><div style="font-size:11px;color:var(--text-2)">Require approval before others view your profile</div></div>
          <div class="switch ${me.isPrivate ? 'on' : ''}" onclick="toggleMyPrivacy();openSettingsModal()"></div>
        </div>
      ` : `
        <button class="btn btn-gold" onclick="openAuthModal('signin')">🔐 Sign In or Create Field Account</button>
      `}

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">📍 Sighting Notifications</div><div style="font-size:11px;color:var(--text-2)">Live alerts for new map pins</div></div>
        <div class="switch ${notifPrefs.sightings ? 'on' : ''}" onclick="toggleNotifPref('sightings');openSettingsModal()"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🧭 Hunting Party Alerts</div><div style="font-size:11px;color:var(--text-2)">Squad messages &amp; triangulated target zones</div></div>
        <div class="switch ${notifPrefs.parties ? 'on' : ''}" onclick="toggleNotifPref('parties');openSettingsModal()"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">💬 Direct Message Alerts</div><div style="font-size:11px;color:var(--text-2)">Incoming 1-on-1 agent messages</div></div>
        <div class="switch ${notifPrefs.dms ? 'on' : ''}" onclick="toggleNotifPref('dms');openSettingsModal()"></div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" style="flex:1" onclick="openTutorialModal(0)">🎓 Replay Tutorial</button>
        <button class="btn" style="flex:1" onclick="openHelpHubModal('guide')">❓ Help &amp; Bugs</button>
      </div>
      <button class="btn" onclick="openTermsModal()">⚖️ Terms of Use, Copyright &amp; Anti-Doxxing Policy</button>
      ${(me && IS_LIVE) ? `<button class="btn btn-danger" onclick="signOutLive()">Sign Out</button>` : ''}
    </div>
  `);
}

function openTermsModal() {
  const year = CONFIG.COPYRIGHT_YEAR || '2026';
  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(239,68,68,0.16), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:16px">⚖️ Terms of Use, Copyright &amp; Field Safety</div>
        <div style="font-size:12px;color:var(--text-2)">&copy; ${year} Creature Cartography &bull; Binding Community Rules</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="terms-section">
        <h4>© ${year} Copyright &amp; Intellectual Property</h4>
        <p><strong>Creature Cartography</strong>, its custom globe emblem, interface design, original field dossiers, bestiary text, triangulation workflows, and source code are protected by copyright (&copy; ${year} Creature Cartography. All Rights Reserved). Unauthorized copying, commercial redistribution, or scraping of original application assets is prohibited.</p>
        <p>Users may only upload photographs, field logs, and artwork they personally created or hold legal permission to share. Stolen or copyrighted third-party images will be removed upon report or takedown notice.</p>
      </div>

      <div class="terms-section critical">
        <h4>🚫 Strict Anti-Trespassing Policy (Zero Tolerance)</h4>
        <ul>
          <li><strong>Never trespass</strong> onto private property, closed parks after dark, fenced industrial sites, condemned asylums, abandoned hospitals, or restricted government/military zones.</li>
          <li>Do not submit pins, coordinates, or hunting-party instructions encouraging illegal entry, breaking locks, or bypassing posted "No Trespassing" signage.</li>
          <li>You assume sole personal and legal responsibility for your safety and compliance with all local, state, and federal laws during field investigations.</li>
        </ul>
      </div>

      <div class="terms-section critical">
        <h4>🛡️ Strict Anti-Doxxing &amp; Privacy Policy (Zero Tolerance)</h4>
        <ul>
          <li><strong>Never post private residential addresses</strong>, home GPS pins, full legal names of non-public individuals, phone numbers, emails, license plates, or identifying photos of private homes/vehicles.</li>
          <li>When logging sightings near populated areas, pin only general public landmarks, trailheads, or approximate public corridors.</li>
          <li>Any doxxing or targeted harassment results in immediate pin deletion and permanent account suspension.</li>
        </ul>
      </div>

      <div class="terms-section">
        <h4>🚩 Reporting Pins &amp; Enforcement</h4>
        <p>Every map pin, Full Case dossier, and report listing includes a <strong>🚩 Report Pin</strong> button. Administrators actively review reports for doxxing, trespassing, copyright infringement, spam, and harassment, and reserve the right to remove content or ban accounts at any time.</p>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button class="btn btn-primary" onclick="closeModal()">I Understand</button>
      </div>
    </div>
  `);
}

// ============================================================================
// 17. HELP HUB, BUG TRACKER, COMMUNITY SUGGESTIONS & LIVE LEXICON BUILDER
// ============================================================================

function getDeviceDiagnosticString() {
  const mode = IS_LIVE ? 'Live Cloud' : 'Demo';
  const ver = CONFIG.APP_VERSION || '6.0.0';
  const ua = (navigator.userAgent || '').slice(0, 85);
  return `v${ver} | ${mode} | View:${activeView} | ${window.innerWidth}x${window.innerHeight} | ${ua}`;
}

function openHelpHubModal(tab = null) {
  if (tab) activeHelpTab = tab;
  const me = getMe();
  const myId = state.currentUserId;
  const myBugs = (state.feedbackItems || []).filter(f => f.kind === 'bug' && (f.userId === myId || (me && me.isAdmin)));
  const suggestions = [...(state.feedbackItems || []).filter(f => f.kind === 'suggestion')].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  const totalSightings = getAllSightings(true).length;
  const totalLexicon = getAllLexiconItems().length;
  const liveCommunityLore = (state.communityLexicon || []).filter(l => l.status === 'approved').length;

  let bodyHtml = '';

  if (activeHelpTab === 'guide') {
    bodyHtml = `
      <div class="help-guide-grid">
        <div class="help-card"><div class="help-card-title">☰ Side Field Menu</div><div class="help-card-body">Tap <strong>☰</strong> in the top-left to jump to your separate <strong>Field Journal</strong>, <strong>Sighting Reports Archive</strong>, DMs, Alerts, Settings, and Terms of Use.</div></div>
        <div class="help-card"><div class="help-card-title">📓 Field Journal &amp; Chat Linking</div><div class="help-card-body">Attach up to 4 photos to any Field Log and tap <strong>🔗 Link in Chat</strong> (or <strong>📓 Link Log</strong> inside Party Chat / DMs) to share an interactive card.</div></div>
        <div class="help-card"><div class="help-card-title">📷 Chat Photos &amp; Triangulation</div><div class="help-card-body">Send photos directly in Hunting Party Threads and DMs, and use <strong>🎯 Triangulate</strong> to plot probable creature zones from sightings.</div></div>
        <div class="help-card"><div class="help-card-title">🚩 Report Unsafe Pins</div><div class="help-card-body">Use <strong>🚩 Report Pin</strong> on any pin to flag doxxing, trespassing, stolen copyrighted media, or incorrect coordinates for moderation.</div></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" style="flex:1" onclick="openTutorialModal(0)">🎓 Replay Tutorial</button>
        <button class="btn btn-sm btn-danger" style="flex:1" onclick="openHelpHubModal('bug')">🐛 Report a Bug</button>
        <button class="btn btn-sm btn-gold" style="flex:1" onclick="openHelpHubModal('suggest')">💡 Suggest Feature</button>
      </div>
    `;
  } else if (activeHelpTab === 'bug') {
    bodyHtml = `
      <form onsubmit="submitBugReport(event)" style="display:flex;flex-direction:column;gap:10px;background:var(--bg-2);padding:13px;border-radius:12px;border:1px solid rgba(239,68,68,0.38)">
        <div style="font-weight:800;font-size:13.5px;color:#fecaca">🐛 Submit a Bug Report</div>
        <div class="grid-2">
          <div class="field"><label>Area of App</label><select class="select" id="bugCategory"><option>Map / Pins / Tiles</option><option>Field Journal / Photos</option><option>Hunting Parties / DMs</option><option>Lexicon / Bestiary</option><option>Accounts / Avatars</option><option>Mobile Layout / Alerts</option><option>Other</option></select></div>
          <div class="field"><label>Severity</label><select class="select" id="bugSeverity"><option value="Minor">Minor</option><option value="Moderate" selected>Moderate</option><option value="Critical">Critical</option></select></div>
        </div>
        <div class="field"><label>Short Summary</label><input class="input" id="bugTitle" required placeholder="e.g., Photo upload paused on mobile..." /></div>
        <div class="field"><label>Details</label><textarea class="textarea" id="bugDesc" required placeholder="What happened and how can we reproduce it?"></textarea></div>
        <div style="font-size:10.5px;color:var(--text-2);font-family:monospace">Diagnostics: ${escapeHtml(getDeviceDiagnosticString())}</div>
        <button type="submit" class="btn btn-danger" style="color:#fff;background:linear-gradient(135deg,#dc2626,#b91c1c)">🐛 Submit Bug Report</button>
      </form>
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">${me && me.isAdmin ? 'All Bugs' : 'Your Submitted Bugs'} (${myBugs.length})</div>
        <div style="display:flex;flex-direction:column;gap:7px">
          ${myBugs.length === 0 ? '<div style="font-size:12px;color:var(--text-2)">No bug reports submitted yet.</div>' : myBugs.map(b => `
            <div class="party-card" style="padding:10px 12px">
              <div class="party-head">
                <div style="font-weight:800;font-size:13px">${escapeHtml(b.title)}</div>
                <div style="display:flex;gap:5px"><span class="sev-chip ${escapeAttr(b.severity)}">${escapeHtml(b.severity)}</span><span class="status-chip ${escapeAttr(b.status)}">${escapeHtml(b.status.replace('_', ' '))}</span></div>
              </div>
              <div style="font-size:12px;color:var(--text-1)">${escapeHtml(b.description)}</div>
              ${b.adminResponse ? `<div class="admin-reply-box"><strong>Dev Response:</strong> ${escapeHtml(b.adminResponse)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (activeHelpTab === 'suggest') {
    bodyHtml = `
      <form onsubmit="submitSuggestion(event)" style="display:flex;flex-direction:column;gap:10px;background:var(--bg-2);padding:13px;border-radius:12px;border:1px solid rgba(245,158,11,0.42)">
        <div style="font-weight:800;font-size:13.5px;color:#fde68a">💡 Suggest a Feature, Cryptid, or Haunted Site</div>
        <div class="grid-2">
          <div class="field"><label>Type</label><select class="select" id="sugCategory"><option>New Feature</option><option>New Cryptid / Folklore</option><option>New Haunted Location</option><option>Map / Triangulation</option><option>Mobile UX</option><option>Other</option></select></div>
          <div class="field"><label>Title</label><input class="input" id="sugTitle" required placeholder="e.g., Add Offline Topo Maps" /></div>
        </div>
        <div class="field"><label>Details</label><textarea class="textarea" id="sugDesc" required placeholder="Describe your idea..."></textarea></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn btn-gold" style="flex:1">💡 Post Idea</button>
          <button type="button" class="btn btn-sm" onclick="openProposeLexiconModal()">📖 Write Full Lore Entry</button>
        </div>
      </form>
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">Community Evolution Board (${suggestions.length})</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${suggestions.map(sg => {
            const author = getAgent(sg.userId);
            const voted = (state.feedbackUpvotedIds || []).includes(sg.id);
            return `
              <div class="party-card" style="padding:10px 12px">
                <div class="party-head">
                  <div style="min-width:0;flex:1">
                    <div style="font-weight:800;font-size:13px">${escapeHtml(sg.title)}</div>
                    <div style="font-size:11px;color:var(--text-2)">${escapeHtml(sg.category)} &bull; ${escapeHtml(author.handle)} &bull; ${escapeHtml(sg.date)}</div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                    <span class="status-chip ${escapeAttr(sg.status)}">${escapeHtml(sg.status.replace('_', ' '))}</span>
                    <button class="upvote-btn ${voted ? 'upvoted' : ''}" onclick="toggleFeedbackUpvote('${sg.id}')">▲ ${sg.upvotes || 0}</button>
                  </div>
                </div>
                <div style="font-size:12px;color:var(--text-1)">${escapeHtml(sg.description)}</div>
                ${sg.adminResponse ? `<div class="admin-reply-box"><strong>Atlas Team:</strong> ${escapeHtml(sg.adminResponse)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="rank-card" style="border-color:rgba(56,189,248,0.45)">
        <div style="font-size:11px;font-weight:800;color:#7dd3fc;text-transform:uppercase">Living Atlas Telemetry</div>
        <div class="tri-metrics-grid" style="margin-top:8px">
          <div class="tri-metric"><div class="tri-metric-val">${totalSightings}</div><div class="tri-metric-lbl">Global Pins</div></div>
          <div class="tri-metric"><div class="tri-metric-val">${totalLexicon}</div><div class="tri-metric-lbl">Bestiary Entries</div></div>
          <div class="tri-metric"><div class="tri-metric-val">${liveCommunityLore + suggestions.length}</div><div class="tri-metric-lbl">Community Input</div></div>
        </div>
      </div>
      <div class="roadmap-item">
        <div style="display:flex;justify-content:space-between;align-items:center"><strong>v6.7.1 — Security Hardening, Toggleable Pin Clustering, Near Me Radar &amp; Weekly Spotlight</strong><span class="status-chip shipped">Live Now</span></div>
        <div style="font-size:12px;color:var(--text-2)">Locked down private party invite codes server-side, added database anti-spam rate limits &amp; 3-flag auto-hide protection, fixed automatic Play subscription renewals + public ✦ PRO badges, added Leaflet Marker Clustering, 50-mile Near Me Radar, and an Admin-editable Weekly Regional Spotlight.</div>
      </div>
      <div class="roadmap-item">
        <div style="display:flex;justify-content:space-between;align-items:center"><strong>v6.6.2 — 152 Global Sightings, 10 New Bestiary Dossiers, Pro &amp; Credits Hub &amp; Speed Boost</strong><span class="status-chip shipped">Shipped</span></div>
        <div style="font-size:12px;color:var(--text-2)">Added transparent Pro &amp; Credits hub inside App Settings (with Google Play Billing &amp; 3 free daily triangulations), Evidence Tier tags &amp; filters, Hunting Party shared Field Board checklists &amp; thread skins, Uncatalogued-to-Lore Queue shortcuts, cloud image storage, and coalesced real-time sync.</div>
      </div>
      <div class="roadmap-item">
        <div style="display:flex;justify-content:space-between;align-items:center"><strong>v6.4 — 2026 Declassified Archives Integration</strong><span class="status-chip shipped">Shipped</span></div>
        <div style="font-size:12px;color:var(--text-2)">Added dedicated Declassified Archives lexicon filter &amp; 7 verified map pins covering Pentagon PURSUE UAP Releases 7–9, unsealed Skinwalker Ranch DIA AAWSAP/BAASS records, USDA Forest Service Bigfoot FOIA memos, and the Dogman FOIA fact-check audit.</div>
      </div>
      <div class="roadmap-item">
        <div style="display:flex;justify-content:space-between;align-items:center"><strong>v6.0 — Side Menu, Separate Logs/Reports, Chat/Journal Photos, Avatars &amp; Terms</strong><span class="status-chip shipped">Shipped</span></div>
        <div style="font-size:12px;color:var(--text-2)">Custom globe app icon, slim single-row mobile header, unified map toolbar, slide-out Side Menu, separate Field Journal (with multi-photos & chat linking) vs. Sighting Reports archive, chat/DM photos, unique names, 12 themed avatars, first-time tutorial, Pin Reporting & Terms of Use.</div>
      </div>
      <div class="roadmap-item">
        <div style="display:flex;justify-content:space-between;align-items:center"><strong>v5.0 — Help Hub, Bug Tracker &amp; Live Community Bestiary</strong><span class="status-chip shipped">Shipped</span></div>
        <div style="font-size:12px;color:var(--text-2)">Added Help Guide, Bug Reporting, Community Suggestions Voting Board, and Live Cloud Bestiary publishing.</div>
      </div>
    `;
  }

  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(14,165,233,0.18), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:16px">❓ Field Help, Bugs &amp; Suggestions</div>
        <div style="font-size:12px;color:var(--text-2)">Creature Cartography v${escapeHtml(CONFIG.APP_VERSION || '6.0.0')}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="tabs wrap-tabs">
        <button class="tab-btn ${activeHelpTab === 'guide' ? 'active' : ''}" onclick="openHelpHubModal('guide')">📘 Guide</button>
        <button class="tab-btn ${activeHelpTab === 'bug' ? 'active' : ''}" onclick="openHelpHubModal('bug')">🐛 Bug</button>
        <button class="tab-btn ${activeHelpTab === 'suggest' ? 'active' : ''}" onclick="openHelpHubModal('suggest')">💡 Suggest (${suggestions.length})</button>
        <button class="tab-btn ${activeHelpTab === 'roadmap' ? 'active' : ''}" onclick="openHelpHubModal('roadmap')">🚀 Log</button>
      </div>
      ${bodyHtml}
    </div>
  `);
}

async function submitBugReport(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const payload = {
    category: document.getElementById('bugCategory').value,
    severity: document.getElementById('bugSeverity').value,
    title: document.getElementById('bugTitle').value.trim(),
    description: document.getElementById('bugDesc').value.trim(),
    deviceInfo: getDeviceDiagnosticString()
  };

  if (IS_LIVE) {
    const { error } = await sb.from('feedback_items').insert({
      user_id: state.currentUserId, kind: 'bug', category: payload.category,
      severity: payload.severity, title: payload.title, description: payload.description,
      device_info: payload.deviceInfo, status: 'open'
    });
    if (error) { showToast('⚠️ Run supabase-schema.sql to save bug reports.'); return; }
    await refreshFromSupabase();
  } else {
    state.feedbackItems.unshift({ id: 'fb_' + Date.now(), userId: state.currentUserId, kind: 'bug', ...payload, status: 'open', adminResponse: '', upvotes: 0, date: todayIso() });
    saveDemoState();
  }
  showToast('🐛 Bug report logged!', true);
  openHelpHubModal('bug');
}

async function submitSuggestion(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const payload = {
    category: document.getElementById('sugCategory').value,
    title: document.getElementById('sugTitle').value.trim(),
    description: document.getElementById('sugDesc').value.trim()
  };

  if (IS_LIVE) {
    const { data, error } = await sb.from('feedback_items').insert({
      user_id: state.currentUserId, kind: 'suggestion', category: payload.category,
      severity: 'Normal', title: payload.title, description: payload.description, status: 'submitted'
    }).select().single();
    if (error) { showToast('⚠️ Run supabase-schema.sql to post suggestions.'); return; }
    if (data && data.id) await sb.from('feedback_upvotes').insert({ feedback_id: data.id, user_id: state.currentUserId });
    await refreshFromSupabase();
  } else {
    const newId = 'fb_' + Date.now();
    state.feedbackItems.unshift({ id: newId, userId: state.currentUserId, kind: 'suggestion', ...payload, severity: 'Normal', status: 'submitted', adminResponse: '', upvotes: 1, date: todayIso() });
    state.feedbackUpvotedIds.push(newId);
    saveDemoState();
  }
  showToast('💡 Suggestion posted!', true);
  openHelpHubModal('suggest');
}

async function toggleFeedbackUpvote(feedbackId) {
  if (!requireSignedInActive()) return;
  const voted = (state.feedbackUpvotedIds || []).includes(feedbackId);
  if (IS_LIVE) {
    if (voted) await sb.from('feedback_upvotes').delete().eq('feedback_id', feedbackId).eq('user_id', state.currentUserId);
    else await sb.from('feedback_upvotes').insert({ feedback_id: feedbackId, user_id: state.currentUserId });
    await refreshFromSupabase();
  } else {
    const item = (state.feedbackItems || []).find(x => x.id === feedbackId);
    if (item) {
      if (voted) { state.feedbackUpvotedIds = state.feedbackUpvotedIds.filter(id => id !== feedbackId); item.upvotes = Math.max(0, (item.upvotes || 0) - 1); }
      else { state.feedbackUpvotedIds.push(feedbackId); item.upvotes = (item.upvotes || 0) + 1; }
      saveDemoState();
    }
  }
  openHelpHubModal('suggest');
}

async function updateFeedbackStatus(feedbackId, nextStatus) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  if (IS_LIVE) {
    const { error } = await sb.from('feedback_items').update({ status: nextStatus }).eq('id', feedbackId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const item = (state.feedbackItems || []).find(x => x.id === feedbackId);
    if (item) item.status = nextStatus;
    saveDemoState();
  }
  showToast(`✅ Updated status.`);
  openAdminModal();
}

async function replyToFeedback(feedbackId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  const item = (state.feedbackItems || []).find(x => x.id === feedbackId);
  const reply = prompt('Enter Admin / Developer response:', item ? item.adminResponse : '');
  if (reply === null) return;
  if (IS_LIVE) {
    const { error } = await sb.from('feedback_items').update({ admin_response: reply.trim() }).eq('id', feedbackId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else if (item) {
    item.adminResponse = reply.trim();
    saveDemoState();
  }
  showToast('💬 Saved admin response.', true);
  openAdminModal();
}

async function deleteFeedbackItem(feedbackId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  if (!confirm('Delete this item permanently?')) return;
  if (IS_LIVE) {
    const { error } = await sb.from('feedback_items').delete().eq('id', feedbackId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.feedbackItems = (state.feedbackItems || []).filter(x => x.id !== feedbackId);
    saveDemoState();
  }
  showToast('🗑️ Deleted item.');
  openAdminModal();
}

async function handleLexiconImageFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    pendingLexiconImageDataUrl = await uploadCompressedImage(file, 'lexicon', 880, 0.78);
    const prev = document.getElementById('lexImgPreview');
    const box = document.getElementById('lexImgPreviewBox');
    if (prev && box) { prev.src = pendingLexiconImageDataUrl; box.classList.add('show'); }
  } catch (e) {}
}

function openProposeLexiconModal() {
  if (!requireSignedInActive()) return;
  const me = getMe();
  const isAdm = Boolean(me && me.isAdmin);
  pendingLexiconImageDataUrl = '';

  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(217,119,6,0.22), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:16px">📖 ${isAdm ? 'Publish Live Bestiary Entry' : 'Propose New Lexicon Entry'}</div>
        <div style="font-size:12px;color:var(--text-2)">${isAdm ? 'Publishes directly to Live Cloud' : 'Submitted to Admin Lore Queue for verification'}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitCommunityLexicon(event)" style="display:flex;flex-direction:column;gap:10px">
        <div class="grid-2">
          <div class="field"><label>Entity / Site Name</label><input class="input" id="lexName" required placeholder="e.g., Raven Mocker" /></div>
          <div class="field"><label>Subtitle</label><input class="input" id="lexSub" required placeholder="e.g., Cherokee Nocturnal Spirit" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Group</label><select class="select" id="lexGroup"><option value="Declassified Archives">Declassified Archives</option><option value="Cryptids & Folklore">Cryptids &amp; Folklore</option><option value="Haunted Locations">Haunted Locations</option><option value="Community Lore">Community Lore</option></select></div>
          <div class="field"><label>Map Category</label><select class="select" id="lexCat"><option value="uncatalogued">? Uncatalogued Legend</option>${CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Primary Region</label><input class="input" id="lexRegion" required placeholder="e.g., North Georgia" /></div>
          <div class="field"><label>Threat Rating</label><input class="input" id="lexThreat" required value="Moderate–High" /></div>
        </div>
        <div class="field"><label>Short Summary</label><input class="input" id="lexSummary" required placeholder="One-sentence summary..." /></div>
        <div class="field"><label>Full Historical Lore</label><textarea class="textarea" id="lexLore" required placeholder="Documented lore & primary accounts..."></textarea></div>
        <div class="grid-2">
          <div class="field"><label>Strengths (one per line)</label><textarea class="textarea" id="lexStrengths" style="min-height:60px"></textarea></div>
          <div class="field"><label>Warnings (one per line)</label><textarea class="textarea" id="lexWarnings" style="min-height:60px"></textarea></div>
        </div>
        <div class="field"><label>Weaknesses / Deterrents (one per line)</label><textarea class="textarea" id="lexWeaknesses" style="min-height:54px"></textarea></div>
        <div class="grid-2">
          <div class="field"><label>Upload Photo</label><input class="input" type="file" accept="image/*" onchange="handleLexiconImageFile(this)" style="padding:7px" /></div>
          <div class="field"><label>Or Photo URL</label><input class="input" id="lexImgUrl" type="url" placeholder="https://..." /></div>
        </div>
        <div class="img-preview-box" id="lexImgPreviewBox"><img id="lexImgPreview" alt="Lore preview" /></div>
        <div class="field"><label>Photo Caption</label><input class="input" id="lexImgCap" placeholder="Optional caption..." /></div>
        <button type="submit" class="btn btn-gold">${isAdm ? '🚀 Publish Directly to Bestiary' : '📖 Submit Lore Proposal'}</button>
      </form>
    </div>
  `);
}

async function submitCommunityLexicon(e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const me = getMe();
  const isAdm = Boolean(me && me.isAdmin);
  const parseLines = (id) => document.getElementById(id).value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);

  const catId = document.getElementById('lexCat').value;
  const catObj = getCategory(catId);
  const entry = {
    name: document.getElementById('lexName').value.trim(),
    subtitle: document.getElementById('lexSub').value.trim(),
    group: document.getElementById('lexGroup').value,
    category: catId,
    matchQuery: document.getElementById('lexName').value.trim(),
    color: catObj ? catObj.color : '#f59e0b',
    threat: document.getElementById('lexThreat').value.trim(),
    region: document.getElementById('lexRegion').value.trim(),
    summary: document.getElementById('lexSummary').value.trim(),
    lore: document.getElementById('lexLore').value.trim(),
    strengths: parseLines('lexStrengths'),
    warnings: parseLines('lexWarnings'),
    weaknesses: parseLines('lexWeaknesses'),
    imageUrl: pendingLexiconImageDataUrl || document.getElementById('lexImgUrl').value.trim(),
    imageCaption: document.getElementById('lexImgCap').value.trim(),
    status: isAdm ? 'approved' : 'pending'
  };

  if (IS_LIVE) {
    const { error } = await sb.from('community_lexicon').insert({
      author_id: state.currentUserId, name: entry.name, subtitle: entry.subtitle,
      entry_group: entry.group, category: entry.category, match_query: entry.matchQuery,
      color: entry.color, threat: entry.threat, region: entry.region,
      summary: entry.summary, lore: entry.lore, strengths: entry.strengths,
      warnings: entry.warnings, weaknesses: entry.weaknesses,
      image_url: entry.imageUrl || null, image_caption: entry.imageCaption || null, status: entry.status
    });
    if (error) { showToast('⚠️ Run supabase-schema.sql to publish community lore.'); return; }
    await refreshFromSupabase();
  } else {
    state.communityLexicon.unshift({ id: 'cl_' + Date.now(), authorId: state.currentUserId, ...entry, isCommunity: true, date: todayIso() });
    saveDemoState();
    renderAllUI();
  }
  pendingLexiconImageDataUrl = '';
  closeModal();
  showToast(isAdm ? `🚀 Published "${entry.name}" live!` : `📖 Submitted "${entry.name}" for review!`, true);
  if (isAdm) openLexiconView(entry.name);
}

async function moderateCommunityLexicon(lexId, nextStatus) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  if (IS_LIVE) {
    const { error } = await sb.from('community_lexicon').update({ status: nextStatus }).eq('id', lexId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const l = (state.communityLexicon || []).find(x => x.id === lexId);
    if (l) l.status = nextStatus;
    saveDemoState();
    renderAllUI();
  }
  showToast(nextStatus === 'approved' ? '🚀 Lore approved & published!' : 'Lore rejected.', nextStatus === 'approved');
  openAdminModal();
}

async function deleteCommunityLexicon(lexId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  if (!confirm('Permanently delete this community lexicon entry?')) return;
  if (IS_LIVE) {
    const { error } = await sb.from('community_lexicon').delete().eq('id', lexId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.communityLexicon = (state.communityLexicon || []).filter(x => x.id !== lexId);
    saveDemoState();
    renderAllUI();
  }
  showToast('🗑️ Deleted community lore.');
  openAdminModal();
}

// ============================================================================
// 18. CREATURE CARTOGRAPHY v6.5 UPGRADE ENGINE
//     (Account Deletion, Back-Button Nav, Editable Pins, Smart Coords,
//      Tactile Audio/Roar/Growl, Sighting Comments, Pro Pulse Pins, No Popup X)
// ============================================================================

const SOUND_PREFS_KEY = 'creature_cartography_v65_sound_prefs';
const LAST_VISIT_KEY = 'creature_cartography_v65_last_visit';
const ROAR_AWAY_MS = 2 * 60 * 60 * 1000; // Play eerie roar if away 2+ hours

state.comments = state.comments || [];
let userIsPro = false;
let editingSightingId = null;
let reportFormDraft = null;
let openCaseSightingId = null;
let viewHistory = ['home'];
let backExitArmedUntil = 0;
let suppressHistoryPush = false;
let realtimeCommentsChannel = null;

// --- A. AUDIO ENGINE (Tactile Clicks, Eerie Startup Roar, Growl Alerts) ---
let soundPrefs = (() => {
  try {
    const raw = localStorage.getItem(SOUND_PREFS_KEY);
    if (raw) return { clicks: true, roar: true, growl: true, ...JSON.parse(raw) };
  } catch (e) {}
  return { clicks: true, roar: true, growl: true };
})();

function saveSoundPrefs() {
  try { localStorage.setItem(SOUND_PREFS_KEY, JSON.stringify(soundPrefs)); } catch (e) {}
}

const CCAudio = (() => {
  let ctx = null;
  let roarArmed = false;

  function getCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function playClick() {
    if (!soundPrefs.clicks) return;
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.028);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    } catch (e) {}
  }

  function playSynthBeast(duration = 1.7, baseFreq = 86, endFreq = 42, vol = 0.28) {
    const c = getCtx();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      const filter = c.createBiquadFilter();
      const master = c.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      osc2.frequency.setValueAtTime(baseFreq * 0.5, now);
      osc2.frequency.exponentialRampToValueAtTime(endFreq * 0.5, now + duration);

      lfo.frequency.setValueAtTime(22, now);
      lfoGain.gain.setValueAtTime(14, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + duration);
      filter.Q.value = 3.2;

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(vol, now + 0.16);
      master.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(master);
      master.connect(c.destination);

      osc1.start(now); osc2.start(now); lfo.start(now);
      osc1.stop(now + duration + 0.05);
      osc2.stop(now + duration + 0.05);
      lfo.stop(now + duration + 0.05);
    } catch (e) {}
  }

  function playWavOrSynth(url, fallbackFn) {
    try {
      const a = new Audio(url);
      a.volume = 0.72;
      const p = a.play();
      if (p && p.catch) p.catch(() => fallbackFn());
    } catch (e) {
      fallbackFn();
    }
  }

  function playStartupRoar(force = false) {
    if (!force && !soundPrefs.roar) return;
    playWavOrSynth('sounds/roar.wav', () => playSynthBeast(1.9, 92, 40, 0.30));
  }

  function playGrowlAlert(force = false) {
    if (!force && !soundPrefs.growl) return;
    playWavOrSynth('sounds/growl.wav', () => playSynthBeast(0.85, 78, 46, 0.28));
  }

  function initAudioHooks() {
    document.addEventListener('pointerdown', (ev) => {
      if (roarArmed) {
        roarArmed = false;
        playStartupRoar(false);
      }
      const target = ev.target && ev.target.closest(
        'button, .btn, .mob-nav-btn, .map-pill, .side-nav-item, .cryptid-card, .lex-card, .tab-btn, .upvote-btn, .switch, .subcard-pill'
      );
      if (target) playClick();
    }, { passive: true });

    try {
      const now = Date.now();
      const last = parseInt(localStorage.getItem(LAST_VISIT_KEY) || '0', 10);
      localStorage.setItem(LAST_VISIT_KEY, String(now));
      if (soundPrefs.roar && (!last || (now - last) >= ROAR_AWAY_MS)) {
        roarArmed = true;
      }
    } catch (e) {}
  }

  return { playClick, playStartupRoar, playGrowlAlert, initAudioHooks };
})();

function toggleSoundPref(key) {
  soundPrefs[key] = !soundPrefs[key];
  saveSoundPrefs();
  if (key === 'clicks' && soundPrefs.clicks) CCAudio.playClick();
  openSettingsModal();
}

// --- B. ANDROID PHONE BACK-BUTTON NAVIGATION MANAGER ---
function initBackButtonNav() {
  try {
    history.replaceState({ ccApp: true, view: 'home', base: true }, '');
    history.pushState({ ccApp: true, view: 'home' }, '');
  } catch (e) {}

  window.addEventListener('popstate', () => {
    // 1. Close open modal first
    const modalOpen = document.getElementById('modalBackdrop')?.classList.contains('open');
    if (modalOpen) {
      closeModal();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }

    // 2. Step back inside drawers or close them
    const partiesOpen = document.getElementById('partiesDrawer')?.classList.contains('open');
    if (partiesOpen && activePartyChatId) {
      activePartyChatId = null;
      editingPartyMsgId = null;
      renderPartiesDrawer();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }
    const dmOpen = document.getElementById('dmDrawer')?.classList.contains('open');
    if (dmOpen && activeDmAgentId) {
      activeDmAgentId = null;
      renderDmDrawer();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }
    if (document.getElementById('drawerBackdrop')?.classList.contains('open')) {
      closeAllDrawers();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }

    // 3. Close open Leaflet pin popup or Dossier panel on Map
    if (activeView === 'map' && map && map._popup && map._popup.isOpen()) {
      map.closePopup();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }
    if (activeView === 'map' && dossierOpen) {
      dossierOpen = false;
      updateDossierVisibility();
      try { history.pushState({ ccApp: true, view: activeView }, ''); } catch (e) {}
      return;
    }

    // 4. Step back to previous in-app view
    if (viewHistory.length > 1) {
      viewHistory.pop();
      const prevView = viewHistory[viewHistory.length - 1] || 'home';
      suppressHistoryPush = true;
      switchView(prevView);
      if (prevView === 'map' && map) setTimeout(() => map.invalidateSize(), 80);
      if (prevView === 'lexicon') renderLexicon();
      if (prevView === 'logs') renderLogsView();
      if (prevView === 'reports') renderReportsView();
      suppressHistoryPush = false;
      try { history.pushState({ ccApp: true, view: prevView }, ''); } catch (e) {}
      return;
    }

    // 5. Already on Home — require double-back within 2.5s to exit
    const now = Date.now();
    if (now < backExitArmedUntil) {
      history.back();
      return;
    }
    backExitArmedUntil = now + 2500;
    showToast('Press back again to exit Creature Cartography');
    try { history.pushState({ ccApp: true, view: 'home' }, ''); } catch (e) {}
  });
}

const _origSwitchView = switchView;
switchView = function (viewName) {
  _origSwitchView(viewName);
  if (!suppressHistoryPush) {
    if (viewHistory[viewHistory.length - 1] !== viewName) {
      viewHistory.push(viewName);
      if (viewHistory.length > 25) viewHistory.shift();
    }
    try { history.pushState({ ccApp: true, view: viewName }, ''); } catch (e) {}
  }
};

function openLexiconDeclassified() {
  lexiconFilter = 'Declassified Archives';
  openLexiconView('');
}

function toggleFullscreenMode() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {
      showToast('📱 Tip: Install via Play Store / Chrome for automatic full-screen mode.');
    });
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

// --- C. IN-APP ACCOUNT DELETION ---
function openDeleteAccountModal() {
  const me = getMe();
  if (!me) { openAuthModal('signin'); return; }
  openModal(`
    <div class="modal-head" style="background:rgba(239,68,68,0.18)">
      <div>
        <div style="font-weight:850;font-size:16px;color:#fecaca">🗑️ Delete Account Permanently</div>
        <div style="font-size:12px;color:var(--text-2)">${escapeHtml(me.handle)} &bull; This action cannot be undone</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="danger-zone-box">
        <div style="font-size:13px;font-weight:800;color:#fca5a5">All of your cloud data will be permanently erased:</div>
        <ul style="padding-left:18px;font-size:12px;color:var(--text-1);line-height:1.5">
          <li>Your Field Agent profile, login credentials, avatar, ranks &amp; titles</li>
          <li>Your submitted map sighting reports, comments &amp; upvotes</li>
          <li>Your private Field Journal logs, photos, hunting party memberships &amp; DMs</li>
        </ul>
      </div>
      <form onsubmit="confirmDeleteMyAccount(event)" style="display:flex;flex-direction:column;gap:10px">
        <div class="field">
          <label>Type <code>DELETE</code> below to confirm permanent removal</label>
          <input class="input" id="deleteConfirmInput" required autocomplete="off" placeholder="Type DELETE" />
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button type="button" class="btn" onclick="openSettingsModal()">Cancel</button>
          <button type="submit" class="btn btn-danger" style="color:#fff;background:linear-gradient(135deg,#dc2626,#991b1b)">Permanently Delete Account</button>
        </div>
      </form>
    </div>
  `);
}

async function confirmDeleteMyAccount(e) {
  e.preventDefault();
  const val = (document.getElementById('deleteConfirmInput')?.value || '').trim().toUpperCase();
  if (val !== 'DELETE') { showToast('❌ Type DELETE in all caps to confirm.'); return; }

  if (IS_LIVE) {
    const { error } = await sb.rpc('delete_my_account');
    if (error) {
      showToast('❌ Could not delete account: ' + error.message + ' (Run latest supabase-schema.sql first).');
      return;
    }
    await sb.auth.signOut().catch(() => {});
    state.currentUserId = null;
    state.logs = [];
    state.dms = {};
    closeModal();
    goHome();
    renderAllUI();
    showToast('✅ Your account and all associated data have been permanently deleted.', true);
  } else {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ARCHIVAL_UPVOTES_KEY);
    closeModal();
    loadDemoState();
    renderAllUI();
    showToast('✅ Demo account data reset.', true);
  }
}

// --- D. PRO STATUS, COMMENTS & PULSE SYNC ---
function canUserUseProPulse() {
  const me = getMe();
  return Boolean(userIsPro || (me && me.isAdmin));
}

function isSightingProPulsing(s) {
  if (!s || s.isArchival || !s.pulseUntil) return false;
  const ts = new Date(s.pulseUntil).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

function getCommentsForSighting(sightingId) {
  return (state.comments || []).filter(c => c.sightingId === sightingId);
}

const _origRenderAllUI = renderAllUI;
renderAllUI = function () {
  _origRenderAllUI();
  if (openCaseSightingId && document.getElementById('modalBackdrop')?.classList.contains('open')) {
    const stillExists = getSightingById(openCaseSightingId);
    if (stillExists) openSightingCaseModal(openCaseSightingId, false);
    else closeModal();
  }
};

// (v6.6: pulse_until, evidence_type, comments, party_checklist & quota unified inside primary refreshFromSupabase & setupRealtime)

// --- E. SIGHTING COMMENTS ACTIONS ---
async function submitSightingComment(e, sightingId) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const input = document.getElementById('sightingCommentInput');
  const body = (input?.value || '').trim();
  if (!body) return;
  const s = getSightingById(sightingId);
  if (!s) return;

  if (IS_LIVE) {
    const row = {
      agent_id: state.currentUserId,
      body,
      sighting_id: s.isArchival ? null : s.id,
      archival_sighting_id: s.isArchival ? s.id : null
    };
    const { error } = await sb.from('sighting_comments').insert(row);
    if (error) {
      if (/rate limit/i.test(String(error.message || ''))) showToast('⏳ ' + error.message);
      else showToast('⚠️ ' + (error.message || 'Run the latest supabase-schema.sql in Supabase to enable comments.'));
      return;
    }
    if (input) input.value = '';
    await refreshFromSupabase();
  } else {
    state.comments = state.comments || [];
    state.comments.push({
      id: 'cm_' + Date.now(),
      sightingId: s.id,
      agentId: state.currentUserId,
      body,
      time: nowTime(),
      date: todayIso()
    });
    saveDemoState();
    if (input) input.value = '';
    openSightingCaseModal(sightingId, true);
  }
  showToast('💬 Comment posted!');
}

async function deleteSightingComment(commentId, sightingId) {
  if (!requireSignedInActive()) return;
  if (!confirm('Delete this comment?')) return;
  if (IS_LIVE) {
    const { error } = await sb.from('sighting_comments').delete().eq('id', commentId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    state.comments = (state.comments || []).filter(c => c.id !== commentId);
    saveDemoState();
    openSightingCaseModal(sightingId, true);
  }
  showToast('🗑️ Comment removed.');
}

// --- F. MAP PINS (PRO PULSE VS BASIC STATIC + NO BROKEN POPUP X + EDIT & COMMENTS) ---
buildSightingPopupHTML = function (s) {
  const agent = getAgent(s.agentId);
  const me = getMe();
  const upvoted = isSightingUpvoted(s);
  const color = getSightingColor(s);
  const label = getSightingCategoryLabel(s);
  const canEditOrDelete = !s.isArchival && me && (me.isAdmin || me.id === s.agentId);
  const eraClass = s.isArchival ? (s.era === 'Historical' ? 'historical' : 'modern') : 'live';
  const eraLabel = s.isArchival ? (s.era || 'Archive') : 'Live Report';
  const visualSrc = getSightingVisualSrc(s);
  const fallbackSrc = getFallbackPlateUri(s);
  const commentCount = getCommentsForSighting(s.id).length;
  const isPulsing = isSightingProPulsing(s);

  return `
    <div class="cc-popup-card">
      <div class="cc-popup-hero">
        <img src="${escapeAttr(visualSrc)}" alt="${escapeAttr(s.title)}" onerror="this.onerror=null;this.src='${escapeAttr(fallbackSrc)}'" />
        <div class="cc-popup-hero-overlay">
          <div class="cc-popup-badges">
            <span class="cc-popup-cat-pill" style="--cat-color:${color}">${escapeHtml(label)}</span>
            <span class="era-badge ${eraClass}">${escapeHtml(eraLabel)}</span>
            ${isPulsing ? `<span class="pro-pulse-badge">✦ PRO PULSE</span>` : ''}
            ${s.isHidden ? `<span class="hidden-pin-badge">AUTO-HIDDEN</span>` : ''}
          </div>
          <div style="font-size:10px;color:#e2e8f0;font-weight:700;text-shadow:0 1px 4px #000">
            ${s.caseCode ? `Case ${escapeHtml(s.caseCode)} &bull; ` : ''}${escapeHtml(s.date)} &bull; Tap map to close
          </div>
        </div>
      </div>
      <div class="cc-popup-body">
        <div class="cc-popup-title">${escapeHtml(s.title)}</div>
        <div class="cc-popup-meta">
          <span>📍 ${escapeHtml(s.location)}</span>
          <span>&bull; ${Number(s.lat).toFixed(3)}, ${Number(s.lng).toFixed(3)}</span>
        </div>
        <p class="cc-popup-desc">${escapeHtml(s.desc)}</p>
        <div class="cc-popup-reporter">
          ${s.isArchival
            ? `Registry: <strong style="color:#cbd5e1">Global Field Archives</strong> &bull; ${escapeHtml(s.evidenceType || 'Archival Plate')}`
            : `Logged by <span class="agent-link" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</span> ${renderProInlineBadge(agent)} <span style="color:#f59e0b;font-weight:700">&bull; ${getEquippedTitleName(agent.id)}</span>`
          }
        </div>
        <div class="popup-actions">
          <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}')">▲ ${s.upvotes}</button>
          <button class="btn btn-xs btn-primary" onclick="openSightingCaseModal('${s.id}', true)">💬 ${commentCount}</button>
          <button class="btn btn-xs" onclick="openSightingCaseModal('${s.id}')">📖 Case</button>
          ${canEditOrDelete ? `<button class="btn btn-xs btn-gold" onclick="openEditSightingModal('${s.id}')">✏️ Edit</button>` : ''}
          ${(!s.isArchival && (!me || agent.id !== me.id)) ? `<button class="btn btn-xs btn-primary" onclick="openDmWith('${agent.id}')">DM</button>` : ''}
          <button class="btn btn-xs btn-danger" title="Report pin" onclick="openPinReportModal('${s.id}')">🚩</button>
          ${canEditOrDelete ? `<button class="btn btn-xs btn-danger" onclick="deleteSighting('${s.id}')">🗑️</button>` : ''}
        </div>
      </div>
    </div>
  `;
};

renderMapMarkers = function (fitBounds = false) {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();
  partyMarkersLayer.clearLayers();
  const focusLatLngs = [];
  const markerBatch = [];
  const sightingsList = getAllSightings(showArchival);

  sightingsList.forEach(s => {
    const isUncat = s.category === 'uncatalogued';
    if (isUncat && !showUncatalogued && currentCategory !== 'uncatalogued') return;

    let isMatch = currentCategory === 'all' || s.category === currentCategory;
    if (isMatch && currentCategory === 'spirits' && activeSubCardId) {
      isMatch = s.subType === activeSubCardId;
    }
    if (!isMatch && filterMode === 'isolate') return;

    // Only Pro members' newly posted pins (active pulse_until) pulse! Basic pins appear static.
    const isProPulsing = isMatch && isSightingProPulsing(s);

    let icon;
    if (isUncat) {
      icon = L.divIcon({
        className: '',
        html: `<div class="cc-pin-uncat ${isProPulsing ? 'pro-pulse' : ''}" style="opacity:${isMatch ? 1 : 0.28}"><span>?</span></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
    } else {
      const pinColor = getSightingColor(s);
      const cls = isMatch ? (isProPulsing ? 'cc-pin pro-pulse' : 'cc-pin') : 'cc-pin dimmed';
      icon = L.divIcon({
        className: '',
        html: `<div class="${cls}" style="--pin-color:${pinColor}"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
    }
    const marker = L.marker([s.lat, s.lng], { icon });
    marker.bindPopup(() => buildSightingPopupHTML(getSightingById(s.id) || s), {
      maxWidth: 320, minWidth: 270, closeButton: false
    });
    marker._sightingId = s.id;
    markerBatch.push(marker);
    if (isMatch) focusLatLngs.push([s.lat, s.lng]);
  });

  if (typeof markersLayer.addLayers === 'function') {
    markersLayer.addLayers(markerBatch);
  } else {
    markerBatch.forEach(m => m.addTo(markersLayer));
  }

  if (showPartyPins) {
    state.parties.forEach(p => {
      const icon = L.divIcon({ className: '', html: `<div class="cc-pin-party">🧭</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      const m = L.marker([p.lat, p.lng], { icon }).addTo(partyMarkersLayer);
      m.bindPopup(`
        <div class="cc-popup-card">
          <div class="cc-popup-body">
            <div style="font-size:10px;font-weight:800;color:#4ade80;text-transform:uppercase">Hunting Party ${p.inviteOnly ? '• 🔒 Invite Only' : '• 🌐 Public'}</div>
            <div class="cc-popup-title">${escapeHtml(p.name)}</div>
            <div class="cc-popup-meta">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents</div>
            <p class="cc-popup-desc">${escapeHtml(p.pinnedTopic || p.desc)}</p>
            <div class="popup-actions">
              <button class="btn btn-sm btn-primary" onclick="openPartiesDrawer('${p.id}')">Open Party Thread</button>
            </div>
          </div>
        </div>
      `, { maxWidth: 300, closeButton: false });
    });
  }

  if (fitBounds && focusLatLngs.length > 0) {
    map.fitBounds(L.latLngBounds(focusLatLngs), { padding: [55, 55], maxZoom: 7 });
  }
};

// --- G. SMART COORDINATE PARSER, GPS & EDITABLE SIGHTING REPORT FORM ---
function parseCoordinatesText(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return null;

  // 1. DMS format: 34°33'55.1"N 83°32'42.0"W
  const dmsRegex = /(\d{1,3})[°\s]+(\d{1,2})['\s]+(\d{1,2}(?:\.\d+)?)["\s]*([NSns])[\s,]+(\d{1,3})[°\s]+(\d{1,2})['\s]+(\d{1,2}(?:\.\d+)?)["\s]*([EWew])/;
  const dms = txt.match(dmsRegex);
  if (dms) {
    let lat = parseFloat(dms[1]) + parseFloat(dms[2]) / 60 + parseFloat(dms[3]) / 3600;
    let lng = parseFloat(dms[5]) + parseFloat(dms[6]) / 60 + parseFloat(dms[7]) / 3600;
    if (dms[4].toUpperCase() === 'S') lat = -lat;
    if (dms[8].toUpperCase() === 'W') lng = -lng;
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), swapped: false };
  }

  // 2. Google Maps URL patterns (@lat,lng or ?q=lat,lng or !3dlat!4dlng)
  const gmaps = txt.match(/(?:@|[?&](?:q|ll)=)(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/)
    || txt.match(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (gmaps) {
    const lat = parseFloat(gmaps[1]);
    const lng = parseFloat(gmaps[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), swapped: false };
    }
  }

  // 3. Plain decimal pair ("34.565, -83.545")
  const nums = txt.match(/-?\d{1,3}(?:\.\d+)?/g);
  if (nums && nums.length >= 2) {
    let a = parseFloat(nums[0]);
    let b = parseFloat(nums[1]);
    let swapped = false;
    if (Math.abs(a) > 90 && Math.abs(b) <= 90) {
      const tmp = a; a = b; b = tmp; swapped = true;
    }
    if (a >= -90 && a <= 90 && b >= -180 && b <= 180) {
      return { lat: Number(a.toFixed(5)), lng: Number(b.toFixed(5)), swapped };
    }
  }
  return null;
}

function handleQuickPasteCoords(val) {
  const parsed = parseCoordinatesText(val);
  if (!parsed) return;
  const latInp = document.getElementById('repLat');
  const lngInp = document.getElementById('repLng');
  if (latInp) latInp.value = parsed.lat;
  if (lngInp) lngInp.value = parsed.lng;
  if (parsed.swapped) showToast('🔄 Auto-swapped reversed Longitude/Latitude so your pin lands accurately!');
  validateReportCoordsLive();
}

function flipReportLngNegative() {
  const lngInp = document.getElementById('repLng');
  if (!lngInp) return;
  const v = parseFloat(lngInp.value);
  if (Number.isFinite(v) && v > 0) {
    lngInp.value = (-v).toFixed(5);
    validateReportCoordsLive();
    showToast('✅ Flipped longitude to Western Hemisphere (-).');
  }
}

function validateReportCoordsLive() {
  const box = document.getElementById('coordWarnSlot');
  if (!box) return;
  const lat = parseFloat(document.getElementById('repLat')?.value);
  const lng = parseFloat(document.getElementById('repLng')?.value);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    box.innerHTML = `<div class="coord-warn-box">⚠️ Enter valid decimal Latitude (-90 to 90) and Longitude (-180 to 180).</div>`;
    return;
  }
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    box.innerHTML = `<div class="coord-warn-box">❌ Out of range! Latitude must be -90..90 and Longitude -180..180.</div>`;
    return;
  }
  if (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01) {
    box.innerHTML = `<div class="coord-warn-box">🌊 0, 0 is in the middle of the Atlantic Ocean! Tap "Use My GPS" or "Pick on Map".</div>`;
    return;
  }
  if (lat >= 24 && lat <= 50 && lng >= 65 && lng <= 130) {
    box.innerHTML = `
      <div class="coord-warn-box">
        <span>⚠️ Positive longitude (+${lng}) lands in Asia! US/North America longitudes need a minus sign (-${lng}).</span>
        <button type="button" class="btn btn-xs btn-gold" onclick="flipReportLngNegative()">Flip to -${lng}</button>
      </div>
    `;
    return;
  }
  box.innerHTML = `<div class="coord-status-line"><span>✅ Valid coordinates: <strong>${lat.toFixed(4)}, ${lng.toFixed(4)}</strong></span></div>`;
}

function useCurrentGpsForReport() {
  if (!navigator.geolocation) { showToast('❌ GPS not available on this device.'); return; }
  showToast('📡 Locking onto your GPS coordinates...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const latInp = document.getElementById('repLat');
      const lngInp = document.getElementById('repLng');
      if (latInp) latInp.value = pos.coords.latitude.toFixed(5);
      if (lngInp) lngInp.value = pos.coords.longitude.toFixed(5);
      validateReportCoordsLive();
      showToast('✅ GPS coordinates locked in!', true);
    },
    (err) => showToast('❌ GPS error: ' + (err.message || 'Permission denied')),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function captureReportFormDraft() {
  return {
    editingSightingId,
    title: document.getElementById('repTitle')?.value || '',
    category: document.getElementById('repCategory')?.value || 'mothman',
    subType: document.getElementById('repSubType')?.value || 'ghosts',
    uncatName: document.getElementById('repUncatName')?.value || '',
    location: document.getElementById('repLocation')?.value || '',
    date: document.getElementById('repDate')?.value || todayIso(),
    desc: document.getElementById('repDesc')?.value || '',
    imgUrl: document.getElementById('repImgUrl')?.value || '',
    proPulse: Boolean(document.getElementById('repProPulse')?.checked)
  };
}

function openEditSightingModal(sightingId) {
  if (!requireSignedInActive()) return;
  const s = getSightingById(sightingId);
  if (!s || s.isArchival) { showToast('Archival records cannot be edited directly.'); return; }
  const me = getMe();
  if (!me || (!me.isAdmin && me.id !== s.agentId)) { showToast('⛔ You can only edit your own sightings.'); return; }

  editingSightingId = s.id;
  reportFormDraft = {
    editingSightingId: s.id,
    title: s.title,
    category: s.category,
    subType: s.subType || 'ghosts',
    uncatName: s.uncatName || '',
    location: s.location,
    date: s.date || todayIso(),
    desc: s.desc || '',
    imgUrl: (s.imageUrl && !s.imageUrl.startsWith('data:')) ? s.imageUrl : '',
    proPulse: isSightingProPulsing(s)
  };
  pendingReportImageDataUrl = (s.imageUrl && s.imageUrl.startsWith('data:')) ? s.imageUrl : '';
  openReportModal(s.lat, s.lng, true);
}

openReportModal = function (prefillLat = 34.565, prefillLng = -83.545, preserveDraft = false) {
  if (!requireSignedInActive()) return;
  if (!preserveDraft) {
    editingSightingId = null;
    reportFormDraft = null;
    pendingReportImageDataUrl = '';
  }
  const d = reportFormDraft || {};
  const isEditing = Boolean(editingSightingId);
  const canPulse = canUserUseProPulse();
  const selCat = d.category || 'mothman';

  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:800;font-size:16px">${isEditing ? '✏️ Edit Sighting Report' : '📍 Report New Sighting'}</div>
        <div style="font-size:12px;color:var(--text-2)">${isEditing ? 'Update coordinates, details, or photo without losing upvotes & comments' : 'Publishes a public pin on the atlas (never pin private homes or trespass)'}</div>
      </div>
      <button class="btn btn-sm" onclick="editingSightingId=null;reportFormDraft=null;closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <form onsubmit="submitSighting(event)" style="display:flex;flex-direction:column;gap:11px">
        <div class="field"><label>Title</label><input class="input" id="repTitle" required value="${escapeAttr(d.title || '')}" placeholder="e.g., Red-Eyed Silhouette Over Bridge" /></div>
        <div class="grid-2">
          <div class="field"><label>Category</label><select class="select" id="repCategory" onchange="handleReportCategoryChange(this.value)">${CATEGORIES.map(c => `<option value="${c.id}" ${selCat === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}<option value="uncatalogued" ${selCat === 'uncatalogued' ? 'selected' : ''}>? Uncatalogued Cryptid</option></select></div>
          <div class="field"><label>Date</label><input class="input" id="repDate" type="date" value="${escapeAttr(d.date || todayIso())}" required /></div>
        </div>
        <div class="field" id="subTypeWrap" style="display:${selCat === 'spirits' ? 'flex' : 'none'}">
          <label>Metaphysical Sub-Card</label>
          <select class="select" id="repSubType">
            <option value="ghosts" ${d.subType === 'ghosts' ? 'selected' : ''}>Ghosts &amp; Apparitions</option>
            <option value="demons" ${d.subType === 'demons' ? 'selected' : ''}>Demons &amp; Malevolent Entities</option>
            <option value="angels" ${d.subType === 'angels' ? 'selected' : ''}>Angels &amp; Radiant Entities</option>
          </select>
        </div>
        <div class="field" id="uncatNameWrap" style="display:${selCat === 'uncatalogued' ? 'flex' : 'none'}"><label>Uncatalogued Cryptid Name</label><input class="input" id="repUncatName" value="${escapeAttr(d.uncatName || '')}" placeholder="e.g., Wampus Cat, Skinwalker" /></div>
        <div class="field"><label>General Public Location Name (No Street Addresses)</label><input class="input" id="repLocation" required value="${escapeAttr(d.location || '')}" placeholder="e.g., Tallulah Gorge Rim, GA" /></div>

        <div class="coord-helper-box">
          <div class="field">
            <label>Quick Paste Coordinates (Google Maps, Decimal, or DMS)</label>
            <input class="input" id="repQuickCoords" placeholder="Paste e.g. 34.5653, -83.5450 or 34°33'55&quot;N 83°32'42&quot;W" oninput="handleQuickPasteCoords(this.value)" />
          </div>
          <div class="grid-2">
            <div class="field"><label>Latitude (-90 to 90)</label><input class="input" id="repLat" type="number" step="any" min="-90" max="90" value="${prefillLat}" oninput="validateReportCoordsLive()" required /></div>
            <div class="field"><label>Longitude (-180 to 180)</label><input class="input" id="repLng" type="number" step="any" min="-180" max="180" value="${prefillLng}" oninput="validateReportCoordsLive()" required /></div>
          </div>
          <div id="coordWarnSlot"></div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm" style="flex:1" onclick="pickCoordsForReport()">🗺️ Pick on Map</button>
            <button type="button" class="btn btn-sm btn-primary" style="flex:1" onclick="useCurrentGpsForReport()">📡 Use My GPS</button>
          </div>
        </div>

        <div class="switch-row" style="${canPulse ? 'border-color:rgba(245,158,11,0.5)' : 'opacity:0.78'}">
          <div>
            <div style="font-size:12.5px;font-weight:800;color:${canPulse ? '#fde68a' : 'var(--text-1)'}">✦ Pro Pin Pulse (24 Hours) ${canPulse ? '' : '<span class="pro-pulse-badge">PRO</span>'}</div>
            <div style="font-size:11px;color:var(--text-2)">${canPulse ? 'Make this new pin pulse on the global map for 24 hours after posting.' : 'Basic reports appear cleanly on the map immediately. Upgrade to Pro for pulsing alerts.'}</div>
          </div>
          <input type="checkbox" id="repProPulse" ${canPulse && (d.proPulse !== false) ? 'checked' : ''} ${canPulse ? '' : 'disabled'} style="width:20px;height:20px;accent-color:var(--gold)" />
        </div>

        <div class="grid-2">
          <div class="field"><label>Upload Photo (Optional)</label><input class="input" id="repImgFile" type="file" accept="image/*" onchange="handleReportImageFile(this)" style="padding:7px" /></div>
          <div class="field"><label>Or Paste Image URL</label><input class="input" id="repImgUrl" type="url" value="${escapeAttr(d.imgUrl || '')}" placeholder="https://..." /></div>
        </div>
        <div class="img-preview-box ${pendingReportImageDataUrl ? 'show' : ''}" id="repImgPreviewBox">
          <img id="repImgPreview" src="${escapeAttr(pendingReportImageDataUrl || '')}" alt="Evidence preview" />
          <button type="button" class="btn btn-xs btn-danger" style="align-self:flex-end" onclick="clearPendingReportImage()">Remove Photo</button>
        </div>
        <div class="field"><label>Details &amp; Evidence</label><textarea class="textarea" id="repDesc" required placeholder="Describe what you witnessed, duration, lighting, audio, or readings...">${escapeHtml(d.desc || '')}</textarea></div>
        <div style="font-size:11px;color:var(--text-2);line-height:1.4">By submitting, you confirm this pin obeys our <button type="button" class="link-btn" onclick="openTermsModal()">Terms of Use</button>.</div>
        <button type="submit" class="btn btn-primary">${isEditing ? 'Save Pin Changes' : 'Publish Sighting to Live Map'}</button>
      </form>
    </div>
  `);
  validateReportCoordsLive();
};

pickCoordsForReport = function () {
  reportFormDraft = captureReportFormDraft();
  closeModal();
  openMapView('all');
  startMapPick((lat, lng) => openReportModal(lat, lng, true));
};

submitSighting = async function (e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const cat = document.getElementById('repCategory').value;
  const subType = cat === 'spirits' ? document.getElementById('repSubType').value : null;
  const lat = parseFloat(document.getElementById('repLat').value);
  const lng = parseFloat(document.getElementById('repLng').value);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    showToast('❌ Invalid coordinates. Latitude must be -90..90 and Longitude -180..180.');
    return;
  }
  const title = document.getElementById('repTitle').value.trim();
  const location = document.getElementById('repLocation').value.trim();
  const date = document.getElementById('repDate').value;
  const desc = document.getElementById('repDesc').value.trim();
  const uncatName = cat === 'uncatalogued' ? (document.getElementById('repUncatName').value.trim() || 'Unknown Anomaly') : null;
  const imageUrl = pendingReportImageDataUrl || (document.getElementById('repImgUrl').value.trim() || null);
  const wantsPulse = Boolean(document.getElementById('repProPulse')?.checked && canUserUseProPulse());
  const pulseUntil = wantsPulse ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null;
  const isEditing = Boolean(editingSightingId);

  if (IS_LIVE) {
    const payload = {
      category: cat, sub_type: subType, uncat_name: uncatName,
      title, location, lat, lng, sighting_date: date, description: desc,
      image_url: imageUrl, pulse_until: pulseUntil
    };
    let error;
    if (isEditing) {
      ({ error } = await sb.from('sightings').update(payload).eq('id', editingSightingId));
    } else {
      ({ error } = await sb.from('sightings').insert({ ...payload, agent_id: state.currentUserId }));
    }
    if (error && String(error.message || '').includes('pulse_until')) {
      delete payload.pulse_until;
      if (isEditing) ({ error } = await sb.from('sightings').update(payload).eq('id', editingSightingId));
      else ({ error } = await sb.from('sightings').insert({ ...payload, agent_id: state.currentUserId }));
    }
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    if (isEditing) {
      const idx = state.sightings.findIndex(x => x.id === editingSightingId);
      if (idx >= 0) {
        state.sightings[idx] = {
          ...state.sightings[idx],
          category: cat, subType, uncatName, title, location, lat, lng,
          date, desc, imageUrl: imageUrl || '', pulseUntil
        };
      }
    } else {
      state.sightings.push({
        id: 's_' + Date.now(), isArchival: false, era: 'Live',
        category: cat, subType, uncatName, title, location, lat, lng,
        date, agentId: state.currentUserId, upvotes: 1, desc,
        imageUrl: imageUrl || '', pulseUntil
      });
    }
    saveDemoState();
  }

  editingSightingId = null;
  reportFormDraft = null;
  pendingReportImageDataUrl = '';
  closeModal();
  showToast(isEditing ? `✏️ Updated "${title}"!` : `📍 Published "${title}" to the live map!`, true);
  checkProgressionUnlocks();
  renderAllUI();
  openMapView(cat, { lat, lng, zoom: 9 }, subType);
};

// --- H. FULL CASE MODAL WITH LIVE COMMENTS + EDIT BUTTON ---
openSightingCaseModal = function (sightingId, scrollToComments = false) {
  const s = getSightingById(sightingId);
  if (!s) return;
  openCaseSightingId = sightingId;
  const agent = getAgent(s.agentId);
  const me = getMe();
  const upvoted = isSightingUpvoted(s);
  const color = getSightingColor(s);
  const label = getSightingCategoryLabel(s);
  const visualSrc = getSightingVisualSrc(s);
  const fallbackSrc = getFallbackPlateUri(s);
  const canEdit = !s.isArchival && me && (me.isAdmin || me.id === s.agentId);
  const comments = getCommentsForSighting(s.id);
  const triTarget = s.category === 'uncatalogued' && s.uncatName
    ? `uncat:${s.uncatName}`
    : (s.subType ? `${s.category}:${s.subType}` : s.category);

  openModal(`
    <div class="modal-head" style="border-top:3px solid ${color}">
      <div style="min-width:0">
        <div style="font-size:11px;font-weight:800;color:${color};text-transform:uppercase">${escapeHtml(label)} &bull; ${escapeHtml(s.caseCode || (s.isArchival ? 'ARCHIVAL RECORD' : 'LIVE REPORT'))}</div>
        <div style="font-weight:850;font-size:16px">${escapeHtml(s.title)}</div>
      </div>
      <button class="btn btn-sm" onclick="openCaseSightingId=null;closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="case-hero">
        <img src="${escapeAttr(visualSrc)}" alt="${escapeAttr(s.title)}" onerror="this.onerror=null;this.src='${escapeAttr(fallbackSrc)}'" />
      </div>
      ${s.imageCaption ? `<div class="case-caption">📷 ${escapeHtml(s.imageCaption)}</div>` : ''}
      <div class="stat-bars">
        <div class="mini-stat"><div class="mini-stat-lbl">Location &amp; Coordinates</div><div class="mini-stat-val" style="font-size:12.5px">📍 ${escapeHtml(s.location)}<br><span style="color:var(--text-2);font-weight:600">${Number(s.lat).toFixed(4)}, ${Number(s.lng).toFixed(4)}</span></div></div>
        <div class="mini-stat"><div class="mini-stat-lbl">Date &amp; Evidence Type</div><div class="mini-stat-val" style="font-size:12.5px">${escapeHtml(s.date)}<br><span style="color:var(--text-2);font-weight:600">${escapeHtml(s.evidenceType || 'Field Observation')}</span></div></div>
      </div>
      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">Full Case Description &amp; Historical Account</div>
        <div class="lore-box">${escapeHtml(s.desc)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="upvote-btn ${upvoted ? 'upvoted' : ''}" onclick="toggleUpvote('${s.id}')">▲ Corroborate (${s.upvotes})</button>
        <button class="btn btn-sm btn-primary" onclick="openCaseSightingId=null;closeModal();flyToSighting('${s.id}')">🗺️ Pin on Map</button>
        ${canEdit ? `<button class="btn btn-sm btn-gold" onclick="openCaseSightingId=null;openEditSightingModal('${s.id}')">✏️ Edit Pin</button>` : ''}
        <button class="btn btn-sm btn-gold" onclick="openTriangulateModal(null, '${escapeAttr(triTarget)}')">🎯 Triangulate</button>
        <button class="btn btn-sm btn-danger" onclick="openPinReportModal('${s.id}')">🚩 Report</button>
        ${!s.isArchival ? `<button class="btn btn-sm" onclick="openAgentProfile('${agent.id}')">${escapeHtml(agent.handle)}</button>` : ''}
      </div>

      <div class="comments-section" id="caseCommentsSection">
        <div class="mini-stat-lbl">💬 Field Comments &amp; Discussion (${comments.length})</div>
        <div class="comments-list">
          ${comments.length === 0 ? `<div style="font-size:12px;color:var(--text-2);padding:6px 0">No comments yet. Share observations, corroborating details, or questions below.</div>` : comments.map(c => {
            const author = getAgent(c.agentId);
            const canDel = me && (me.isAdmin || me.id === c.agentId);
            return `
              <div class="comment-item">
                <div class="comment-item-head">
                  <div class="comment-item-author">
                    ${renderAvatarHtml(author, 20)}
                    <span class="agent-link" onclick="openAgentProfile('${author.id}')">${escapeHtml(author.handle)}</span> ${renderProInlineBadge(author)}
                    <span style="color:var(--text-2)">• ${escapeHtml(c.date)} ${escapeHtml(c.time)}</span>
                  </div>
                  ${canDel ? `<button class="btn btn-xs btn-danger" onclick="deleteSightingComment('${c.id}','${s.id}')">🗑️</button>` : ''}
                </div>
                <div class="comment-item-body">${escapeHtml(c.body)}</div>
              </div>
            `;
          }).join('')}
        </div>
        <form class="comment-form" onsubmit="submitSightingComment(event, '${s.id}')">
          <input class="input" id="sightingCommentInput" placeholder="Add a field comment or corroboration..." required />
          <button type="submit" class="btn btn-sm btn-primary">Post</button>
        </form>
      </div>
    </div>
  `);

  if (scrollToComments) {
    setTimeout(() => document.getElementById('caseCommentsSection')?.scrollIntoView({ behavior: 'smooth' }), 80);
  }
};

const _origCloseModal = closeModal;
closeModal = function () {
  openCaseSightingId = null;
  _origCloseModal();
};

const _origRenderReportsView = renderReportsView;
renderReportsView = function () {
  _origRenderReportsView();
  const gridEl = document.getElementById('reportsListGrid');
  if (!gridEl) return;
  const me = getMe();
  gridEl.querySelectorAll('.record-card').forEach(card => {
    const pinBtn = card.querySelector('button[onclick^="flyToSighting"]');
    if (!pinBtn) return;
    const match = pinBtn.getAttribute('onclick').match(/flyToSighting\('([^']+)'\)/);
    if (!match) return;
    const s = getSightingById(match[1]);
    if (!s) return;
    const actions = card.querySelector('.record-card-actions');
    if (!actions) return;
    const cCount = getCommentsForSighting(s.id).length;
    const commentBtn = document.createElement('button');
    commentBtn.className = 'btn btn-xs';
    commentBtn.textContent = `💬 ${cCount}`;
    commentBtn.onclick = () => openSightingCaseModal(s.id, true);
    actions.insertBefore(commentBtn, actions.children[2] || null);
    if (!s.isArchival && me && (me.isAdmin || me.id === s.agentId)) {
      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-xs btn-gold';
      editBtn.textContent = '✏️ Edit';
      editBtn.onclick = () => openEditSightingModal(s.id);
      actions.insertBefore(editBtn, actions.children[3] || null);
    }
  });
};

// --- I. UPGRADED SETTINGS MODAL (AUDIO, FULLSCREEN, DELETE ACCOUNT) ---
openSettingsModal = function () {
  const me = getMe();
  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:850;font-size:16px">⚙️ App Settings &amp; Preferences</div>
        <div style="font-size:12px;color:var(--text-2)">Account, sound effects, fullscreen, alerts &amp; deletion</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      ${me ? `
        <div class="side-profile-card" onclick="openEditProfileModal()">
          ${renderAvatarHtml(me, 44)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:800;font-size:14px">${escapeHtml(me.name)} (${escapeHtml(me.handle)})</div>
            <div style="font-size:11.5px;color:#7dd3fc">Tap to change your Themed Profile Picture, Name &amp; Gear →</div>
          </div>
        </div>
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Private Field Dossier</div><div style="font-size:11px;color:var(--text-2)">Require approval before others view your profile</div></div>
          <div class="switch ${me.isPrivate ? 'on' : ''}" onclick="toggleMyPrivacy();openSettingsModal()"></div>
        </div>
      ` : `<button class="btn btn-gold" onclick="openAuthModal('signin')">🔐 Sign In or Create Field Account</button>`}

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🔊 Tactile Button Clicks</div><div style="font-size:11px;color:var(--text-2)">Subtle mechanical click feedback on taps</div></div>
        <div class="switch ${soundPrefs.clicks ? 'on' : ''}" onclick="toggleSoundPref('clicks')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🦖 Eerie Startup Roar</div><div style="font-size:11px;color:var(--text-2)">Plays eerie roar when returning after 2+ hours</div></div>
        <div class="switch ${soundPrefs.roar ? 'on' : ''}" onclick="toggleSoundPref('roar')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🐺 Growl Notification Alerts</div><div style="font-size:11px;color:var(--text-2)">Play beast growl on live incoming alerts</div></div>
        <div class="switch ${soundPrefs.growl ? 'on' : ''}" onclick="toggleSoundPref('growl')"></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" style="flex:1" onclick="CCAudio.playStartupRoar(true)">🔊 Test Roar</button>
        <button class="btn btn-sm" style="flex:1" onclick="CCAudio.playGrowlAlert(true)">🐺 Test Growl</button>
        <button class="btn btn-sm" style="flex:1" onclick="toggleFullscreenMode()">⛶ Fullscreen</button>
      </div>

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">📍 Sighting Notifications</div><div style="font-size:11px;color:var(--text-2)">Live alerts for new map pins</div></div>
        <div class="switch ${notifPrefs.sightings ? 'on' : ''}" onclick="toggleNotifPref('sightings');openSettingsModal()"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🧭 Hunting Party Alerts</div><div style="font-size:11px;color:var(--text-2)">Squad messages &amp; triangulated target zones</div></div>
        <div class="switch ${notifPrefs.parties ? 'on' : ''}" onclick="toggleNotifPref('parties');openSettingsModal()"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">💬 Direct Message Alerts</div><div style="font-size:11px;color:var(--text-2)">Incoming 1-on-1 agent messages</div></div>
        <div class="switch ${notifPrefs.dms ? 'on' : ''}" onclick="toggleNotifPref('dms');openSettingsModal()"></div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" style="flex:1" onclick="openTutorialModal(0)">🎓 Replay Tutorial</button>
        <button class="btn" style="flex:1" onclick="openHelpHubModal('guide')">❓ Help &amp; Bugs</button>
      </div>
      <button class="btn" onclick="openTermsModal()">⚖️ Terms of Use, Copyright &amp; Anti-Doxxing Policy</button>

      ${me ? `
        <div class="danger-zone-box">
          <div style="font-size:12px;font-weight:800;color:#fca5a5">⚠️ Account Controls</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${IS_LIVE ? `<button class="btn btn-sm" style="flex:1" onclick="signOutLive()">Sign Out</button>` : ''}
            <button class="btn btn-sm btn-danger" style="flex:1" onclick="openDeleteAccountModal()">🗑️ Delete My Account</button>
          </div>
        </div>
      ` : ''}
    </div>
  `);
};

// --- J. FOREGROUND GROWL ON NOTIFICATIONS + FRIENDLY RATE-LIMIT MESSAGE ---
const _origPushAlert = pushAlertNotification;
pushAlertNotification = function (kind, title, body, url = '/?view=map') {
  if (kind !== 'system' || title.includes('Test')) CCAudio.playGrowlAlert(false);
  _origPushAlert(kind, title, body, url);
};

const _origHandleAuthSubmit = handleAuthSubmit;
handleAuthSubmit = async function (e, mode) {
  e.preventDefault();
  if (mode === 'signup') {
    const origToast = showToast;
    showToast = (msg, isGold) => {
      if (String(msg).toLowerCase().includes('rate limit')) {
        origToast('⚠️ Email signup server is busy — please try again shortly (Admin: enable Custom SMTP in Supabase for high-volume signups).');
      } else {
        origToast(msg, isGold);
      }
    };
    try {
      await _origHandleAuthSubmit(e, mode);
    } finally {
      showToast = origToast;
    }
    return;
  }
  await _origHandleAuthSubmit(e, mode);
};

if (new URLSearchParams(window.location.search).get('action') === 'delete-account') {
  setTimeout(() => openDeleteAccountModal(), 650);
}


// ============================================================================
// 19. CREATURE CARTOGRAPHY v6.6 COMMUNITY, PREMIUM SETTINGS & OPTIMIZATION ENGINE
//     - Fair, Transparent Pro & Credits Hub under App Settings (Play Billing Ready)
//     - Live 3/Day Free Triangulation Quota + Optional Pro/Credits Enforcement
//     - Hunting Party Thread Skins + Shared Field Board Checklist + Color Crew Roles
//     - Evidence Tier Tags & Reports Archive Filter
//     - Uncatalogued -> Lore Queue One-Tap Proposal + My Submissions Status
//     - Debounced Search & RAF-Coalesced Map Rendering
// ============================================================================

const DEMO_QUOTA_KEY = 'creature_cartography_v66_demo_quota';
const PLAY_BILLING_METHOD = 'https://play.google.com/billing';

let quotaState = {
  logged_in: false,
  free_limit: (CONFIG.BILLING && CONFIG.BILLING.FREE_DAILY_TRIANGULATIONS) || 3,
  free_remaining: (CONFIG.BILLING && CONFIG.BILLING.FREE_DAILY_TRIANGULATIONS) || 3,
  paid_credits: 0,
  is_pro: false,
  pro_expires_at: null
};

let playDigitalGoodsService = null;
let playProductDetailsMap = {};
let playBillingStatus = 'checking'; // checking | ready | unavailable

// --- A. DEBOUNCED SEARCH HELPERS ---
function debounce(fn, wait = 140) {
  let t = null;
  return (...args) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => { t = null; fn(...args); }, wait);
  };
}

const debouncedRenderLexicon = debounce(() => renderLexicon(), 140);
const debouncedRenderLogs = debounce(() => renderLogsView(), 140);
const debouncedRenderReports = debounce(() => renderReportsView(), 140);

// RAF-coalesced marker re-renders when fitBounds is false (eliminates mobile scroll/filter jank)
const _v65RenderMapMarkers = renderMapMarkers;
renderMapMarkers = function (fitBounds = false) {
  if (fitBounds) {
    if (_markerRafId) { cancelAnimationFrame(_markerRafId); _markerRafId = null; }
    _v65RenderMapMarkers(true);
    return;
  }
  if (_markerRafId) return;
  _markerRafId = requestAnimationFrame(() => {
    _markerRafId = null;
    _v65RenderMapMarkers(false);
  });
};

// --- B. QUOTA SYNC & GOOGLE PLAY BILLING (DIGITAL GOODS + PAYMENT REQUEST API) ---
function loadDemoQuota() {
  const limit = (CONFIG.BILLING && CONFIG.BILLING.FREE_DAILY_TRIANGULATIONS) || 3;
  const today = todayIso();
  try {
    const raw = localStorage.getItem(DEMO_QUOTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const usedToday = parsed.date === today ? (parsed.used || 0) : 0;
      quotaState = {
        logged_in: true,
        free_limit: limit,
        free_remaining: Math.max(0, limit - usedToday),
        paid_credits: Math.max(0, parsed.paid_credits || 0),
        is_pro: Boolean(parsed.is_pro),
        pro_expires_at: parsed.pro_expires_at || null
      };
      userIsPro = quotaState.is_pro;
      return;
    }
  } catch (e) {}
  quotaState = { logged_in: true, free_limit: limit, free_remaining: limit, paid_credits: 0, is_pro: false, pro_expires_at: null };
  userIsPro = false;
}

function saveDemoQuota() {
  if (IS_LIVE) return;
  try {
    const used = Math.max(0, quotaState.free_limit - quotaState.free_remaining);
    localStorage.setItem(DEMO_QUOTA_KEY, JSON.stringify({
      date: todayIso(),
      used,
      paid_credits: quotaState.paid_credits,
      is_pro: quotaState.is_pro,
      pro_expires_at: quotaState.pro_expires_at
    }));
  } catch (e) {}
}

function syncQuotaFromServer(data) {
  if (!data) return;
  quotaState = {
    logged_in: Boolean(data.logged_in),
    free_limit: Number(data.free_limit || 3),
    free_remaining: Math.max(0, Number(data.free_remaining ?? 3)),
    paid_credits: Math.max(0, Number(data.paid_credits || 0)),
    is_pro: Boolean(data.is_pro),
    pro_expires_at: data.pro_expires_at || null
  };
  userIsPro = quotaState.is_pro;
}

function resetQuotaForGuest() {
  const limit = (CONFIG.BILLING && CONFIG.BILLING.FREE_DAILY_TRIANGULATIONS) || 3;
  quotaState = { logged_in: false, free_limit: limit, free_remaining: limit, paid_credits: 0, is_pro: false, pro_expires_at: null };
  userIsPro = false;
}

function isUserProOrAdmin() {
  const me = getMe();
  return Boolean(quotaState.is_pro || userIsPro || (me && me.isAdmin));
}

function getBillingProducts() {
  const base = (CONFIG.BILLING && Array.isArray(CONFIG.BILLING.PRODUCTS)) ? CONFIG.BILLING.PRODUCTS : [];
  return base.map(p => {
    const live = playProductDetailsMap[p.sku];
    let displayPrice = p.defaultPrice;
    if (live && live.price && live.price.value && live.price.currency) {
      try {
        const formatted = new Intl.NumberFormat(navigator.language || 'en-US', {
          style: 'currency',
          currency: live.price.currency
        }).format(Number(live.price.value));
        displayPrice = p.type === 'subs' ? `${formatted} / mo` : formatted;
      } catch (e) {
        displayPrice = `${live.price.currency} ${live.price.value}`;
      }
    }
    return {
      ...p,
      displayTitle: (live && live.title) ? live.title : p.title,
      displayPrice,
      fromPlayStore: Boolean(live)
    };
  });
}

async function initPlayBilling() {
  if (!('getDigitalGoodsService' in window)) {
    playBillingStatus = 'unavailable';
    return;
  }
  try {
    const service = await window.getDigitalGoodsService(PLAY_BILLING_METHOD);
    if (!service) {
      playBillingStatus = 'unavailable';
      return;
    }
    playDigitalGoodsService = service;
    playBillingStatus = 'ready';
    const skus = ((CONFIG.BILLING && CONFIG.BILLING.PRODUCTS) || []).map(p => p.sku);
    if (skus.length && typeof service.getDetails === 'function') {
      const details = await service.getDetails(skus);
      (details || []).forEach(item => {
        if (item && item.itemId) playProductDetailsMap[item.itemId] = item;
      });
    }
    if (state.currentUserId && typeof silentRestorePlayPurchases === 'function') {
      silentRestorePlayPurchases();
    }
  } catch (e) {
    playBillingStatus = 'unavailable';
  }
}

async function verifyPurchaseWithServer(productId, purchaseToken) {
  const endpoint = CONFIG.BILLING && CONFIG.BILLING.VERIFY_ENDPOINT;
  if (!endpoint || !IS_LIVE) return { ok: false, error: 'Server verification endpoint not configured.' };
  const { data: { session } } = await sb.auth.getSession();
  if (!session || !session.access_token) return { ok: false, error: 'Please sign in first.' };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`
    },
    body: JSON.stringify({ productId, purchaseToken })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json.error || `Server error (${res.status})` };
  return { ok: true, data: json };
}

async function purchasePlayProduct(sku) {
  if (!requireSignedInActive()) return;
  const prod = getBillingProducts().find(p => p.sku === sku);
  if (!prod) return;

  // Offline Demo Mode preview
  if (!IS_LIVE) {
    if (prod.isPro) {
      quotaState.is_pro = true;
      quotaState.pro_expires_at = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
      userIsPro = true;
    } else if (prod.credits > 0) {
      quotaState.paid_credits += prod.credits;
    }
    saveDemoQuota();
    showToast(`✅ Demo Preview: Activated "${prod.title}"!`, true);
    renderAllUI();
    openSettingsModal('premium');
    return;
  }

  // Live Google Play Billing inside Android TWA
  if (playDigitalGoodsService && 'PaymentRequest' in window) {
    try {
      const methodData = [{ supportedMethods: PLAY_BILLING_METHOD, data: { sku } }];
      const request = new PaymentRequest(methodData);
      const response = await request.show();
      const { purchaseToken } = response.details || {};
      await response.complete('success');

      if (!purchaseToken) {
        showToast('⚠️ Play Store did not return a purchase token. Try Restore Purchases.');
        return;
      }

      showToast('⏳ Verifying Google Play purchase...');
      const verified = await verifyPurchaseWithServer(sku, purchaseToken);
      if (!verified.ok) {
        showToast(`⚠️ Purchase received, waiting on server verification: ${verified.error}`);
        return;
      }

      await refreshFromSupabase();
      showToast(`✦ Thank you! "${prod.title}" is now active on your account.`, true);
      openSettingsModal('premium');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        showToast('Checkout canceled — no charge was made.');
        return;
      }
      showToast('⚠️ Google Play checkout could not start: ' + (err && err.message ? err.message : 'Ensure you installed from Google Play.'));
      return;
    }
  }

  // Standard Web Browser Fallback (honest & transparent)
  showToast('📱 In-app purchases are handled securely through the Google Play Android app. Your free tier & 3 daily triangulations work everywhere!');
}

async function restorePlayPurchases() {
  if (!requireSignedInActive()) return;
  if (!IS_LIVE) {
    loadDemoQuota();
    showToast('🔄 Synced Demo membership status.');
    openSettingsModal('premium');
    return;
  }
  try {
    let restoredCount = 0;
    if (playDigitalGoodsService && typeof playDigitalGoodsService.listPurchases === 'function') {
      const purchases = await playDigitalGoodsService.listPurchases();
      for (const p of (purchases || [])) {
        if (p && p.itemId && p.purchaseToken) {
          const res = await verifyPurchaseWithServer(p.itemId, p.purchaseToken);
          if (res.ok) restoredCount++;
        }
      }
    }
    await refreshFromSupabase();
    showToast(restoredCount > 0 ? `✅ Restored ${restoredCount} Google Play purchase${restoredCount > 1 ? 's' : ''}!` : '✅ Account membership & credits synced with cloud.', true);
    openSettingsModal('premium');
  } catch (e) {
    showToast('⚠️ Could not check Play Store purchases right now.');
  }
}

function openPlaySubscriptions() {
  const pkg = (CONFIG.BILLING && CONFIG.BILLING.PLAY_PACKAGE_NAME) || 'com.creaturecartography.app';
  const url = `https://play.google.com/store/account/subscriptions?package=${encodeURIComponent(pkg)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

async function consumeTriangulationQuota() {
  if (!requireSignedInActive()) return { allowed: false, reason: 'login_required' };
  const me = getMe();
  if (me && me.isAdmin) return { allowed: true, source: 'admin' };

  if (IS_LIVE) {
    const { data, error } = await sb.rpc('consume_triangulation_run');
    if (error) {
      // Graceful fallback if RPC not deployed yet
      return { allowed: true, source: 'fallback' };
    }
    syncQuotaFromServer(data);
    return data || { allowed: false, reason: 'limit_reached' };
  }

  // Demo Mode local quota enforcement
  if (quotaState.is_pro) return { allowed: true, source: 'pro' };
  if (quotaState.free_remaining > 0) {
    quotaState.free_remaining -= 1;
    saveDemoQuota();
    return { allowed: true, source: 'free' };
  }
  if (quotaState.paid_credits > 0) {
    quotaState.paid_credits -= 1;
    saveDemoQuota();
    return { allowed: true, source: 'paid_credit' };
  }
  return { allowed: false, reason: 'limit_reached' };
}

function showQuotaExhaustedModal() {
  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(245,158,11,0.22), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:16px">🎯 Daily Free Triangulations Used (3 / 3)</div>
        <div style="font-size:12px;color:var(--text-2)">Your 3 free runs reset automatically at midnight UTC</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="free-promise-box">
        <strong>Everything else stays 100% free:</strong> browsing the global map, dossiers, reporting sightings, Field Journal, Hunting Parties, and DMs never require payment.
      </div>
      <p style="font-size:13px;color:var(--text-1);line-height:1.5">
        Want to run more triangulations today? You can wait for tomorrow's 3 free runs, grab a low-cost one-time credit pack (never expires), or unlock unlimited runs with the optional <strong>Pro Field Pass</strong> inside App Settings.
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" style="flex:1" onclick="closeModal()">Wait Until Reset</button>
        <button class="btn btn-gold" style="flex:1" onclick="openSettingsModal('premium')">✦ View Pro &amp; Credits</button>
      </div>
    </div>
  `);
}

// --- C. EVIDENCE TIER HELPERS ---
function getEvidenceTierObj(rawType) {
  const tiers = EVIDENCE_TIERS.length ? EVIDENCE_TIERS : [
    { id: 'Eyewitness', label: 'Eyewitness', icon: '👁️', color: '#38bdf8' },
    { id: 'Audio/Photo', label: 'Audio / Photo', icon: '📷', color: '#22c55e' },
    { id: 'Track/Trace', label: 'Track / Trace', icon: '🐾', color: '#f59e0b' },
    { id: 'Historical/Declassified', label: 'Historical / Declassified', icon: '📂', color: '#a855f7' }
  ];
  const val = String(rawType || '').trim();
  const exact = tiers.find(t => t.id.toLowerCase() === val.toLowerCase());
  if (exact) return exact;

  const low = val.toLowerCase();
  if (/declass|foia|archival|archive|historic|chronicle|registry|memo|press|clipping|folklore/.test(low)) {
    return tiers.find(t => t.id === 'Historical/Declassified') || tiers[3];
  }
  if (/photo|film|cctv|video|audio|acoustic|thermal|flir|optical|night-vision|plate|capture|low-light/.test(low)) {
    return tiers.find(t => t.id === 'Audio/Photo') || tiers[1];
  }
  if (/track|cast|sonar|hydrophone|emf|rf|geomagnetic|physical|sketch|dispatch|marine|expedition/.test(low)) {
    return tiers.find(t => t.id === 'Track/Trace') || tiers[2];
  }
  return tiers[0];
}

function renderEvidenceBadgeHtml(s) {
  const tier = getEvidenceTierObj(s && s.evidenceType);
  return `<span class="evidence-chip" style="--ev-color:${tier.color}">${tier.icon} ${escapeHtml(tier.label)}</span>`;
}

// --- D. CREW ROLE COLORS, PARTY THREAD SKINS & SHARED FIELD BOARD ---
const PARTY_ROLE_COLORS = {
  Leader: '#fbbf24',
  'Field Lead': '#f97316',
  Triangulator: '#38bdf8',
  Archivist: '#c084fc',
  Scout: '#4ade80',
  Tracker: '#22c55e',
  Comms: '#06b6d4',
  Guard: '#ef4444',
  Recon: '#eab308'
};

function renderRolePill(role) {
  const col = PARTY_ROLE_COLORS[role] || '#94a3b8';
  return `<span class="role-pill" style="--role-color:${col}">${escapeHtml(role)}</span>`;
}

function clearPartyDrawerSkin() {
  const drawer = document.getElementById('partiesDrawer');
  if (!drawer) return;
  Array.from(drawer.classList).forEach(cls => {
    if (cls.startsWith('party-skin-')) drawer.classList.remove(cls);
  });
}

function applyPartyDrawerSkin(skinId) {
  clearPartyDrawerSkin();
  if (!skinId || skinId === 'default') return;
  const drawer = document.getElementById('partiesDrawer');
  if (drawer) drawer.classList.add(`party-skin-${skinId}`);
}

const _v65CloseAllDrawers = closeAllDrawers;
closeAllDrawers = function () {
  clearPartyDrawerSkin();
  _v65CloseAllDrawers();
};

function renderSkinPickerHtml(selectedId, onSelectFnName) {
  const hasPro = isUserProOrAdmin();
  const skins = PARTY_SKINS.length ? PARTY_SKINS : [
    { id: 'default', name: 'Atlas Slate', tag: 'Free', proOnly: false, swatch: 'linear-gradient(135deg,#0d131c,#1b2738)' }
  ];
  return `
    <div class="skin-picker-grid">
      ${skins.map(sk => {
        const locked = sk.proOnly && !hasPro;
        const selected = selectedId === sk.id;
        return `
          <button type="button" class="skin-option ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}" onclick="${onSelectFnName}('${sk.id}')">
            <span class="skin-swatch" style="background:${sk.swatch}"></span>
            <span style="flex:1;min-width:0">
              <span style="display:block;font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(sk.name)}</span>
              <span class="skin-tag ${sk.proOnly ? 'pro' : 'free'}">${locked ? '🔒 Pro' : sk.tag}</span>
            </span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function selectPartySkinDraft(skinId) {
  const sk = PARTY_SKINS.find(x => x.id === skinId);
  if (sk && sk.proOnly && !isUserProOrAdmin()) {
    showToast('✦ Custom Hunting Party Skins are a Pro perk — view them in App Settings → Pro & Credits!', true);
    return;
  }
  selectedPartySkinDraft = skinId;
  const wrap = document.getElementById('partySkinPickerWrap');
  if (wrap) wrap.innerHTML = renderSkinPickerHtml(selectedPartySkinDraft, 'selectPartySkinDraft');
}

function togglePartyBoardPanel() {
  partyBoardExpanded = !partyBoardExpanded;
  renderPartiesDrawer();
}

async function addPartyChecklistItem(e, partyId) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const inp = document.getElementById('partyBoardInput');
  const tagSel = document.getElementById('partyBoardTag');
  const label = (inp?.value || '').trim();
  const tag = (tagSel?.value || 'Objective');
  if (!label) return;

  if (IS_LIVE) {
    const { error } = await sb.from('party_checklist').insert({
      party_id: partyId,
      author_id: state.currentUserId,
      label,
      tag,
      is_done: false
    });
    if (error) {
      showToast('⚠️ Run the v6.6 supabase-schema.sql in Supabase to enable shared Field Boards.');
      return;
    }
    if (inp) inp.value = '';
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) {
      p.checklist = p.checklist || [];
      p.checklist.push({ id: 'ck_' + Date.now(), authorId: state.currentUserId, label, tag, isDone: false });
      saveDemoState();
    }
    if (inp) inp.value = '';
    renderPartiesDrawer();
  }
}

async function togglePartyChecklistItem(partyId, itemId) {
  if (!requireSignedInActive()) return;
  const p = state.parties.find(x => x.id === partyId);
  const item = p && (p.checklist || []).find(x => x.id === itemId);
  if (!item) return;
  const nextDone = !item.isDone;

  if (IS_LIVE) {
    const { error } = await sb.from('party_checklist').update({
      is_done: nextDone,
      done_by: nextDone ? state.currentUserId : null
    }).eq('id', itemId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    item.isDone = nextDone;
    saveDemoState();
    renderPartiesDrawer();
  }
}

async function deletePartyChecklistItem(partyId, itemId) {
  if (!requireSignedInActive()) return;
  if (IS_LIVE) {
    const { error } = await sb.from('party_checklist').delete().eq('id', itemId);
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) p.checklist = (p.checklist || []).filter(x => x.id !== itemId);
    saveDemoState();
    renderPartiesDrawer();
  }
}

// --- E. UPGRADED SIDE MENU (PREMIUM STATUS INDICATOR) ---
const _v65RenderSideMenu = renderSideMenu;
renderSideMenu = function () {
  _v65RenderSideMenu();
  const el = document.getElementById('sideMenuContent');
  if (!el) return;
  const settingsBtn = el.querySelector('button[onclick*="openSettingsModal"]');
  if (settingsBtn && !settingsBtn.querySelector('.pro-tier-badge')) {
    const badge = document.createElement('span');
    const isPro = isUserProOrAdmin();
    badge.className = `pro-tier-badge ${isPro ? 'active' : ''}`;
    badge.style.fontSize = '9.5px';
    badge.style.padding = '2px 7px';
    badge.textContent = isPro ? '✦ PRO' : 'Pro / Credits';
    settingsBtn.appendChild(badge);
  }
};

// --- F. UPGRADED APP SETTINGS MODAL (GENERAL & AUDIO | PRO & CREDITS) ---
openSettingsModal = function (tab = null) {
  if (tab) activeSettingsTab = tab;
  const me = getMe();
  const isPro = isUserProOrAdmin();
  const expText = quotaState.pro_expires_at ? `Active through ${String(quotaState.pro_expires_at).slice(0, 10)}` : (me && me.isAdmin ? 'Admin Pro Access Active' : 'Active Subscription');
  const products = getBillingProducts();

  let tabBody = '';

  if (activeSettingsTab === 'premium') {
    const platformNote = !IS_LIVE
      ? '🧪 <strong>Demo Preview Mode:</strong> Tapping a plan below lets you test Pro perks &amp; credit balances locally without charging anything.'
      : playBillingStatus === 'ready'
        ? '✅ <strong>Google Play Billing Connected:</strong> Purchases are processed securely by Google Play. Subscriptions can be canceled anytime in Play Store.'
        : '📱 <strong>Play Store Billing Info:</strong> To complete purchases or manage subscriptions, open Creature Cartography from the Google Play Android app. Your free access and 3 daily triangulations work on every device.';

    tabBody = `
      <div class="pro-status-hero">
        <div class="pro-status-top">
          <div>
            <div style="font-size:11px;font-weight:800;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.06em">Membership &amp; Field Credits</div>
            <div style="font-size:16px;font-weight:850;margin-top:2px">${isPro ? '✦ Pro Field Investigator' : '🧭 Free Field Agent'}</div>
            ${isPro ? `<div style="font-size:11px;color:#fde68a;margin-top:2px">${escapeHtml(expText)}</div>` : `<div style="font-size:11px;color:var(--text-2);margin-top:2px">Full Atlas access + ${quotaState.free_limit} free triangulations daily</div>`}
          </div>
          <span class="pro-tier-badge ${isPro ? 'active' : ''}">${isPro ? '✦ PRO ACTIVE' : 'FREE TIER'}</span>
        </div>
        <div class="tri-metrics-grid">
          <div class="tri-metric">
            <div class="tri-metric-val">${isPro ? '∞' : `${quotaState.free_remaining}/${quotaState.free_limit}`}</div>
            <div class="tri-metric-lbl">Free Today</div>
          </div>
          <div class="tri-metric">
            <div class="tri-metric-val">${quotaState.paid_credits}</div>
            <div class="tri-metric-lbl">Paid Credits</div>
          </div>
          <div class="tri-metric">
            <div class="tri-metric-val">${isPro ? '6 / 6' : '1 / 6'}</div>
            <div class="tri-metric-lbl">Party Skins</div>
          </div>
        </div>
      </div>

      <div class="free-promise-box">
        <strong>🤝 Accessible to Everyone:</strong> The live map, all 10 dossiers &amp; declassified archives, sighting reports, Field Journal, Hunting Parties, DMs, Field Boards, and <strong>3 daily triangulations</strong> are free forever. Optional upgrades help fund servers &amp; keep the app ad-free.
      </div>

      ${!me ? `<button class="btn btn-gold" onclick="openAuthModal('signin')">🔐 Sign In to Sync Purchases &amp; Credits</button>` : ''}

      <div class="billing-card-list">
        ${products.map(p => {
          const alreadyPro = p.isPro && isPro;
          return `
            <div class="billing-card ${p.featured ? 'featured' : ''}">
              <div class="billing-card-head">
                <div style="min-width:0">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <strong style="font-size:14.5px">${escapeHtml(p.displayTitle)}</strong>
                    ${p.badge ? `<span class="paywall-badge">${escapeHtml(p.badge)}</span>` : ''}
                  </div>
                  <div style="font-size:11.5px;color:var(--text-2);margin-top:2px">${escapeHtml(p.desc || '')}</div>
                </div>
                <div class="paywall-price" style="font-size:17px;flex-shrink:0">${escapeHtml(p.displayPrice)}</div>
              </div>
              ${Array.isArray(p.perks) && p.perks.length ? `
                <ul class="billing-perks">
                  ${p.perks.map(pk => `<li>${escapeHtml(pk)}</li>`).join('')}
                </ul>
              ` : ''}
              <button class="btn ${p.featured ? 'btn-gold' : 'btn-primary'}" ${alreadyPro ? 'disabled style="opacity:0.7;cursor:default"' : ''} onclick="purchasePlayProduct('${escapeAttr(p.sku)}')">
                ${alreadyPro ? '✓ Pro Pass Active' : (p.isPro ? `✦ Unlock Pro Pass (${escapeHtml(p.displayPrice)})` : `🎯 Get ${p.credits} Credits (${escapeHtml(p.displayPrice)})`)}
              </button>
            </div>
          `;
        }).join('')}
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" style="flex:1" onclick="restorePlayPurchases()">🔄 Restore Purchases</button>
        <button class="btn btn-sm" style="flex:1" onclick="openPlaySubscriptions()">💳 Manage Subscription</button>
      </div>

      <div class="billing-footer-note">${platformNote}</div>
    `;
  } else {
    tabBody = `
      ${me ? `
        <div class="side-profile-card" onclick="openEditProfileModal()">
          ${renderAvatarHtml(me, 44)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:800;font-size:14px">${escapeHtml(me.name)} (${escapeHtml(me.handle)})</div>
            <div style="font-size:11.5px;color:#7dd3fc">Tap to change your Themed Profile Picture, Name &amp; Gear →</div>
          </div>
        </div>
      ` : `<button class="btn btn-gold" onclick="openAuthModal('signin')">🔐 Sign In or Create Field Account</button>`}

      <div class="quota-banner ${isPro ? 'pro' : ''}" style="cursor:pointer" onclick="openSettingsModal('premium')">
        <div style="min-width:0;flex:1">
          <div style="font-size:12.5px;font-weight:800;color:${isPro ? '#fde68a' : 'var(--text-0)'}">${isPro ? '✦ Pro Field Pass Active' : '✦ Pro Pass &amp; Triangulation Credits'}</div>
          <div style="font-size:11px;color:var(--text-2)">${isPro ? 'Unlimited triangulations • 24h Pulse Pins • All 6 Party Skins' : `${quotaState.free_remaining}/${quotaState.free_limit} free triangulations left today • ${quotaState.paid_credits} paid credits`}</div>
        </div>
        <span class="btn btn-xs btn-gold">Manage →</span>
      </div>

      ${me ? `
        <div class="switch-row">
          <div><div style="font-size:13px;font-weight:700">🔒 Private Field Dossier</div><div style="font-size:11px;color:var(--text-2)">Require approval before others view your profile</div></div>
          <div class="switch ${me.isPrivate ? 'on' : ''}" onclick="toggleMyPrivacy();openSettingsModal('general')"></div>
        </div>
      ` : ''}

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🗺️ Group Nearby Pins (Clustering)</div><div style="font-size:11px;color:var(--text-2)">Clump overlapping map pins into numbered circles when zoomed out</div></div>
        <div class="switch ${mapPrefs.clusterPins ? 'on' : ''}" onclick="toggleMapClustering()"></div>
      </div>

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🔊 Tactile Button Clicks</div><div style="font-size:11px;color:var(--text-2)">Subtle mechanical click feedback on taps</div></div>
        <div class="switch ${soundPrefs.clicks ? 'on' : ''}" onclick="toggleSoundPref('clicks')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🦖 Eerie Startup Roar</div><div style="font-size:11px;color:var(--text-2)">Plays eerie roar when returning after 2+ hours</div></div>
        <div class="switch ${soundPrefs.roar ? 'on' : ''}" onclick="toggleSoundPref('roar')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🐺 Growl Notification Alerts</div><div style="font-size:11px;color:var(--text-2)">Play beast growl on live incoming alerts</div></div>
        <div class="switch ${soundPrefs.growl ? 'on' : ''}" onclick="toggleSoundPref('growl')"></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-sm" style="flex:1" onclick="CCAudio.playStartupRoar(true)">🔊 Test Roar</button>
        <button class="btn btn-sm" style="flex:1" onclick="CCAudio.playGrowlAlert(true)">🐺 Test Growl</button>
        <button class="btn btn-sm" style="flex:1" onclick="toggleFullscreenMode()">⛶ Fullscreen</button>
      </div>

      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">📍 Sighting Notifications</div><div style="font-size:11px;color:var(--text-2)">Live alerts for new map pins</div></div>
        <div class="switch ${notifPrefs.sightings ? 'on' : ''}" onclick="toggleNotifPref('sightings');openSettingsModal('general')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">🧭 Hunting Party Alerts</div><div style="font-size:11px;color:var(--text-2)">Squad messages &amp; triangulated target zones</div></div>
        <div class="switch ${notifPrefs.parties ? 'on' : ''}" onclick="toggleNotifPref('parties');openSettingsModal('general')"></div>
      </div>
      <div class="switch-row">
        <div><div style="font-size:13px;font-weight:700">💬 Direct Message Alerts</div><div style="font-size:11px;color:var(--text-2)">Incoming 1-on-1 agent messages</div></div>
        <div class="switch ${notifPrefs.dms ? 'on' : ''}" onclick="toggleNotifPref('dms');openSettingsModal('general')"></div>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" style="flex:1" onclick="openTutorialModal(0)">🎓 Replay Tutorial</button>
        <button class="btn" style="flex:1" onclick="openHelpHubModal('guide')">❓ Help &amp; Bugs</button>
      </div>
      <button class="btn" onclick="openTermsModal()">⚖️ Terms of Use, Copyright &amp; Anti-Doxxing Policy</button>

      ${me ? `
        <div class="danger-zone-box">
          <div style="font-size:12px;font-weight:800;color:#fca5a5">⚠️ Account Controls</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${IS_LIVE ? `<button class="btn btn-sm" style="flex:1" onclick="signOutLive()">Sign Out</button>` : ''}
            <button class="btn btn-sm btn-danger" style="flex:1" onclick="openDeleteAccountModal()">🗑️ Delete My Account</button>
          </div>
        </div>
      ` : ''}
    `;
  }

  openModal(`
    <div class="modal-head">
      <div>
        <div style="font-weight:850;font-size:16px">⚙️ App Settings &amp; Membership</div>
        <div style="font-size:12px;color:var(--text-2)">Profile, Pro perks, credits, audio, alerts &amp; account</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="tabs">
        <button class="tab-btn ${activeSettingsTab === 'general' ? 'active' : ''}" onclick="openSettingsModal('general')">⚙️ General &amp; Audio</button>
        <button class="tab-btn ${activeSettingsTab === 'premium' ? 'active' : ''}" onclick="openSettingsModal('premium')">✦ Pro &amp; Credits</button>
      </div>
      ${tabBody}
    </div>
  `);
};

// --- G. TRIANGULATE MODAL WITH LIVE QUOTA BANNER & ATOMIC ENFORCEMENT ---
const _v65OpenTriangulateModal = openTriangulateModal;
openTriangulateModal = function (partyId = null, prefillTarget = null) {
  _v65OpenTriangulateModal(partyId, prefillTarget);
  const modalBody = document.querySelector('#modalContainer .modal-body');
  if (!modalBody) return;
  const isPro = isUserProOrAdmin();
  const isEmpty = !isPro && quotaState.free_remaining <= 0 && quotaState.paid_credits <= 0;
  const banner = document.createElement('div');
  banner.className = `quota-banner ${isPro ? 'pro' : ''}`;
  banner.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
      <span class="quota-pill ${isPro ? 'pro' : isEmpty ? 'empty' : ''}">
        ${isPro ? '✦ Pro Unlimited Runs' : `🎯 ${quotaState.free_remaining}/${quotaState.free_limit} Free Today`}
      </span>
      ${(!isPro && quotaState.paid_credits > 0) ? `<span class="quota-pill">🎟️ ${quotaState.paid_credits} Paid Credits</span>` : ''}
    </div>
    <button type="button" class="btn btn-xs btn-gold" onclick="openSettingsModal('premium')">${isPro ? '✦ Pro Settings' : '✦ Upgrade / Credits'}</button>
  `;
  modalBody.insertBefore(banner, modalBody.firstChild);
};

applyTriangulationToMap = async function () {
  if (!lastComputedTriangulation) return;
  if (!lastComputedTriangulation._quotaConsumed) {
    const check = await consumeTriangulationQuota();
    if (!check.allowed) {
      if (check.reason === 'limit_reached') showQuotaExhaustedModal();
      return;
    }
    lastComputedTriangulation._quotaConsumed = true;
  }
  const tri = lastComputedTriangulation;
  closeModal();
  openMapView('all');
  setTimeout(() => plotTriangulationOnMap(tri), 180);
};

const _v65BroadcastTriangulation = broadcastTriangulationToParty;
broadcastTriangulationToParty = async function (partyId) {
  if (!requireSignedInActive() || !lastComputedTriangulation) return;
  if (!lastComputedTriangulation._quotaConsumed) {
    const check = await consumeTriangulationQuota();
    if (!check.allowed) {
      if (check.reason === 'limit_reached') showQuotaExhaustedModal();
      return;
    }
    lastComputedTriangulation._quotaConsumed = true;
  }
  return _v65BroadcastTriangulation(partyId);
};

// --- H. EVIDENCE TIER + UNCATALOGUED LORE QUEUE IN REPORT, POPUP, CASE & ARCHIVE ---
const _v65CaptureReportDraft = captureReportFormDraft;
captureReportFormDraft = function () {
  return {
    ..._v65CaptureReportDraft(),
    evidenceType: document.getElementById('repEvidenceType')?.value || 'Eyewitness'
  };
};

const _v65OpenEditSighting = openEditSightingModal;
openEditSightingModal = function (sightingId) {
  const s = getSightingById(sightingId);
  _v65OpenEditSighting(sightingId);
  if (s && reportFormDraft) {
    reportFormDraft.evidenceType = getEvidenceTierObj(s.evidenceType).id;
    const sel = document.getElementById('repEvidenceType');
    if (sel) sel.value = reportFormDraft.evidenceType;
  }
};

const _v65OpenReportModal = openReportModal;
openReportModal = function (prefillLat = 34.565, prefillLng = -83.545, preserveDraft = false) {
  _v65OpenReportModal(prefillLat, prefillLng, preserveDraft);
  const locInput = document.getElementById('repLocation');
  const locField = locInput ? locInput.closest('.field') : null;
  if (!locField || document.getElementById('repEvidenceType')) return;
  const selEv = (reportFormDraft && reportFormDraft.evidenceType) || 'Eyewitness';
  const tiers = EVIDENCE_TIERS.length ? EVIDENCE_TIERS : [
    { id: 'Eyewitness', label: 'Eyewitness', icon: '👁️', desc: 'Direct visual or auditory sighting' },
    { id: 'Audio/Photo', label: 'Audio / Photo', icon: '📷', desc: 'Photo, video, thermal, or audio capture' },
    { id: 'Track/Trace', label: 'Track / Trace', icon: '🐾', desc: 'Footprints, casts, fur, EMF/RF readings' },
    { id: 'Historical/Declassified', label: 'Historical / Declassified', icon: '📂', desc: 'Archival press, FOIA, or primary record' }
  ];
  const evDiv = document.createElement('div');
  evDiv.className = 'field';
  evDiv.innerHTML = `
    <label>Evidence Tier</label>
    <select class="select" id="repEvidenceType">
      ${tiers.map(t => `<option value="${escapeAttr(t.id)}" ${selEv === t.id ? 'selected' : ''}>${t.icon} ${escapeHtml(t.label)} — ${escapeHtml(t.desc)}</option>`).join('')}
    </select>
  `;
  locField.parentNode.insertBefore(evDiv, locField);
};

submitSighting = async function (e) {
  e.preventDefault();
  if (!requireSignedInActive()) return;
  const cat = document.getElementById('repCategory').value;
  const subType = cat === 'spirits' ? document.getElementById('repSubType').value : null;
  const lat = parseFloat(document.getElementById('repLat').value);
  const lng = parseFloat(document.getElementById('repLng').value);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    showToast('❌ Invalid coordinates. Latitude must be -90..90 and Longitude -180..180.');
    return;
  }
  const title = document.getElementById('repTitle').value.trim();
  const location = document.getElementById('repLocation').value.trim();
  const date = document.getElementById('repDate').value;
  const desc = document.getElementById('repDesc').value.trim();
  const evidenceType = document.getElementById('repEvidenceType')?.value || 'Eyewitness';
  const uncatName = cat === 'uncatalogued' ? (document.getElementById('repUncatName').value.trim() || 'Unknown Anomaly') : null;
  const imageUrl = pendingReportImageDataUrl || (document.getElementById('repImgUrl').value.trim() || null);
  const wantsPulse = Boolean(document.getElementById('repProPulse')?.checked && canUserUseProPulse());
  const pulseUntil = wantsPulse ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null;
  const isEditing = Boolean(editingSightingId);

  if (IS_LIVE) {
    const payload = {
      category: cat, sub_type: subType, uncat_name: uncatName, evidence_type: evidenceType,
      title, location, lat, lng, sighting_date: date, description: desc,
      image_url: imageUrl, pulse_until: pulseUntil
    };
    const runWrite = async (row) => isEditing
      ? sb.from('sightings').update(row).eq('id', editingSightingId)
      : sb.from('sightings').insert({ ...row, agent_id: state.currentUserId });

    let { error } = await runWrite(payload);
    if (error && /pulse_until|evidence_type/i.test(String(error.message || ''))) {
      if (String(error.message).includes('pulse_until')) delete payload.pulse_until;
      if (String(error.message).includes('evidence_type')) delete payload.evidence_type;
      ({ error } = await runWrite(payload));
    }
    if (error) { showToast('❌ ' + error.message); return; }
    await refreshFromSupabase();
  } else {
    if (isEditing) {
      const idx = state.sightings.findIndex(x => x.id === editingSightingId);
      if (idx >= 0) {
        state.sightings[idx] = {
          ...state.sightings[idx],
          category: cat, subType, uncatName, evidenceType, title, location, lat, lng,
          date, desc, imageUrl: imageUrl || '', pulseUntil
        };
      }
    } else {
      state.sightings.push({
        id: 's_' + Date.now(), isArchival: false, era: 'Live',
        category: cat, subType, uncatName, evidenceType, title, location, lat, lng,
        date, agentId: state.currentUserId, upvotes: 1, desc,
        imageUrl: imageUrl || '', pulseUntil
      });
    }
    saveDemoState();
  }

  editingSightingId = null;
  reportFormDraft = null;
  pendingReportImageDataUrl = '';
  closeModal();
  showToast(isEditing ? `✏️ Updated "${title}"!` : `📍 Published "${title}" to the live map!`, true);
  checkProgressionUnlocks();
  renderAllUI();
  openMapView(cat, { lat, lng, zoom: 9 }, subType);
};

// Inject Evidence Tier badge & Uncatalogued Lore Queue shortcut into Popup + Case Modal + Reports View
const _v65BuildPopup = buildSightingPopupHTML;
buildSightingPopupHTML = function (s) {
  let html = _v65BuildPopup(s);
  const evBadge = renderEvidenceBadgeHtml(s);
  html = html.replace('<div class="cc-popup-badges">', `<div class="cc-popup-badges">${evBadge}`);
  if (s.category === 'uncatalogued') {
    const loreBtn = `<button class="btn btn-xs btn-gold" onclick="proposeUncatSightingToLore('${escapeAttr(s.id)}')">📖 Lore Queue</button>`;
    html = html.replace('<div class="popup-actions">', `<div class="popup-actions">${loreBtn}`);
  }
  return html;
};

const _v65OpenCaseModal = openSightingCaseModal;
openSightingCaseModal = function (sightingId, scrollToComments = false) {
  _v65OpenCaseModal(sightingId, scrollToComments);
  const s = getSightingById(sightingId);
  if (!s) return;
  const modalBody = document.querySelector('#modalContainer .modal-body');
  if (!modalBody) return;
  const statsBars = modalBody.querySelector('.stat-bars');
  if (statsBars && !statsBars.querySelector('.evidence-chip')) {
    const secondVal = statsBars.querySelectorAll('.mini-stat-val')[1];
    if (secondVal) {
      const wrap = document.createElement('div');
      wrap.style.marginTop = '4px';
      wrap.innerHTML = renderEvidenceBadgeHtml(s);
      secondVal.appendChild(wrap);
    }
  }
  if (s.category === 'uncatalogued') {
    const actionBar = modalBody.querySelector('.upvote-btn')?.parentElement;
    if (actionBar && !actionBar.querySelector('[data-lore-queue-btn]')) {
      const btn = document.createElement('button');
      btn.className = 'btn btn-sm btn-gold';
      btn.setAttribute('data-lore-queue-btn', '1');
      btn.textContent = '📖 Propose to Lore Queue';
      btn.onclick = () => proposeUncatSightingToLore(s.id);
      actionBar.appendChild(btn);
    }
  }
};

function proposeUncatSightingToLore(sightingId) {
  const s = getSightingById(sightingId);
  if (!s) return;
  openProposeLexiconModal({
    name: s.uncatName || s.title,
    region: s.location,
    summary: s.title,
    lore: s.desc,
    imageUrl: (s.imageUrl && !s.imageUrl.startsWith('data:')) ? s.imageUrl : ''
  });
}

const _v65OpenProposeLexicon = openProposeLexiconModal;
openProposeLexiconModal = function (prefill = null) {
  _v65OpenProposeLexicon();
  if (!prefill) return;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
  setVal('lexName', prefill.name);
  setVal('lexRegion', prefill.region);
  setVal('lexSummary', prefill.summary);
  setVal('lexLore', prefill.lore);
  setVal('lexImgUrl', prefill.imageUrl);
  setVal('lexGroup', 'Community Lore');
};

// Show Contributor's Own Pending/Reviewed Lore Submissions inside Lexicon
const _v65RenderLexicon = renderLexicon;
renderLexicon = function () {
  _v65RenderLexicon();
  const slot = document.getElementById('lexiconMyQueueSlot');
  if (!slot) return;
  const me = getMe();
  if (!me) { slot.innerHTML = ''; return; }
  const mine = (state.communityLexicon || []).filter(l => l.authorId === me.id);
  if (!mine.length) { slot.innerHTML = ''; return; }
  slot.innerHTML = `
    <div class="lore-queue-banner">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="font-size:12px;color:#fde68a">⏳ Your Uncatalogued Lore Queue (${mine.length})</strong>
        <span style="font-size:11px;color:var(--text-2)">Approved entries publish live to the global Bestiary</span>
      </div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        ${mine.slice(0, 6).map(l => `
          <span class="badge-pill" style="gap:6px">
            <span>📖 ${escapeHtml(l.name)}</span>
            <span class="status-chip ${escapeAttr(l.status)}">${escapeHtml(l.status)}</span>
          </span>
        `).join('')}
      </div>
    </div>
  `;
};

// Reports Archive: Evidence Tier Filter + Badge on Every Card
const _v65OpenReportsView = openReportsView;
openReportsView = function (tab = 'mine') {
  const evSel = document.getElementById('reportsEvidenceFilter');
  if (evSel && evSel.options.length === 0) {
    const tiers = EVIDENCE_TIERS.length ? EVIDENCE_TIERS : [
      { id: 'Eyewitness', label: 'Eyewitness', icon: '👁️' },
      { id: 'Audio/Photo', label: 'Audio / Photo', icon: '📷' },
      { id: 'Track/Trace', label: 'Track / Trace', icon: '🐾' },
      { id: 'Historical/Declassified', label: 'Historical / Declassified', icon: '📂' }
    ];
    evSel.innerHTML = `<option value="all">All Evidence Tiers</option>` +
      tiers.map(t => `<option value="${escapeAttr(t.id)}">${t.icon} ${escapeHtml(t.label)}</option>`).join('');
  }
  _v65OpenReportsView(tab);
};

const _v65RenderReportsView = renderReportsView;
renderReportsView = function () {
  _v65RenderReportsView();
  const gridEl = document.getElementById('reportsListGrid');
  if (!gridEl) return;
  const evFilter = document.getElementById('reportsEvidenceFilter')?.value || 'all';
  let visibleCount = 0;

  gridEl.querySelectorAll('.record-card').forEach(card => {
    const pinBtn = card.querySelector('button[onclick^="flyToSighting"]');
    if (!pinBtn) return;
    const match = pinBtn.getAttribute('onclick').match(/flyToSighting\('([^']+)'\)/);
    if (!match) return;
    const s = getSightingById(match[1]);
    if (!s) return;
    const tier = getEvidenceTierObj(s.evidenceType);
    if (evFilter !== 'all' && tier.id !== evFilter) {
      card.style.display = 'none';
      return;
    }
    visibleCount++;
    const meta = card.querySelector('.record-card-meta');
    if (meta && !meta.querySelector('.evidence-chip')) {
      const span = document.createElement('span');
      span.innerHTML = renderEvidenceBadgeHtml(s);
      meta.appendChild(span);
    }
  });

  if (evFilter !== 'all' && visibleCount === 0 && !gridEl.querySelector('.lore-box')) {
    gridEl.innerHTML = `<div class="lore-box" style="grid-column:1/-1;text-align:center;padding:24px">No reports match the <strong>${escapeHtml(evFilter)}</strong> evidence tier filter.</div>`;
  }
};

// --- I. HUNTING PARTY THREAD SKINS + SHARED FIELD BOARD + COLOR ROLE BADGES ---
const _v65RenderPartiesDrawer = renderPartiesDrawer;
renderPartiesDrawer = function () {
  _v65RenderPartiesDrawer();
  const container = document.getElementById('partiesDrawerContent');
  if (!container) return;

  if (!activePartyChatId) {
    clearPartyDrawerSkin();
    return;
  }

  const party = state.parties.find(p => p.id === activePartyChatId);
  if (!party) {
    clearPartyDrawerSkin();
    return;
  }

  // Apply Pro/default party skin to drawer
  applyPartyDrawerSkin(party.threadSkin || 'default');

  const myId = state.currentUserId;
  const me = getMe();
  const isLeader = Boolean(myId && party.leaderId === myId);
  const isAdmin = Boolean(me && me.isAdmin);
  const canManage = isLeader || isAdmin;
  const checklist = Array.isArray(party.checklist) ? party.checklist : [];
  const doneCount = checklist.filter(i => i.isDone).length;

  // Upgrade role badges in chat messages & roster to color-coded crew role pills
  container.querySelectorAll('.chat-msg-head .badge-pill, .roster-row-top .badge-pill').forEach(pill => {
    const txt = pill.textContent.trim();
    if (PARTY_ROLE_COLORS[txt]) {
      pill.className = 'role-pill';
      pill.style.setProperty('--role-color', PARTY_ROLE_COLORS[txt]);
    }
  });

  // Add Field Board toggle button to thread toolbar
  const toolbarGroups = container.querySelectorAll('.thread-toolbar > div');
  const rightGroup = toolbarGroups[1];
  if (rightGroup && !rightGroup.querySelector('[data-board-toggle]')) {
    const btn = document.createElement('button');
    btn.className = `btn btn-xs ${partyBoardExpanded ? 'btn-primary' : ''}`;
    btn.setAttribute('data-board-toggle', '1');
    btn.textContent = `📋 Board (${doneCount}/${checklist.length})`;
    btn.onclick = togglePartyBoardPanel;
    rightGroup.insertBefore(btn, rightGroup.firstChild);
  }

  // Inject collapsible Shared Field Board right above chat messages
  if (partyBoardExpanded) {
    const chatList = document.getElementById('partyChatList');
    if (chatList && !container.querySelector('.field-board-panel')) {
      const boardEl = document.createElement('div');
      boardEl.className = 'field-board-panel';
      boardEl.innerHTML = `
        <div class="field-board-head">
          <div style="font-size:11.5px;font-weight:800;color:#7dd3fc">📋 Shared Field Board (${doneCount}/${checklist.length} Done)</div>
          <button class="btn btn-xs" onclick="togglePartyBoardPanel()">Hide</button>
        </div>
        <div class="field-board-list">
          ${checklist.length === 0 ? `<div style="font-size:11.5px;color:var(--text-2)">No checklist items yet. Add gear checks, bearings, safety rules, or active leads below.</div>` : checklist.map(item => {
            const canDel = canManage || (myId && item.authorId === myId);
            return `
              <div class="board-item ${item.isDone ? 'done' : ''}">
                <label class="board-item-left">
                  <input type="checkbox" ${item.isDone ? 'checked' : ''} onchange="togglePartyChecklistItem('${escapeAttr(party.id)}','${escapeAttr(item.id)}')" style="accent-color:var(--success);width:15px;height:15px;flex-shrink:0" />
                  <span class="board-item-label">${escapeHtml(item.label)}</span>
                </label>
                <span class="board-tag ${escapeAttr(item.tag || 'Objective')}">${escapeHtml(item.tag || 'Objective')}</span>
                ${canDel ? `<button class="btn btn-xs btn-danger" style="padding:2px 5px" onclick="deletePartyChecklistItem('${escapeAttr(party.id)}','${escapeAttr(item.id)}')">✕</button>` : ''}
              </div>
            `;
          }).join('')}
        </div>
        <form class="board-form" onsubmit="addPartyChecklistItem(event, '${escapeAttr(party.id)}')">
          <input class="input" id="partyBoardInput" placeholder="Add gear, bearing, or task..." required />
          <select class="select" id="partyBoardTag">
            <option value="Objective">Objective</option>
            <option value="Gear">Gear</option>
            <option value="Safety">Safety</option>
            <option value="Lead">Lead</option>
          </select>
          <button type="submit" class="btn btn-xs btn-primary">+ Add</button>
        </form>
      `;
      chatList.parentNode.insertBefore(boardEl, chatList);
    }
  }
};

// Inject Party Thread Skin picker into Create Party & Edit Party modals
const _v65OpenCreateParty = openCreatePartyModal;
openCreatePartyModal = function () {
  selectedPartySkinDraft = 'default';
  _v65OpenCreateParty();
  const briefField = document.getElementById('partyDesc')?.closest('.field');
  if (!briefField || document.getElementById('partySkinPickerWrap')) return;
  const skinField = document.createElement('div');
  skinField.className = 'field';
  skinField.innerHTML = `
    <label>Hunting Party Thread Skin ${isUserProOrAdmin() ? '<span class="pro-pulse-badge">PRO UNLOCKED</span>' : '<span class="pro-pulse-badge">PRO PERK</span>'}</label>
    <div id="partySkinPickerWrap">${renderSkinPickerHtml(selectedPartySkinDraft, 'selectPartySkinDraft')}</div>
  `;
  briefField.parentNode.insertBefore(skinField, briefField);
};

const _v65SubmitNewParty = submitNewParty;
submitNewParty = async function (e) {
  const chosenSkin = isUserProOrAdmin() ? (selectedPartySkinDraft || 'default') : 'default';
  const beforeIds = new Set(state.parties.map(p => p.id));
  await _v65SubmitNewParty(e);
  const createdParty = state.parties.find(p => !beforeIds.has(p.id));
  if (chosenSkin !== 'default' && createdParty) {
    if (IS_LIVE) {
      try { await sb.from('hunting_parties').update({ thread_skin: chosenSkin }).eq('id', createdParty.id); } catch (skinErr) {}
      await refreshFromSupabase();
    } else {
      createdParty.threadSkin = chosenSkin;
      saveDemoState();
      renderPartiesDrawer();
    }
  }
};

const _v65OpenEditParty = openEditPartyModal;
openEditPartyModal = function (partyId) {
  const party = state.parties.find(p => p.id === partyId);
  selectedPartySkinDraft = (party && party.threadSkin) || 'default';
  _v65OpenEditParty(partyId);
  const descField = document.getElementById('editPartyDesc')?.closest('.field');
  if (!descField || document.getElementById('partySkinPickerWrap')) return;
  const skinField = document.createElement('div');
  skinField.className = 'field';
  skinField.innerHTML = `
    <label>Hunting Party Thread Skin ${isUserProOrAdmin() ? '<span class="pro-pulse-badge">PRO UNLOCKED</span>' : '<span class="pro-pulse-badge">PRO PERK</span>'}</label>
    <div id="partySkinPickerWrap">${renderSkinPickerHtml(selectedPartySkinDraft, 'selectPartySkinDraft')}</div>
  `;
  descField.parentNode.insertBefore(skinField, descField);
};

const _v65SubmitEditParty = submitEditParty;
submitEditParty = async function (e, partyId) {
  const chosenSkin = isUserProOrAdmin() ? (selectedPartySkinDraft || 'default') : 'default';
  await _v65SubmitEditParty(e, partyId);
  if (document.getElementById('modalBackdrop')?.classList.contains('open')) return;
  if (IS_LIVE) {
    try { await sb.from('hunting_parties').update({ thread_skin: chosenSkin }).eq('id', partyId); } catch (skinErr) {}
    await refreshFromSupabase();
  } else {
    const p = state.parties.find(x => x.id === partyId);
    if (p) { p.threadSkin = chosenSkin; saveDemoState(); renderAllUI(); }
  }
};


// ============================================================================
// 20. CREATURE CARTOGRAPHY v6.7 HARDENING, NEAR ME RADAR & SPOTLIGHT ENGINE
// ============================================================================

// --- A. PUBLIC PRO FLAIR HELPER ---
function isAgentPro(agent) {
  if (!agent) return false;
  if (agent.isProBadge) return true;
  if (agent.id === state.currentUserId && isUserProOrAdmin()) return true;
  return false;
}

function renderProInlineBadge(agent) {
  return isAgentPro(agent) ? '<span class="pro-inline-badge" title="Pro Field Investigator">✦ PRO</span>' : '';
}

// --- B. SILENT BACKGROUND PLAY SUBSCRIPTION RENEWAL SYNC (ANDROID TWA) ---
async function silentRestorePlayPurchases() {
  if (!IS_LIVE || !state.currentUserId) return;
  if (!playDigitalGoodsService || typeof playDigitalGoodsService.listPurchases !== 'function') return;
  if (silentPlaySyncedForUser === state.currentUserId) return;
  silentPlaySyncedForUser = state.currentUserId;
  try {
    const purchases = await playDigitalGoodsService.listPurchases();
    if (!purchases || !purchases.length) return;
    let anyUpdated = false;
    for (const p of purchases) {
      if (p && p.itemId && p.purchaseToken) {
        const res = await verifyPurchaseWithServer(p.itemId, p.purchaseToken);
        if (res && res.ok) anyUpdated = true;
      }
    }
    if (anyUpdated) await refreshFromSupabase();
  } catch (e) {
    // Silent background check — never disturb user if offline
  }
}

// --- C. ADMIN RESTORE AUTO-HIDDEN PIN ---
async function restoreHiddenSighting(sightingId) {
  const me = getMe();
  if (!me || !me.isAdmin) return;
  if (IS_LIVE) {
    const { error } = await sb.from('sightings').update({ is_hidden: false, flag_count: 0 }).eq('id', sightingId);
    if (error) { showToast('❌ ' + error.message); return; }
    await sb.from('sighting_flags').delete().eq('sighting_id', sightingId);
    await refreshFromSupabase();
  } else {
    const s = state.sightings.find(x => x.id === sightingId);
    if (s) { s.isHidden = false; s.flagCount = 0; }
    state.flags = state.flags.filter(f => f.sightingId !== sightingId);
    saveDemoState();
    renderAllUI();
  }
  showToast('✅ Pin restored to the public map & flags cleared!', true);
  openAdminModal();
}

// --- D. CLOUD-DRIVEN WEEKLY REGIONAL SPOTLIGHT ---
function renderHomeSpotlight() {
  const slot = document.getElementById('homeSpotlightSlot');
  if (!slot) return;
  const sp = state.spotlight;
  if (!sp || !sp.isActive || !sp.title) {
    slot.innerHTML = '';
    return;
  }
  const me = getMe();
  slot.innerHTML = `
    <div class="spotlight-strip">
      <div style="flex:1;min-width:230px">
        <div class="spotlight-eyebrow">${escapeHtml(sp.eyebrow || '🌟 Weekly Regional Spotlight')}</div>
        <div class="spotlight-title">${escapeHtml(sp.title)}</div>
        <div class="spotlight-body">${escapeHtml(sp.body || '')}</div>
      </div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn btn-sm btn-primary" onclick="flyToSpotlight()">🗺️ Fly to Sector</button>
        <button class="btn btn-sm btn-gold" onclick="triangulateSpotlight()">🎯 Triangulate</button>
        ${(me && me.isAdmin) ? `<button class="btn btn-sm" onclick="activeAdminTab='spotlight';openAdminModal()">✏️ Edit</button>` : ''}
      </div>
    </div>
  `;
}

function flyToSpotlight() {
  const sp = state.spotlight;
  if (!sp) return;
  openMapView(sp.category || 'all', { lat: sp.lat, lng: sp.lng, zoom: sp.zoom || 7 });
}

function triangulateSpotlight() {
  const sp = state.spotlight;
  if (!sp) return;
  const target = (sp.category && sp.category !== 'all') ? sp.category : 'bigfoot';
  openTriangulateModal(null, target);
}

async function saveSpotlightSettings(e) {
  e.preventDefault();
  const me = getMe();
  if (!me || !me.isAdmin) { showToast('⛔ Admin privileges required.'); return; }
  const payload = {
    id: 'current',
    eyebrow: document.getElementById('spEyebrow').value.trim() || '🌟 Weekly Regional Spotlight',
    title: document.getElementById('spTitle').value.trim(),
    body: document.getElementById('spBody').value.trim(),
    category: document.getElementById('spCategory').value || 'all',
    lat: parseFloat(document.getElementById('spLat').value) || 34.7393,
    lng: parseFloat(document.getElementById('spLng').value) || -83.3935,
    zoom: parseInt(document.getElementById('spZoom').value, 10) || 7,
    is_active: Boolean(document.getElementById('spActive').checked),
    updated_at: new Date().toISOString()
  };

  if (IS_LIVE) {
    const { error } = await sb.from('app_spotlights').upsert(payload, { onConflict: 'id' });
    if (error) {
      showToast('⚠️ Run the v6.7 supabase-schema.sql in Supabase to save live spotlights.');
      return;
    }
    await refreshFromSupabase();
  } else {
    state.spotlight = {
      id: 'current',
      eyebrow: payload.eyebrow,
      title: payload.title,
      body: payload.body,
      category: payload.category,
      lat: payload.lat,
      lng: payload.lng,
      zoom: payload.zoom,
      isActive: payload.is_active
    };
    saveDemoState();
    renderAllUI();
  }
  closeModal();
  showToast('🌟 Weekly Regional Spotlight published live!', true);
}

// --- E. NEAR ME RADAR (50-MILE LOCAL DISCOVERY) ---
function openNearMeRadar(radiusMiles = 50, customLat = null, customLng = null, customLabel = null) {
  if (customLat != null && customLng != null) {
    activeNearMe = { lat: Number(customLat), lng: Number(customLng), radiusMiles, label: customLabel || 'Selected Sector' };
    renderNearMeModal();
    return;
  }

  if (activeNearMe && activeNearMe.lat != null) {
    activeNearMe.radiusMiles = radiusMiles;
    renderNearMeModal();
    return;
  }

  if (!navigator.geolocation) {
    activeNearMe = { lat: 34.5653, lng: -83.5450, radiusMiles, label: 'North Georgia Default (Pick Any Point)' };
    renderNearMeModal();
    return;
  }

  showToast('📡 Scanning for sightings & parties near your location...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      activeNearMe = {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
        radiusMiles,
        label: 'Your GPS Location'
      };
      renderNearMeModal();
    },
    () => {
      activeNearMe = { lat: 34.5653, lng: -83.5450, radiusMiles, label: 'Default Sector (GPS Unavailable)' };
      showToast('📍 GPS unavailable — showing default sector. Tap "Pick on Map" to scan anywhere.');
      renderNearMeModal();
    },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
  );
}

function setNearMeRadius(miles) {
  if (!activeNearMe) return;
  activeNearMe.radiusMiles = Number(miles) || 50;
  renderNearMeModal();
}

function pickNearMeLocationOnMap() {
  const rad = (activeNearMe && activeNearMe.radiusMiles) || 50;
  closeModal();
  openMapView('all');
  startMapPick((lat, lng) => {
    openNearMeRadar(rad, lat, lng, `Custom Sector (${lat}, ${lng})`);
  });
}

function plotNearMeRadarOnMap() {
  if (!activeNearMe) return;
  const { lat, lng, radiusMiles, label } = activeNearMe;
  closeModal();
  openMapView('all');
  setTimeout(() => {
    if (!map || !nearMeLayer) return;
    nearMeLayer.clearLayers();
    const circle = L.circle([lat, lng], {
      radius: radiusMiles * 1609.34,
      color: '#38bdf8',
      weight: 2,
      dashArray: '6 6',
      fillColor: '#0ea5e9',
      fillOpacity: 0.1
    }).addTo(nearMeLayer);

    const pinIcon = L.divIcon({
      className: '',
      html: `<div class="cc-pin" style="--pin-color:#38bdf8;width:18px;height:18px;box-shadow:0 0 18px #38bdf8"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    L.marker([lat, lng], { icon: pinIcon, zIndexOffset: 850 })
      .addTo(nearMeLayer)
      .bindPopup(`<div class="cc-popup-card"><div class="cc-popup-body"><div style="font-size:10px;font-weight:800;color:#7dd3fc;text-transform:uppercase">📡 Near Me Radar</div><div class="cc-popup-title">${escapeHtml(label)}</div><div class="cc-popup-meta">${lat}, ${lng} &bull; ${radiusMiles} mi radius</div></div></div>`, { closeButton: false })
      .openPopup();

    const clrBtn = document.getElementById('clearNearMeBtn');
    if (clrBtn) clrBtn.style.display = 'inline-flex';
    map.fitBounds(circle.getBounds(), { padding: [45, 45], maxZoom: 10 });
  }, 180);
}

function clearNearMeOverlay() {
  if (nearMeLayer) nearMeLayer.clearLayers();
  const clrBtn = document.getElementById('clearNearMeBtn');
  if (clrBtn) clrBtn.style.display = 'none';
  showToast('Cleared Near Me radar overlay.');
}

function renderNearMeModal() {
  if (!activeNearMe) return;
  const { lat, lng, radiusMiles, label } = activeNearMe;

  const allSightings = getAllSightings(true).map(s => ({
    ...s,
    distMi: Math.round(haversineMiles(lat, lng, s.lat, s.lng) * 10) / 10
  })).sort((a, b) => a.distMi - b.distMi);

  const nearbySightings = allSightings.filter(s => s.distMi <= radiusMiles);
  const closestFallback = nearbySightings.length ? nearbySightings : allSightings.slice(0, 6);

  const nearbyParties = state.parties.map(p => ({
    ...p,
    distMi: Math.round(haversineMiles(lat, lng, p.lat, p.lng) * 10) / 10
  })).filter(p => p.distMi <= Math.max(radiusMiles, 150)).sort((a, b) => a.distMi - b.distMi);

  openModal(`
    <div class="modal-head" style="background:linear-gradient(135deg, rgba(14,165,233,0.22), rgba(19,28,40,0.96))">
      <div>
        <div style="font-weight:850;font-size:16px">📡 Near Me Radar (${radiusMiles} mi)</div>
        <div style="font-size:12px;color:var(--text-2)">${escapeHtml(label)} &bull; ${lat}, ${lng}</div>
      </div>
      <button class="btn btn-sm" onclick="closeModal()">✕</button>
    </div>
    <div class="modal-body">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          ${[25, 50, 150, 300].map(r => `
            <button class="btn btn-xs ${radiusMiles === r ? 'btn-primary' : ''}" onclick="setNearMeRadius(${r})">${r} mi</button>
          `).join('')}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-xs" onclick="pickNearMeLocationOnMap()">🗺️ Pick Point</button>
          <button class="btn btn-xs btn-gold" onclick="plotNearMeRadarOnMap()">📡 Show Ring on Map</button>
        </div>
      </div>

      <div>
        <div class="mini-stat-lbl" style="margin-bottom:6px">
          ${nearbySightings.length ? `📍 ${nearbySightings.length} Sighting${nearbySightings.length === 1 ? '' : 's'} Within ${radiusMiles} Miles` : `📍 No Pins Within ${radiusMiles} mi — Showing 6 Closest Documented Cases`}
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;max-height:250px;overflow-y:auto">
          ${closestFallback.slice(0, 20).map(s => `
            <div class="party-card" style="padding:9px 11px;gap:4px;cursor:pointer" onclick="closeModal();flyToSighting('${s.id}')">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="font-size:12.5px">${escapeHtml(s.title)}</strong>
                <span class="nearme-dist-pill">${s.distMi} mi</span>
              </div>
              <div style="font-size:11px;color:var(--text-2);display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                <span style="color:${getSightingColor(s)};font-weight:700">${escapeHtml(getSightingCategoryLabel(s))}</span>
                ${renderEvidenceBadgeHtml(s)}
                <span>📍 ${escapeHtml(s.location)}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      ${nearbyParties.length ? `
        <div>
          <div class="mini-stat-lbl" style="margin-bottom:6px">🧭 Nearby Hunting Parties (${nearbyParties.length})</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${nearbyParties.slice(0, 5).map(p => `
              <div class="party-card" style="padding:9px 11px;gap:4px;cursor:pointer" onclick="closeModal();openPartiesDrawer('${p.id}')">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <strong style="font-size:12.5px">🧭 ${escapeHtml(p.name)}</strong>
                  <span class="nearme-dist-pill">${p.distMi} mi</span>
                </div>
                <div style="font-size:11px;color:var(--text-2)">📍 ${escapeHtml(p.region)} &bull; ${p.members.length} Agents &bull; ${p.inviteOnly ? '🔒 Invite Only' : '🌐 Public'}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <button class="btn btn-primary" onclick="closeModal();openReportModal(${lat}, ${lng})">+ Report a New Sighting Here</button>
    </div>
  `);
}

// --- F. MAP PIN CLUSTERING PREFERENCE & LIVE LAYER SWAP ---
const MAP_PREFS_KEY = 'creature_cartography_v67_map_prefs';

let mapPrefs = (() => {
  try {
    const raw = localStorage.getItem(MAP_PREFS_KEY);
    if (raw) return { clusterPins: true, ...JSON.parse(raw) };
  } catch (e) {}
  return { clusterPins: true };
})();

function saveMapPrefs() {
  try { localStorage.setItem(MAP_PREFS_KEY, JSON.stringify(mapPrefs)); } catch (e) {}
}

function createMarkersLayer() {
  if (mapPrefs.clusterPins && typeof L.markerClusterGroup === 'function') {
    return L.markerClusterGroup({
      maxClusterRadius: 46,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      disableClusteringAtZoom: 12,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const sizeClass = count >= 25 ? 'large' : count >= 8 ? 'medium' : 'small';
        const px = count >= 25 ? 42 : count >= 8 ? 36 : 30;
        return L.divIcon({
          html: `<div class="cc-cluster ${sizeClass}" style="width:${px}px;height:${px}px">${count}</div>`,
          className: '',
          iconSize: [px, px]
        });
      }
    });
  }
  return L.layerGroup();
}

function toggleMapClustering() {
  mapPrefs.clusterPins = !mapPrefs.clusterPins;
  saveMapPrefs();
  if (map) {
    if (markersLayer) {
      markersLayer.clearLayers();
      map.removeLayer(markersLayer);
    }
    markersLayer = createMarkersLayer().addTo(map);
    renderMapMarkers(false);
  }
  showToast(mapPrefs.clusterPins ? '🗺️ Pin clumping (clustering) turned ON.' : '🗺️ Pin clumping turned OFF — showing all individual pins.');
  if (document.getElementById('modalBackdrop')?.classList.contains('open')) {
    openSettingsModal('general');
  }
}

// --- BOOT v6.7 BILLING, AUDIO, BACK-BUTTON NAV & APP ---
if (!IS_LIVE) loadDemoQuota();
initPlayBilling();

CCAudio.initAudioHooks();
initBackButtonNav();

initPWAAndDeepLinks();
bootApp();
