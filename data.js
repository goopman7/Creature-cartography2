/**
 * ============================================================================
 * CREATURE CARTOGRAPHY — EDITABLE CRYPTIDS, RANKS, TITLES & DEMO SEED DATA
 * ============================================================================
 * Want to add a 10th cryptid card, change lore, or add new unlockable titles?
 * Edit the arrays right here — the rest of the app updates automatically!
 */

window.CC_DATA = {
  CATEGORIES: [
    {
      id: 'mothman',
      name: 'Mothman',
      classification: 'Winged Harbinger',
      color: '#ef4444',
      threat: 'High',
      activity: 'Nocturnal / Pre-Disaster',
      habitat: 'Industrial Ruins, Bridges, Appalachian Ridges',
      traits: ['Glowing Red Eyes', '10-Foot Wingspan', 'Silent Vertical Takeoff', 'Metallic Clicking'],
      teaser: 'Towering winged figure with hypnotic crimson eyes spotted near bridges and power grids.',
      lore: 'First widely documented in Point Pleasant, West Virginia in November 1966 near the TNT bunkers, Mothman is described as a seven-foot bipedal humanoid with massive folded wings and glowing red eyes set directly into its chest. Sightings frequently precede structural collapses and electrical anomalies across Appalachia and the Midwest.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 22C24 12 8 10 6 24c0 10 12 16 18 16l2 14h12l2-14c6 0 18-6 18-16-2-14-18-12-26-2z" fill="#ef4444" fill-opacity="0.22" stroke="#ef4444" stroke-width="2.5"/><circle cx="27" cy="27" r="3" fill="#ff4d4d"/><circle cx="37" cy="27" r="3" fill="#ff4d4d"/><path d="M28 16l-4-6M36 16l4-6" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'bigfoot',
      name: 'Bigfoot / Sasquatch',
      classification: 'Relict Hominid',
      color: '#22c55e',
      threat: 'Moderate',
      activity: 'Crepuscular / Forested',
      habitat: 'Pacific Northwest, Appalachian Hollows, Deep Timber',
      traits: ['16-Inch Footprints', 'Wood Knocking', 'Infrasound Howls', '7-9 Ft Stature'],
      teaser: 'Elusive towering forest bipedal hominid known for deep vocalizations and tree-knock communication.',
      lore: 'Spanning Indigenous oral traditions across North America and thousands of modern forestry encounters, Sasquatch exhibits heavy sagittal-crest anatomy, broad shoulders, and extraordinary stealth in dense old-growth canopies. Trackways frequently show mid-tarsal breaks and five-foot stride lengths.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M22 46c-2-10 1-24 10-26 9 2 12 16 10 26-2 7-5 10-10 10s-8-3-10-10z" fill="#22c55e" fill-opacity="0.2" stroke="#22c55e" stroke-width="2.5"/><circle cx="23" cy="14" r="3" fill="#22c55e"/><circle cx="30" cy="11" r="3.2" fill="#22c55e"/><circle cx="37" cy="12" r="2.8" fill="#22c55e"/><circle cx="43" cy="16" r="2.5" fill="#22c55e"/><circle cx="47" cy="22" r="2" fill="#22c55e"/></svg>'
    },
    {
      id: 'dogman',
      name: 'Dogman',
      classification: 'Bipedal Canid',
      color: '#f59e0b',
      threat: 'Extreme',
      activity: 'Late Night / Rural Roads',
      habitat: 'Midwest Farmland, Pine Barrens, Creek Corridors',
      traits: ['Digitigrade Legs', 'Amber Eye Shine', '7-Foot Upright Gait', 'Guttural Growl'],
      teaser: 'Upright wolf-headed apex predator reported pacing vehicles along rural wooded highways.',
      lore: 'Prominent across Michigan, Wisconsin (Bray Road), Kentucky, and the Land Between the Lakes, Dogman combines muscular humanoid shoulders and clawed hands with a distinctly lupine head and hock-jointed hind legs. Witnesses consistently report intense territorial intimidation displays.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M16 12l8 12h16l8-12 2 22-10 16H24L14 34l2-22z" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-width="2.5" stroke-linejoin="round"/><circle cx="25" cy="31" r="2.8" fill="#fbbf24"/><circle cx="39" cy="31" r="2.8" fill="#fbbf24"/><path d="M27 42h10" stroke="#fcd34d" stroke-width="2.2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'spirits',
      name: 'Ghosts / Demons / Angels',
      classification: 'Metaphysical Entity',
      color: '#a855f7',
      threat: 'Variable',
      activity: 'Continuous / Threshold Hours',
      habitat: 'Historic Asylums, Battlefields, Sacred & Liminal Sites',
      traits: ['Cold Spots (-15°F)', 'EMF Spikes', 'EVP Manifestation', 'Luminous or Shadow Forms'],
      teaser: 'Spectral apparitions, malevolent attachments, and radiant non-corporeal encounters.',
      lore: 'Encompassing residual hauntings, intelligent spirit interactions, oppressive shadow entities, and rare radiant angelic visitations. Field investigators document sudden battery drains, anomalous thermal silhouettes, and unexplained acoustic phenomena at sites of intense historical emotion.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 10c-11 0-18 8-18 20v22l6-5 6 5 6-5 6 5 6-5 6 5V30c0-12-7-20-18-20z" fill="#a855f7" fill-opacity="0.2" stroke="#a855f7" stroke-width="2.5"/><circle cx="26" cy="28" r="2.6" fill="#e9d5ff"/><circle cx="38" cy="28" r="2.6" fill="#e9d5ff"/><path d="M22 10c4-4 16-4 20 0" stroke="#d8b4fe" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'aliens',
      name: 'Aliens / Otherworldly',
      classification: 'Non-Human Intelligence',
      color: '#06b6d4',
      threat: 'Unknown',
      activity: 'Nocturnal / Remote Basins',
      habitat: 'Desert Ranges, Rural Pastures, Military Perimeters',
      traits: ['Missing Time', 'Vehicle Electrical Stall', 'Telepathic Impressions', 'Bioluminescent Craft'],
      teaser: 'Close encounters of the third kind, translucent beings, and high-strangeness landings.',
      lore: 'From desert crash retrievals and rural pasture landings to close-range encounters with pale, large-eyed or tall mantis-like entities. Incidents frequently co-occur with radio static, compass deflection, and unexplained physiological marks.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 10C19 10 14 21 17 34c2 10 10 20 15 20s13-10 15-20c3-13-2-24-15-24z" fill="#06b6d4" fill-opacity="0.2" stroke="#06b6d4" stroke-width="2.5"/><ellipse cx="24" cy="31" rx="5.5" ry="3.2" transform="rotate(24 24 31)" fill="#67e8f9"/><ellipse cx="40" cy="31" rx="5.5" ry="3.2" transform="rotate(-24 40 31)" fill="#67e8f9"/></svg>'
    },
    {
      id: 'sky',
      name: 'Sky Anomalies',
      classification: 'Aerial Phenomenon (UAP)',
      color: '#38bdf8',
      threat: 'Low–High',
      activity: 'Clear Nights / Coastal Horizons',
      habitat: 'Mountain Valleys, Coastal Corridors, Airspace Chokepoints',
      traits: ['Instantaneous Acceleration', 'Silent Black Triangles', 'Plasma Orbs', 'No Radar Return'],
      teaser: 'Unidentified aerial formations, silent V-shaped craft, and glowing atmospheric plasma orbs.',
      lore: 'Documented by commercial pilots, coastal radar crews, and mountain observers alike, Sky Anomalies demonstrate trans-medium motion, right-angle turns at hypersonic speeds, and hovering light formations such as the Phoenix Lights and Hessdalen Valley plasmas.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><ellipse cx="32" cy="34" rx="22" ry="8" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8" stroke-width="2.5"/><path d="M21 31c2-8 20-8 22 0" stroke="#7dd3fc" stroke-width="2.5"/><circle cx="20" cy="35" r="2" fill="#e0f2fe"/><circle cx="32" cy="37" r="2" fill="#e0f2fe"/><circle cx="44" cy="35" r="2" fill="#e0f2fe"/></svg>'
    },
    {
      id: 'faefolk',
      name: 'Faefolk',
      classification: 'Sylvan / Liminal Folk',
      color: '#ec4899',
      threat: 'Trickster',
      activity: 'Twilight / Solstices',
      habitat: 'Ancient Groves, Stone Circles, Misty Glens & Creeks',
      traits: ['Fairy Rings', 'Phantom Music', 'Spatial Disorientation', 'Flickering Will-o-Wisps'],
      teaser: 'Ancient woodland beings tied to mushroom rings, phantom bells, and distorted trail perception.',
      lore: 'Rooted in Celtic, Nordic, and Appalachian mountain folklore, Faefolk encounters involve shimmering miniature lights, sudden silence in the woods, misplaced trails, and fleeting glimpses of luminous figures near elder trees, springs, and moss-covered boulders.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 32C18 14 8 18 12 30c3 8 12 6 20 2zm0 0c14-18 24-14 20-2-3 8-12 6-20 2z" fill="#ec4899" fill-opacity="0.22" stroke="#ec4899" stroke-width="2.3"/><path d="M32 32c-10 4-14 14-8 18 5 3 8-6 8-18zm0 0c10 4 14 14 8 18-5 3-8-6-8-18z" fill="#f472b6" fill-opacity="0.2" stroke="#f472b6" stroke-width="2"/><circle cx="32" cy="21" r="4" fill="#fbcfe8"/></svg>'
    },
    {
      id: 'sea',
      name: 'Sea Anomalies',
      classification: 'Abyssal / Aquatic Cryptid',
      color: '#3b82f6',
      threat: 'Moderate–High',
      activity: 'Dawn / Deep Water Thermal Shifts',
      habitat: 'Deep Rift Lakes, Tidal Rivers, Continental Shelves',
      traits: ['Multi-Hump Wakes', 'Unexplained Sonar Targets', 'Submerged Vocalizations', 'Long-Necked Silhouettes'],
      teaser: 'Plesiosaur-like lake leviathans, giant river serpents, and deep-ocean sonar anomalies.',
      lore: 'From Loch Ness and Lake Champlain to Georgia tidal rivers and Antarctic trenches, aquatic anomalies produce massive displacement wakes against the current, deep sonar echoes, and fleeting serpentine silhouettes breaching in flat calm water.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M10 42c6-12 12-12 16 0 6-14 12-14 16 0 4-10 6-24 12-24 3 0 4 4 1 6" stroke="#3b82f6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 48c8 4 16-4 24 0s16-4 24 0" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round"/></svg>'
    },
    {
      id: 'weird',
      name: 'Weird Happenings',
      classification: 'High Strangeness',
      color: '#eab308',
      threat: 'Unpredictable',
      activity: 'Sporadic / Portal Zones',
      habitat: 'Ranch Basins, Forest Triangles, Abandoned Highways',
      traits: ['Time Slips', 'Phantom Structures', 'Gravity / Compass Drift', 'Oz Factor Silence'],
      teaser: 'Time slips, vanishing roads, unexplained electromagnetic domes, and reality-bending zones.',
      lore: 'Reserved for unclassifiable high-strangeness events that defy single-creature taxonomy—such as the Oz Factor (total sudden environmental silence), roads that loop impossibly, portals over remote basins, and inexplicable acoustic booms.',
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 10c12 0 22 10 22 22S44 54 32 54 10 44 10 32c0-9 7-16 16-16 7 0 12 5 12 12 0 5-4 8-8 8-3 0-5-2-5-5" stroke="#eab308" stroke-width="2.8" stroke-linecap="round"/><circle cx="32" cy="31" r="3" fill="#fef08a"/></svg>'
    }
  ],

  RANKS: [
    { level: 1, name: 'Rookie Spotter', minUpvotes: 0, minReports: 0, minLogs: 0, minHours: 0, badge: '🥉' },
    { level: 2, name: 'Field Tracker', minUpvotes: 5, minReports: 2, minLogs: 2, minHours: 5, badge: '🥈' },
    { level: 3, name: 'Anomaly Cartographer', minUpvotes: 15, minReports: 4, minLogs: 4, minHours: 15, badge: '🧭' },
    { level: 4, name: 'Cryptid Archivist', minUpvotes: 35, minReports: 8, minLogs: 8, minHours: 40, badge: '📜' },
    { level: 5, name: 'Apex Investigator', minUpvotes: 75, minReports: 15, minLogs: 15, minHours: 100, badge: '👑' }
  ],

  TITLES: [
    { id: 'night_owl', name: 'Night Owl', req: 'Log 10+ Investigation Hours', check: (s) => s.hours >= 10 },
    { id: 'crowd_verified', name: 'Crowd Verified', req: 'Earn 15+ Sighting Upvotes', check: (s) => s.upvotes >= 15 },
    { id: 'chronicler', name: 'Chronicler of the Unseen', req: 'Record 4+ Personal Field Logs', check: (s) => s.logs >= 4 },
    { id: 'cartographer_eye', name: "Cartographer's Eye", req: 'Submit 4+ Sighting Reports', check: (s) => s.reports >= 4 },
    { id: 'uncat_pioneer', name: 'Uncatalogued Pioneer', req: 'Report 1+ Uncatalogued Cryptid', check: (s) => s.uncatReports >= 1 },
    { id: 'deep_woods', name: 'Deep Woods Veteran', req: 'Log 25+ Investigation Hours', check: (s) => s.hours >= 25 },
    { id: 'field_commander', name: 'Field Commander', req: 'Lead or Form a Hunting Party', check: (s) => s.partiesLed >= 1 },
    { id: 'myth_hunter', name: 'Myth Hunter', req: 'Earn 35+ Upvotes or Rank 4', check: (s) => s.upvotes >= 35 || s.rankLevel >= 4 }
  ],

  SEED_AGENTS: [
    { id: 'nightscout', handle: '@NightScout', name: 'Lead Developer (You)', initials: 'NS', color: '#0284c7', region: 'North Georgia / Appalachia', gear: 'FLIR Thermal, K-II EMF Meter, Parabolic Mic', bio: 'App founder & field cartographer mapping Appalachian ridges and nocturnal anomalies.', isPrivate: false, accessGranted: true, equippedTitle: 'night_owl', isAdmin: true, isBanned: false, banReason: '', baseUpvotes: 14, baseReports: 3, baseUncatReports: 0, baseLogs: 3, baseHours: 14 },
    { id: 'pointpleasant_v', handle: '@BridgeWatchWV', name: 'Valerie Mercer', initials: 'VM', color: '#ef4444', region: 'Point Pleasant, WV', gear: 'Night-Vision Monocular, Geiger Counter, Trail Cams', bio: 'Tracking Ohio River Valley winged anomalies and TNT bunker EMF spikes.', isPrivate: false, accessGranted: true, equippedTitle: 'crowd_verified', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 42, baseReports: 9, baseUncatReports: 2, baseLogs: 11, baseHours: 54 },
    { id: 'cascadia_pine', handle: '@CascadiaPine', name: 'Marcus Hale', initials: 'MH', color: '#22c55e', region: 'Humboldt County, CA', gear: 'Plaster Casting Kit, Acoustic Recorder, Topo GPS', bio: 'Former timber cruiser documenting bipedal trackways and wood knocks.', isPrivate: false, accessGranted: true, equippedTitle: 'deep_woods', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 58, baseReports: 12, baseUncatReports: 1, baseLogs: 14, baseHours: 82 },
    { id: 'greatlakes_recon', handle: '@GreatLakesRecon', name: 'Devon Kowalski', initials: 'DK', color: '#f59e0b', region: 'Elkhorn, WI', gear: 'Thermal Scope, Dash Array, Audio Lures', bio: 'Private researcher cataloging Bray Road and Michigan bipedal canid sightings.', isPrivate: true, accessGranted: false, equippedTitle: 'myth_hunter', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 39, baseReports: 7, baseUncatReports: 1, baseLogs: 9, baseHours: 47 },
    { id: 'waverly_echo', handle: '@WaverlyEcho', name: 'Elena Vance', initials: 'EV', color: '#a855f7', region: 'Louisville, KY', gear: 'REM-Pod, Full-Spectrum Camera, Spirit Box', bio: 'Spectral acoustics analyst mapping cold-spot corridors.', isPrivate: false, accessGranted: true, equippedTitle: 'chronicler', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 31, baseReports: 6, baseUncatReports: 0, baseLogs: 12, baseHours: 49 },
    { id: 'skywatch_alpha', handle: '@SkywatchAlpha', name: 'Lt. Ray Alvarez', initials: 'RA', color: '#38bdf8', region: 'Sedona, AZ', gear: 'ADS-B Receiver, Dual IR Telescope, SDR', bio: 'Restricted dossier. Logging high-altitude luminous formations.', isPrivate: true, accessGranted: false, equippedTitle: 'field_commander', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 81, baseReports: 16, baseUncatReports: 3, baseLogs: 18, baseHours: 112 },
    { id: 'highland_mist', handle: '@HighlandMist', name: 'Fiona MacLeod', initials: 'FM', color: '#ec4899', region: 'Isle of Skye, Scotland', gear: 'Binaural Field Mic, Compass', bio: 'Folklore archivist recording liminal glen acoustics and loch wakes.', isPrivate: false, accessGranted: true, equippedTitle: 'chronicler', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 27, baseReports: 5, baseUncatReports: 1, baseLogs: 8, baseHours: 31 },
    { id: 'sonar_drift', handle: '@SonarDrift', name: 'Capt. Owen Briggs', initials: 'OB', color: '#3b82f6', region: 'Darien, GA', gear: 'Side-Scan Sonar, Hydrophone Rig, Drone', bio: 'Marine surveyor investigating Altamaha tidal river anomalies.', isPrivate: false, accessGranted: true, equippedTitle: 'uncat_pioneer', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 46, baseReports: 10, baseUncatReports: 4, baseLogs: 10, baseHours: 64 },
    { id: 'basin_zero', handle: '@BasinZero', name: 'Tessa Holbrook', initials: 'TH', color: '#eab308', region: 'Vernal, UT', gear: 'TriField Meter, RF Spectrum Analyzer', bio: 'Tracking Uinta Basin high-strangeness and localized magnetic anomalies.', isPrivate: false, accessGranted: true, equippedTitle: 'field_commander', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 63, baseReports: 11, baseUncatReports: 2, baseLogs: 13, baseHours: 73 },
    { id: 'pinebarrens_j', handle: '@PineBarrensScout', name: 'Gabe Morales', initials: 'GM', color: '#d97706', region: 'Wharton Forest, NJ', gear: 'Motion IR Cams, Hoof Cast Kit', bio: 'Patrolling South Jersey cedar swamps for uncatalogued sightings.', isPrivate: false, accessGranted: true, equippedTitle: 'uncat_pioneer', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 22, baseReports: 5, baseUncatReports: 3, baseLogs: 5, baseHours: 24 },
    { id: 'nordic_anomaly', handle: '@NordicAnomaly', name: 'Soren Lindqvist', initials: 'SL', color: '#06b6d4', region: 'Hessdalen, Norway', gear: 'All-Sky Optical Rig, Magnetometer', bio: 'Private Scandinavian observatory tracking atmospheric plasma orbs.', isPrivate: true, accessGranted: false, equippedTitle: 'night_owl', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 33, baseReports: 7, baseUncatReports: 1, baseLogs: 9, baseHours: 45 },
    { id: 'blue_ridge_k', handle: '@BlueRidgeEcho', name: 'Hannah Boone', initials: 'HB', color: '#10b981', region: 'Asheville, NC', gear: 'Thermal Monocular, Ham Radio', bio: 'Documenting Pisgah National Forest anomalies and ridge trackways.', isPrivate: false, accessGranted: true, equippedTitle: 'cartographer_eye', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 19, baseReports: 5, baseUncatReports: 1, baseLogs: 6, baseHours: 22 }
  ],

  SEED_SIGHTINGS: [
    { id: 's1', category: 'mothman', title: 'TNT Bunker Winged Silhouette', location: 'Point Pleasant, WV', lat: 38.8942, lng: -82.1268, date: '2026-11-18', agentId: 'pointpleasant_v', upvotes: 19, desc: 'Seven-foot slate-grey silhouette rose vertically over Igloo #14 with two unblinking crimson eyes.' },
    { id: 's2', category: 'mothman', title: 'O’Hare Perimeter Rooftop Perch', location: 'Chicago, IL', lat: 41.9742, lng: -87.9073, date: '2026-10-29', agentId: 'greatlakes_recon', upvotes: 14, desc: 'Massive bat-winged figure launched silently off a hangar roof into low cloud cover.' },
    { id: 's4', category: 'mothman', title: 'Tallulah Gorge Span Red Eyes', location: 'Tallulah Falls, GA', lat: 34.7393, lng: -83.3935, date: '2026-12-03', agentId: 'nightscout', upvotes: 6, desc: 'Perched on a dead pine above the gorge rim at 11:40 PM; emitted a rapid metallic chirp before dropping into the canyon.' },
    { id: 's6', category: 'bigfoot', title: 'Bluff Creek Sandbar Trackway', location: 'Orleans, CA', lat: 41.4414, lng: -123.6625, date: '2026-11-04', agentId: 'cascadia_pine', upvotes: 24, desc: 'Fourteen consecutive 16.5-inch barefoot impressions with clear dermal ridges crossing wet silt.' },
    { id: 's7', category: 'bigfoot', title: 'Blue Ridge Wood-Knock Exchange', location: 'Blue Ridge, GA', lat: 34.8639, lng: -84.3241, date: '2026-11-27', agentId: 'nightscout', upvotes: 5, desc: 'Three deliberate heavy timber knocks answered from opposing ridges at 2:10 AM, followed by a sub-bass howl.' },
    { id: 's11', category: 'dogman', title: 'Bray Road Ditchline Stalker', location: 'Elkhorn, WI', lat: 42.6525, lng: -88.4906, date: '2026-11-21', agentId: 'greatlakes_recon', upvotes: 21, desc: 'Hunched canine-headed creature rose from all fours to over seven feet tall in high beams.' },
    { id: 's14', category: 'dogman', title: 'Chattahoochee Creek Bank Figure', location: 'Helen, GA', lat: 34.7015, lng: -83.7316, date: '2026-12-08', agentId: 'blue_ridge_k', upvotes: 9, desc: 'Pointed ears and muscular shoulders backlit by moonlight across the creek bed.' },
    { id: 's15', category: 'spirits', title: 'Waverly Hills 4th Floor Shadow', location: 'Louisville, KY', lat: 38.1306, lng: -85.8424, date: '2026-11-12', agentId: 'waverly_echo', upvotes: 22, desc: 'Dense humanoid shadow crossed the open corridor while ambient temp plunged 17 degrees.' },
    { id: 's20', category: 'aliens', title: 'Roswell Plains Metallic Hover', location: 'Roswell, NM', lat: 33.5943, lng: -104.5230, date: '2026-11-01', agentId: 'skywatch_alpha', upvotes: 20, desc: 'Vehicle electrical systems died as a seamless silver disc hovered above the scrubland for 90 seconds.' },
    { id: 's23', category: 'sky', title: 'Phoenix Ridge Silent V-Formation', location: 'Phoenix, AZ', lat: 33.4484, lng: -112.0740, date: '2026-11-29', agentId: 'skywatch_alpha', upvotes: 27, desc: 'Seven steady amber orbs drifted over South Mountain blocking out stars behind a dark chevron.' },
    { id: 's24', category: 'sky', title: 'Hessdalen Valley Plasma Sphere', location: 'Hessdalen, Norway', lat: 62.8256, lng: 11.1965, date: '2026-11-15', agentId: 'nordic_anomaly', upvotes: 23, desc: 'Brilliant white-blue plasma orb oscillated above the ridge for 18 minutes before accelerating vertically.' },
    { id: 's27', category: 'faefolk', title: 'Fairy Glen Phantom Flute & Mist', location: 'Isle of Skye, Scotland', lat: 57.5836, lng: -6.3228, date: '2026-10-22', agentId: 'highland_mist', upvotes: 16, desc: 'Circular ring of luminous pale-blue motes drifted around the basalt mounds with unplaceable chimes.' },
    { id: 's30', category: 'faefolk', title: 'Amicalola Creek Shimmering Lanterns', location: 'Dawsonville, GA', lat: 34.5653, lng: -84.2494, date: '2026-12-06', agentId: 'nightscout', upvotes: 3, desc: 'Cluster of hovering golden sparks circled a fallen hemlock while all insect noise stopped.' },
    { id: 's31', category: 'sea', title: 'Urquhart Bay Triple-Hump Wake', location: 'Loch Ness, Scotland', lat: 57.3229, lng: -4.4244, date: '2026-11-10', agentId: 'highland_mist', upvotes: 22, desc: 'Three dark glossy arcs broke the glassy surface moving briskly against the wind.' },
    { id: 's35', category: 'weird', title: 'Uinta Basin Electromagnetic Dome', location: 'Ballard, UT', lat: 40.2580, lng: -109.8880, date: '2026-11-26', agentId: 'basin_zero', upvotes: 25, desc: 'GPS receivers jumped 400 meters south simultaneously beside a shimmering vertical column.' },
    // 14 Uncatalogued Cryptids (?)
    { id: 'u1', category: 'uncatalogued', uncatName: 'Jersey Devil', title: 'Wharton Cedar Swamp Winged Hoofprints', location: 'Pine Barrens, NJ', lat: 39.7082, lng: -74.6443, date: '2026-11-14', agentId: 'pinebarrens_j', upvotes: 18, desc: 'Cloven hoofprints ended abruptly beside a screeching bat-winged equine silhouette.' },
    { id: 'u2', category: 'uncatalogued', uncatName: 'Chupacabra', title: 'El Yunque Spine-Backed Leaper', location: 'Canóvanas, Puerto Rico', lat: 18.3780, lng: -65.9013, date: '2026-10-27', agentId: 'skywatch_alpha', upvotes: 15, desc: 'Four-foot reptilian-spined creature cleared a seven-foot fence in a single bound.' },
    { id: 'u3', category: 'uncatalogued', uncatName: 'Wendigo', title: 'Quetico Frost-Breath Gaunt Stalker', location: 'Atikokan, Ontario', lat: 48.5500, lng: -91.4500, date: '2026-11-22', agentId: 'greatlakes_recon', upvotes: 20, desc: 'Emaciated nine-foot silhouette mimicked a human call from deep spruce timber.' },
    { id: 'u4', category: 'uncatalogued', uncatName: 'Fresno Nightcrawler', title: 'Yosemite Foothills Bipedal Strider', location: 'Fresno, CA', lat: 36.8252, lng: -119.7029, date: '2026-10-09', agentId: 'cascadia_pine', upvotes: 16, desc: 'Two pale armless three-foot figures glided across a security cam driveway.' },
    { id: 'u5', category: 'uncatalogued', uncatName: 'Flatwoods Monster', title: 'Braxton County Brazen-Skirt Hoverer', location: 'Flatwoods, WV', lat: 38.7226, lng: -80.6512, date: '2026-09-25', agentId: 'pointpleasant_v', upvotes: 17, desc: 'Spade-headed glowing-eyed entity floated silently above the hilltop mist.' },
    { id: 'u6', category: 'uncatalogued', uncatName: 'Altamaha-ha', title: 'Darien Tidal Channel Sturgeon-Serpent', location: 'Darien, GA', lat: 31.3702, lng: -81.4340, date: '2026-11-30', agentId: 'sonar_drift', upvotes: 21, desc: 'Twenty-five-foot ridged river cryptid surfaced beside shrimp boats near Butler Island.' },
    { id: 'u7', category: 'uncatalogued', uncatName: 'Bunyip', title: 'Murray Billabong Roaring Ambush', location: 'Mildura, Australia', lat: -34.1855, lng: 142.1625, date: '2026-10-14', agentId: 'sonar_drift', upvotes: 13, desc: 'Deep booming vocalization shook the reed banks before a dark tusked aquatic head submerged.' },
    { id: 'u8', category: 'uncatalogued', uncatName: 'Mongolian Death Worm', title: 'South Gobi Dune Surge', location: 'Dalanzadgad, Mongolia', lat: 43.5708, lng: 104.4250, date: '2026-09-18', agentId: 'basin_zero', upvotes: 19, desc: 'Crimson segmented sand-burrower breached after a storm with antenna static discharge.' },
    { id: 'u9', category: 'uncatalogued', uncatName: 'Beast of Gévaudan', title: 'Lozère Ridge Black-Striped Predator', location: 'Mende, France', lat: 44.5186, lng: 3.5019, date: '2026-08-25', agentId: 'highland_mist', upvotes: 14, desc: 'Massive rust-furred wolf-hyena hybrid with a black dorsal stripe stood atop a stone wall.' },
    { id: 'u10', category: 'uncatalogued', uncatName: 'Thunderbird', title: 'Black Forest Rim Giant Raptor', location: 'Coudersport, PA', lat: 41.7745, lng: -78.0206, date: '2026-10-31', agentId: 'pinebarrens_j', upvotes: 16, desc: 'Dark raptor with a wingspan wider than a two-lane highway cast a shadow across the ridge.' },
    { id: 'u11', category: 'uncatalogued', uncatName: 'Hodag', title: 'Rhinelander Pine-Stump Horned Beast', location: 'Rhinelander, WI', lat: 45.6366, lng: -89.4121, date: '2026-09-11', agentId: 'greatlakes_recon', upvotes: 10, desc: 'Low-slung horned beast with dorsal spines slipped beneath an old logging bridge.' },
    { id: 'u12', category: 'uncatalogued', uncatName: 'Loveland Frogman', title: 'Little Miami River Guardrail Amphibian', location: 'Loveland, OH', lat: 39.2689, lng: -84.2638, date: '2026-10-04', agentId: 'pointpleasant_v', upvotes: 14, desc: 'Four-foot upright leathery amphibian vaulted cleanly off the guardrail into the river.' },
    { id: 'u13', category: 'uncatalogued', uncatName: 'Dover Demon', title: 'Farm Street Stone-Wall Crawler', location: 'Dover, MA', lat: 42.2459, lng: -71.2823, date: '2026-11-03', agentId: 'pinebarrens_j', upvotes: 15, desc: 'Hairless tendril-fingered creature with oversized glowing orange eyes gripped a roadside wall.' },
    { id: 'u14', category: 'uncatalogued', uncatName: 'Ningen', title: 'Southern Ocean Sub-Surface Humanoid', location: 'Antarctic Peninsula', lat: -64.8255, lng: -62.8500, date: '2026-09-01', agentId: 'sonar_drift', upvotes: 22, desc: 'Blinding-white 60-foot finned humanoid form glided parallel beneath clear pack-ice water.' }
  ],

  SEED_PARTIES: [
    {
      id: 'p1', name: 'Appalachian Night Watch', category: 'mothman', region: 'Point Pleasant, WV / Blue Ridge',
      lat: 38.8942, lng: -82.1268, leaderId: 'pointpleasant_v', inviteOnly: true, inviteCode: 'CC-MOTH',
      members: ['pointpleasant_v', 'blue_ridge_k'], pendingRequests: [],
      desc: 'Invite-only nocturnal sweep of Ohio River bunkers and bridges. Demo code: CC-MOTH.',
      messages: [
        { id: 'pm1', agentId: 'pointpleasant_v', time: '22:14', text: 'Bunker perimeter thermal check complete. EMF spiked to 3.8 mG near Igloo 14.' },
        { id: 'pm2', agentId: 'blue_ridge_k', time: '22:19', text: 'Dropping waypoint at the north ridge overlook.', coords: { lat: 38.902, lng: -82.118, label: 'North Ridge Overlook' } }
      ]
    },
    {
      id: 'p2', name: 'Cascadia Trackers', category: 'bigfoot', region: 'Northern California / Oregon',
      lat: 41.4414, lng: -123.6625, leaderId: 'cascadia_pine', inviteOnly: false, inviteCode: '',
      members: ['cascadia_pine', 'nightscout', 'blue_ridge_k'], pendingRequests: [],
      desc: 'Open forestry unit running acoustic arrays and track-casting expeditions.',
      messages: [
        { id: 'pm3', agentId: 'cascadia_pine', time: '19:40', text: 'Audio recorder #4 picked up three wood knocks near Bluff Creek bend.' }
      ]
    },
    {
      id: 'p3', name: 'Skinwalker Perimeter Unit', category: 'weird', region: 'Uinta Basin, UT',
      lat: 40.2580, lng: -109.8880, leaderId: 'basin_zero', inviteOnly: true, inviteCode: 'CC-SKIN',
      members: ['basin_zero', 'skywatch_alpha'], pendingRequests: [],
      desc: 'Invite-only RF & optical surveillance squad. Demo code: CC-SKIN.',
      messages: [
        { id: 'pm5', agentId: 'basin_zero', time: '23:05', text: '1.6 GHz signal spike detected along the eastern ridge.' }
      ]
    },
    {
      id: 'p4', name: 'Georgia Tidal Sonar Crew', category: 'sea', region: 'Darien / Altamaha River, GA',
      lat: 31.3702, lng: -81.4340, leaderId: 'sonar_drift', inviteOnly: false, inviteCode: '',
      members: ['sonar_drift', 'nightscout'], pendingRequests: [],
      desc: 'Side-scan sonar and hydrophone sweeps hunting Altamaha-ha wake events.',
      messages: [
        { id: 'pm6', agentId: 'sonar_drift', time: '06:15', text: 'Launching at slack tide near Butler Island.', coords: { lat: 31.3702, lng: -81.4340, label: 'Butler Island Channel' } }
      ]
    }
  ],

  SEED_LOGS: [
    { id: 'l1', title: 'Tallulah Gorge Nocturnal Acoustic Sweep', category: 'mothman', location: 'Tallulah Falls, GA', date: '2026-12-03', hours: 5.5, notes: 'Parabolic mic along north overlook; logged metallic chirping at 11:40 PM.' },
    { id: 'l2', title: 'Blue Ridge Hollows Ridge-Knock Stakeout', category: 'bigfoot', location: 'Blue Ridge, GA', date: '2026-11-27', hours: 4.5, notes: 'Three clear timber knocks returned from west saddle around 2:10 AM.' },
    { id: 'l3', title: 'Amicalola Creek Twilight Wisp Watch', category: 'faefolk', location: 'Dawsonville, GA', date: '2026-12-06', hours: 4.0, notes: 'Four minutes of total Oz-factor silence with flickering golden sparks.' }
  ],

  SEED_DMS: {
    pointpleasant_v: {
      unread: 1,
      messages: [
        { id: 'd1', from: 'pointpleasant_v', time: '21:18', text: 'Saw your Tallulah Gorge report! Use invite code CC-MOTH to join Appalachian Night Watch.', coords: { lat: 38.8942, lng: -82.1268, label: 'TNT Bunker Igloo #14' } }
      ]
    }
  },

  SEED_FLAGS: [
    { id: 'f1', sightingId: 's2', reporterId: 'blue_ridge_k', reason: 'Possible commercial drone / misidentified owl — needs admin review', date: '2026-12-14' }
  ]
};
