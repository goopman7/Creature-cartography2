/**
 * ============================================================================
 * CREATURE CARTOGRAPHY v2 — DOSSIERS, SUB-CARDS, ARCHIVAL & MODERN SIGHTINGS
 * ============================================================================
 * All dossiers treat documented anomalies as real biological, ecological, or
 * metaphysical phenomena — grounded in eyewitness testimony & primary folklore
 * rather than pop-culture tropes.
 */

window.CC_DATA = {
  PARTY_ROLES: ['Leader', 'Scout', 'Tracker', 'Archivist', 'Comms', 'Guard', 'Recon'],

  CATEGORIES: [
    {
      id: 'mothman',
      name: 'Mothman',
      classification: 'Winged Harbinger',
      color: '#ef4444',
      threat: 'High',
      activity: 'Nocturnal / Pre-Disaster',
      habitat: 'Industrial Ruins, Suspension Bridges, Appalachian Ridges',
      traits: ['Reflective Crimson Eyes', '10-Foot Wingspan', 'Silent Vertical Ascent', 'High-Pitched Metallic Chirp'],
      teaser: 'Towering bipedal winged entity with crimson eye-shine documented near bridges, power grids, and bunkers.',
      lore: 'First extensively documented around the World War II TNT munitions bunkers north of Point Pleasant, West Virginia in November 1966, this seven-foot slate-grey winged being demonstrates sustained flight exceeding 100 mph without audible wingbeats. Recurrent sightings cluster around aging infrastructure, river crossings, and industrial corridors immediately prior to severe structural or electrical events.',
      strengths: [
        'Near-silent vertical liftoff and sustained high-speed aerial pursuit',
        'Acute nocturnal vision with intense crimson bioluminescent or reflective eye-shine',
        'Localized electromagnetic interference causing radio distortion and battery drain'
      ],
      warnings: [
        'Prolonged direct eye contact frequently induces acute conjunctivitis, photophobia, and disorientation',
        'Avoid standing exposed on bridges, viaducts, or unstable industrial rooftops during active sightings',
        'Log exact structural anomalies or power surges in the vicinity immediately'
      ],
      weaknesses: [
        'Currently Unknown — no verified physical deterrent or vulnerability is established in field records',
        'Observed retreating from sudden high-output directional floodlights and crowded daylight zones (unconfirmed as a true weakness)'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 22C24 12 8 10 6 24c0 10 12 16 18 16l2 14h12l2-14c6 0 18-6 18-16-2-14-18-12-26-2z" fill="#ef4444" fill-opacity="0.22" stroke="#ef4444" stroke-width="2.5"/><circle cx="27" cy="27" r="3" fill="#ff4d4d"/><circle cx="37" cy="27" r="3" fill="#ff4d4d"/><path d="M28 16l-4-6M36 16l4-6" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'bigfoot',
      name: 'Bigfoot / Sasquatch',
      classification: 'Relict Hominid',
      color: '#22c55e',
      threat: 'Moderate–High',
      activity: 'Crepuscular / Deep Forest',
      habitat: 'Pacific Northwest, Appalachian Hollows, Boreal Timber & River Drainages',
      traits: ['15–18 Inch Mid-Tarsal Tracks', 'Timber Knocking', 'Infrasound Vocalizations', '7–9 Ft Bipedal Frame'],
      teaser: 'Elusive towering bipedal forest hominid known for deep vocalizations, tree-knock relays, and unmatched stealth.',
      lore: 'Corroborated across centuries of Indigenous regional accounts and thousands of forestry and hunting reports across North America, Sasquatch displays heavy sagittal-crest cranial morphology, immense upper-body musculature, and flexible mid-tarsal foot anatomy adapted to steep, uneven mountain terrain. Individuals typically avoid confrontation unless territory or juveniles are encroached upon.',
      strengths: [
        'Immense physical strength capable of twisting saplings and hurling heavy boulders as warnings',
        'Sub-audible infrasound vocalizations that induce nausea, dread, and disorientation in humans',
        'Exceptional woodland camouflage, nocturnal mobility, and coordinated flank tracking'
      ],
      warnings: [
        'Do not pursue into dense creek bottoms or caves after hearing warning wood-knocks or rock clacks',
        'Never attempt to separate a juvenile from a family group or corner an individual near bedding sites',
        'Maintain calm, steady retreat along open ridge lines if heavy musk or deep guttural growls occur'
      ],
      weaknesses: [
        'Biological organism — vulnerable to severe blunt trauma, high-energy impact, and Fire',
        'Strong aversion to sustained open flames, heavy smoke, and loud mechanical disruption',
        'Relies heavily on stealth and cover; avoids wide open terrain with high human visibility'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M22 46c-2-10 1-24 10-26 9 2 12 16 10 26-2 7-5 10-10 10s-8-3-10-10z" fill="#22c55e" fill-opacity="0.2" stroke="#22c55e" stroke-width="2.5"/><circle cx="23" cy="14" r="3" fill="#22c55e"/><circle cx="30" cy="11" r="3.2" fill="#22c55e"/><circle cx="37" cy="12" r="2.8" fill="#22c55e"/><circle cx="43" cy="16" r="2.5" fill="#22c55e"/><circle cx="47" cy="22" r="2" fill="#22c55e"/></svg>'
    },
    {
      id: 'dogman',
      name: 'Dogman',
      classification: 'Bipedal Apex Canid',
      color: '#f59e0b',
      threat: 'Extreme',
      activity: 'Late Night / Wooded Corridors',
      habitat: 'Great Lakes Timber, Appalachian Creek Valleys, Pine Barrens, Rural Roads',
      traits: ['Digitigrade Hind Legs', 'Amber/Yellow Tapetum Eye Shine', '7–8 Ft Upright Stance', 'Apex Pursuit Speed'],
      teaser: 'Upright wolf-headed apex predator documented pacing vehicles and intimidating witnesses along rural timber roads.',
      lore: 'Documented from 19th-century Michigan lumber camp records through Bray Road, Land Between the Lakes, and Appalachian creek drainages, Dogman presents a lupine muzzle, pointed ears, broad humanoid shoulders, dexterous clawed forelimbs, and digitigrade hind legs allowing effortless transitions between quadrupedal sprints and upright bipedal strides.',
      strengths: [
        'Explosive acceleration capable of pacing rural vehicles at 40+ mph across rough shoulders',
        'Superior nocturnal olfaction, acute directional hearing, and heavy bone-crushing bite force',
        'High tactical intelligence — repeatedly observed testing perimeter doors, blinds, and vehicle glass'
      ],
      warnings: [
        'Do not exit vehicles or tree stands if an individual is observed stalking the woodline',
        'Avoid direct prolonged staring or aggressive vocal challenges — displays often escalate rapidly',
        'Never investigate lone nocturnal cries mimicking distressed animals or humans without backup'
      ],
      weaknesses: [
        'Biological apex predator — vulnerable to Fire, severe physical trauma, and heavy kinetic deterrence (no pop-culture "silver" requirement)',
        'Sustained bright heat/light sources (flares, vehicle high beams, open fire) frequently force tactical withdrawal',
        'Exact anatomical limits and pack behavior remain partially undocumented'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M16 12l8 12h16l8-12 2 22-10 16H24L14 34l2-22z" fill="#f59e0b" fill-opacity="0.2" stroke="#f59e0b" stroke-width="2.5" stroke-linejoin="round"/><circle cx="25" cy="31" r="2.8" fill="#fbbf24"/><circle cx="39" cy="31" r="2.8" fill="#fbbf24"/><path d="M27 42h10" stroke="#fcd34d" stroke-width="2.2" stroke-linecap="round"/></svg>'
    },
    {
      id: 'spirits',
      name: 'Ghosts / Demons / Angels',
      classification: 'Metaphysical Entities',
      color: '#a855f7',
      threat: 'Variable–Extreme',
      activity: 'Continuous / Threshold Hours',
      habitat: 'Historic Asylums, Battlefields, Ancestral Grounds, Sacred & Liminal Sites',
      traits: ['Localized Cold Spots (-15°F)', 'Rapid EMF & Battery Drain', 'EVP / Acoustic Phenomena', '3 Distinct Sub-Classes'],
      teaser: 'Unified metaphysical dossier covering Ghosts, Demons, and Angels — inspect each sub-card for distinct behaviors and protocols.',
      lore: 'Non-corporeal intelligence falls into three fundamentally distinct classifications that must never be conflated in the field: Ghosts (disembodied human imprints or spirits), Demons (non-human malevolent parasitic entities), and Angels (rare high-order radiant entities). Select a sub-card inside this dossier to review class-specific strengths, warnings, and documented vulnerabilities.',
      strengths: [
        'Non-corporeal transit through physical structures and localized manipulation of ambient thermal/EM fields',
        'Acoustic, visual, and cognitive projection outside standard sensory baselines',
        'Capabilities vary drastically by sub-classification — consult the Ghosts, Demons, and Angels sub-cards below'
      ],
      warnings: [
        'Never provoke, bargain with, or invite unknown metaphysical entities before positive classification',
        'Document baseline EMF, barometric pressure, and ambient temperature before concluding activity',
        'Terminate field sessions immediately if physical scratching, oppressive dread, or attachment symptoms appear'
      ],
      weaknesses: [
        'No physical kinetic weakness — conventional weapons have zero effect',
        'Containment and deterrence depend strictly on sub-type (see Ghosts, Demons, and Angels sub-cards)'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 10c-11 0-18 8-18 20v22l6-5 6 5 6-5 6 5 6-5 6 5V30c0-12-7-20-18-20z" fill="#a855f7" fill-opacity="0.2" stroke="#a855f7" stroke-width="2.5"/><circle cx="26" cy="28" r="2.6" fill="#e9d5ff"/><circle cx="38" cy="28" r="2.6" fill="#e9d5ff"/><path d="M22 10c4-4 16-4 20 0" stroke="#d8b4fe" stroke-width="2" stroke-linecap="round"/></svg>',
      subCards: [
        {
          id: 'ghosts',
          name: 'Ghosts & Apparitions',
          shortName: 'Ghosts',
          classification: 'Disembodied Human Echo / Spirit',
          color: '#c084fc',
          threat: 'Low–Moderate',
          activity: 'Dusk–Dawn / Historical Anniversaries',
          habitat: 'Historic Hospitals, Battlefields, Cemeteries, Old Homesteads',
          traits: ['Localized Cold Plumes', 'Residual Loops', 'Intelligent EVP Responses', 'Full-Body or Mist Forms'],
          teaser: 'Residual imprints and intelligent human spirits tied to sites of intense trauma, memory, or unfinished attachment.',
          lore: 'Divided into residual hauntings (non-interactive environmental recordings replaying past events) and intelligent hauntings (conscious spirits capable of responding to voice, light, and presence). Most are non-hostile, though deeply distressed poltergeist-level disturbances can displace objects and drain human vitality.',
          strengths: [
            'Independent of physical barriers; manifests across decades at fixed anchor sites',
            'Draws ambient thermal and electrical energy, collapsing camera and radio batteries instantly',
            'Capable of direct acoustic imprinting on digital recorders and localized tactile contact'
          ],
          warnings: [
            'Do not remove artifacts, soil, or personal objects from active burial or hospital grounds',
            'Maintain respectful, calm communication — aggressive baiting escalates poltergeist kinetics',
            'Watch team members for sudden exhaustion, vertigo, or uncharacteristic mood swings'
          ],
          weaknesses: [
            'Pure salt boundary lines (traditional folkloric perimeter containment)',
            'Fire and purifying smoke (hearth fire, cedar, frankincense, or white sage cleansing traditions)',
            'Resolving or severing the anchor attachment; physical harm is ineffective'
          ],
          svg: '<svg width="26" height="26" viewBox="0 0 64 64" fill="none"><path d="M32 12c-10 0-16 7-16 18v20l5-4 5 4 6-4 6 4 5-4 5 4V30c0-11-6-18-16-18z" fill="#c084fc" fill-opacity="0.22" stroke="#c084fc" stroke-width="2.5"/><circle cx="26" cy="29" r="2.5" fill="#f3e8ff"/><circle cx="38" cy="29" r="2.5" fill="#f3e8ff"/></svg>'
        },
        {
          id: 'demons',
          name: 'Demons & Malevolent Entities',
          shortName: 'Demons',
          classification: 'Non-Human Parasitic / Infernal Entity',
          color: '#ef4444',
          threat: 'Extreme',
          activity: '3:00–4:00 AM / Escalating Infestation',
          habitat: 'Isolated Sites of Prolonged Cruelty, Abandoned Structures, Attached Objects',
          traits: ['Sulfur or Decay Odors', 'Deceptive Mimicry', 'Physical Scratching (Triads)', 'Oppressive Dread'],
          teaser: 'Predatory non-human entities characterized by deception, mimicry of loved ones, and staged psychological escalation.',
          lore: 'Distinct from human ghosts, demonic entities have never lived as human beings. Historical ecclesiastical records and modern case files describe a calculated progression: initial mimicry (often impersonating children or deceased relatives to invite contact), followed by infestation (foul odors, knocks in threes, sleep disruption), oppression, and attachment.',
          strengths: [
            'Mastery of vocal and visual deception — routinely mimics trusted voices or benign spirits to gain consent',
            'Capable of inflicting real physical marks, violent kinetic force, and prolonged psychological exhaustion',
            'Can detach from a site and follow vulnerable individuals home if explicitly invited or provoked'
          ],
          warnings: [
            'NEVER use spirit boards, provocation challenges, or open invitations in suspected demonic locations',
            'Exit immediately if sudden foul sulfur/rot odors, triad knocks, or unexplained welts/scratches appear',
            'Do not attempt untrained amateur "exorcisms" — refer severe cases to qualified liturgical authorities'
          ],
          weaknesses: [
            'Formal deliverance and exorcism rites conducted within established sacred/liturgical traditions',
            'Consecrated salt, iron thresholds, and steadfast refusal of emotional or verbal engagement',
            'Permanent Destruction: Currently Unknown (can be expelled or bound, not physically killed)'
          ],
          svg: '<svg width="26" height="26" viewBox="0 0 64 64" fill="none"><path d="M16 14c4 10 8 12 16 12s12-2 16-12c2 14 4 24-4 34-4 5-8 8-12 8s-8-3-12-8c-8-10-6-20-4-34z" fill="#ef4444" fill-opacity="0.22" stroke="#ef4444" stroke-width="2.5"/><path d="M23 33l5 3M41 33l-5 3" stroke="#fca5a5" stroke-width="2.5" stroke-linecap="round"/><path d="M26 44c3-2 9-2 12 0" stroke="#fca5a5" stroke-width="2.2" stroke-linecap="round"/></svg>'
        },
        {
          id: 'angels',
          name: 'Angels & Radiant Entities',
          shortName: 'Angels',
          classification: 'Celestial / High-Order Radiant Entity',
          color: '#fbbf24',
          threat: 'Awe-Inducing / Non-Predatory',
          activity: 'Crisis Interventions / Liminal Sightings',
          habitat: 'High Mountain Passes, Disaster Corridors, Battlefields, Sacred Spaces',
          traits: ['Blinding Warm Luminance', 'Overwhelming Peace / Awe', 'Instantaneous Arrival & Vanishing', 'Non-Standard Geometry'],
          teaser: 'Rare luminous celestial beings documented intervening during life-threatening crises or manifesting in overwhelming radiant form.',
          lore: 'Spanning ancient Near Eastern scripture, wartime eyewitness records (such as the 1914 Mons retreat), and modern highway or mountaineering crisis interventions, angelic manifestations range from indistinguishable calm strangers who vanish impossibly to towering radiant forms described with concentric light, multiple wings, or intense golden brilliance.',
          strengths: [
            'Complete mastery over physical space, illumination, and immediate protective intervention',
            'Induces profound stillness, clarity, or awe that instantly halts panic or hostile anomalies',
            'Unaffected by environmental hazards, physical barriers, or human instrumentation'
          ],
          warnings: [
            'Do not attempt to chase, trap, or aggressively photograph radiant manifestations',
            'Distinguish carefully between genuine calm radiant encounters and deceptive light phenomena (UAP plasmas or mimicry)',
            'Record exact time, physical rescue details, and third-party corroboration immediately afterward'
          ],
          weaknesses: [
            'Currently Unknown — no vulnerability or hostile countermeasure exists in historical or modern records'
          ],
          svg: '<svg width="26" height="26" viewBox="0 0 64 64" fill="none"><ellipse cx="32" cy="14" rx="12" ry="4" stroke="#fbbf24" stroke-width="2.4"/><path d="M32 24C20 18 10 22 8 34c8 2 16 0 24-4 8 4 16 6 24 4-2-12-12-16-24-10z" fill="#fbbf24" fill-opacity="0.22" stroke="#fbbf24" stroke-width="2.3"/><path d="M32 24v28" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/></svg>'
        }
      ]
    },
    {
      id: 'aliens',
      name: 'Aliens / Otherworldly',
      classification: 'Non-Human Intelligence (NHI)',
      color: '#06b6d4',
      threat: 'Unknown',
      activity: 'Nocturnal / Remote Basins',
      habitat: 'Desert Ranges, Rural Pastures, Mountain Highways, Military Perimeters',
      traits: ['Missing Time (15m–3h)', 'Vehicle Electrical Kill', 'Non-Verbal Cognitive Impressions', 'Bioluminescent Craft'],
      teaser: 'Close encounters of the third kind, translucent or pale bipedal beings, and localized electromagnetic stalls.',
      lore: 'Encompassing well-documented close encounters from Kelly-Hopkinsville (1955) and the White Mountains (1961) to Varginha (1996) and modern remote pasture landings. Witnesses report grey-skinned, tall pale, or insectoid morphologies operating alongside silent craft that disable ignition systems and distort time perception.',
      strengths: [
        'Advanced electromagnetic suppression capable of stalling vehicles and corrupting digital media',
        'Apparent neuro-cognitive disruption causing temporary paralysis, calm compliance, or missing time',
        'Rapid extraction and non-ballistic movement through low-visibility terrain'
      ],
      warnings: [
        'Never approach landed craft or luminous beams — documented cases include radiation burns and conjunctivitis',
        'Check analog watches against GPS time immediately after any unexplained silence or sudden bright flash',
        'Seek medical evaluation for unexplained skin erythema, nosebleeds, or metallic taste following exposure'
      ],
      weaknesses: [
        'Currently Unknown — biological and technological vulnerabilities are unverified in public field records',
        'Physical entities appear sensitive to bright daylight and avoid sustained multi-witness urban exposure'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 10C19 10 14 21 17 34c2 10 10 20 15 20s13-10 15-20c3-13-2-24-15-24z" fill="#06b6d4" fill-opacity="0.2" stroke="#06b6d4" stroke-width="2.5"/><ellipse cx="24" cy="31" rx="5.5" ry="3.2" transform="rotate(24 24 31)" fill="#67e8f9"/><ellipse cx="40" cy="31" rx="5.5" ry="3.2" transform="rotate(-24 40 31)" fill="#67e8f9"/></svg>'
    },
    {
      id: 'sky',
      name: 'Sky Anomalies',
      classification: 'Aerial Phenomenon (UAP)',
      color: '#38bdf8',
      threat: 'Low–High',
      activity: 'Clear Nights / Coastal Horizons',
      habitat: 'Mountain Valleys, Coastal Airspace, Nuclear & Reservoir Corridors',
      traits: ['Instantaneous Acceleration', 'Silent Black Triangles', 'Sustained Plasma Orbs', 'Trans-Medium Entry'],
      teaser: 'Unidentified aerial formations, silent V-shaped craft, trans-medium objects, and luminous atmospheric orbs.',
      lore: 'Tracked by military radar operators, commercial flight crews, and scientific observatories like Project Hessdalen. Sky Anomalies exhibit flight profiles devoid of sonic booms or visible propulsion—executing instantaneous right-angle vectors, hovering motionless in gale-force winds, and diving cleanly into ocean surfaces.',
      strengths: [
        'Hypersonic acceleration and zero-inertia maneuvering far exceeding conventional aerospace limits',
        'Intermittent radar invisibility combined with strong infrared or optical plasma signatures',
        'Trans-medium capability transitioning directly between atmosphere and deep water'
      ],
      warnings: [
        'NEVER aim handheld lasers at unidentified aerial objects — illegal under aviation law and risks retaliatory optical/RF exposure',
        'Cross-check ADS-B flight trackers, Starlink passes, and weather balloons before logging',
        'Record compass bearing, elevation angle, angular size, and duration using fixed horizon landmarks'
      ],
      weaknesses: [
        'Currently Unknown — no confirmed countermeasure or vulnerability exists'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><ellipse cx="32" cy="34" rx="22" ry="8" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8" stroke-width="2.5"/><path d="M21 31c2-8 20-8 22 0" stroke="#7dd3fc" stroke-width="2.5"/><circle cx="20" cy="35" r="2" fill="#e0f2fe"/><circle cx="32" cy="37" r="2" fill="#e0f2fe"/><circle cx="44" cy="35" r="2" fill="#e0f2fe"/></svg>'
    },
    {
      id: 'faefolk',
      name: 'Faefolk',
      classification: 'Sylvan / Liminal Folk',
      color: '#ec4899',
      threat: 'Trickster–High',
      activity: 'Twilight / Solstices & Equinoxes',
      habitat: 'Ancient Groves, Mountain Springs, Basalt Glens, Old-Growth Hollows',
      traits: ['Spore / Mushroom Rings', 'Unplaceable Bells & Music', 'Spatial Trail Distortion', 'Will-o-Wisp Lights'],
      teaser: 'Ancient liminal woodland beings linked to sudden trail loops, phantom music, and vanishing twilight lights.',
      lore: 'Rooted in continuous Celtic, Nordic, and Appalachian mountain traditions (including the Cherokee Nunnehi and Scottish Sith), Faefolk are neither whimsical cartoons nor harmless folklore. Encounters feature abrupt forest silence, deceptive flickering lights pulling hikers off trail, misplaced personal gear, and severe temporal or spatial distortion.',
      strengths: [
        'Localized perceptual glamour causing well-marked trails and compass bearings to loop or shift',
        'Auditory lures (distant chimes, flutes, familiar voices) leading witnesses into bogs or cliffs',
        'Acute territorial awareness around ancient springs, hawthorn groves, and standing stones'
      ],
      warnings: [
        'Do NOT step inside intact fungal rings, eat wild offerings left in clearings, or follow drifting woodland lights after dusk',
        'Never give your full name or accept verbal deals during high-strangeness woodland encounters',
        'If disoriented on a familiar trail, stop, turn an outer garment inside-out (traditional grounding protocol), and navigate by physical water flow'
      ],
      weaknesses: [
        'Cold-forged raw iron (deeply documented across centuries of primary Celtic, British, and European folkloric records)',
        'Running freshwater crossings and ringing church/iron bells (traditional boundary disruption)',
        'Fire and direct sunlight disperse nocturnal glamour phenomena'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M32 32C18 14 8 18 12 30c3 8 12 6 20 2zm0 0c14-18 24-14 20-2-3 8-12 6-20 2z" fill="#ec4899" fill-opacity="0.22" stroke="#ec4899" stroke-width="2.3"/><path d="M32 32c-10 4-14 14-8 18 5 3 8-6 8-18zm0 0c10 4 14 14 8 18-5 3-8-6-8-18z" fill="#f472b6" fill-opacity="0.2" stroke="#f472b6" stroke-width="2"/><circle cx="32" cy="21" r="4" fill="#fbcfe8"/></svg>'
    },
    {
      id: 'sea',
      name: 'Sea Anomalies',
      classification: 'Abyssal / Aquatic Cryptid',
      color: '#3b82f6',
      threat: 'Moderate–High',
      activity: 'Dawn / Thermocline Shifts',
      habitat: 'Deep Rift Lakes, Tannin Tidal Rivers, Submarine Canyons & Trenches',
      traits: ['Up-Current Multi-Hump Wakes', 'Deep Sonar Contacts', 'Submerged Low-Freq Calls', 'Long-Necked Breaches'],
      teaser: 'Large unrecognized lake leviathans, estuarine sturgeon-serpents, and deep-ocean sonar anomalies.',
      lore: 'Spanning deep glacial rift lakes (Loch Ness, Lake Champlain, Okanagan) to dark tidal rivers and pelagic trenches, aquatic anomalies are consistently logged via side-scan sonar returns, sudden displacement wakes moving counter to wind and tide, and brief dark-skinned breaches during flat calm weather.',
      strengths: [
        'Extreme deep-water endurance and rapid vertical diving below sonar thermoclines',
        'Massive hydrodynamic displacement capable of swamping kayaks and small skiffs',
        'Low-visibility hunting in tannin-stained rivers, peat lakes, and abyssal waters'
      ],
      warnings: [
        'Maintain safe distance in small watercraft when unexplained counter-current wakes appear',
        'Never free-dive or swim over deep drop-offs immediately after unexplained heavy sonar contacts',
        'Keep hydrophones and camera housings tethered — sudden wake surges can capsize unstable vessels'
      ],
      weaknesses: [
        'Biological aquatic organisms — constrained to deep-water corridors, thermoclines, and tidal depths',
        'Known physical vulnerabilities beyond shoreline stranding and acoustic sonar deterrence: Currently Unknown'
      ],
      svg: '<svg width="34" height="34" viewBox="0 0 64 64" fill="none"><path d="M10 42c6-12 12-12 16 0 6-14 12-14 16 0 4-10 6-24 12-24 3 0 4 4 1 6" stroke="#3b82f6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 48c8 4 16-4 24 0s16-4 24 0" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round"/></svg>'
    },
    {
      id: 'weird',
      name: 'Weird Happenings',
      classification: 'High Strangeness',
      color: '#eab308',
      threat: 'Unpredictable',
      activity: 'Sporadic / Portal & Basin Zones',
      habitat: 'Ranch Basins, Mountain Triangles, Isolated Desert & Forest Highways',
      traits: ['Time Slips', 'Phantom Structures', 'Magnetic / GPS Drift', 'Oz Factor Total Silence'],
      teaser: 'Time slips, vanishing roads, unexplained electromagnetic domes, and reality-bending environmental anomalies.',
      lore: 'Reserved for documented high-strangeness events that defy single-species classification: the Oz Factor (abrupt cessation of all insect, bird, and wind sound), multi-witness time slips, GPS coordinates jumping hundreds of meters simultaneously, phantom cabins, and localized sky booms.',
      strengths: [
        'Simultaneous disruption of electronic navigation, clocks, radio signals, and animal behavior',
        'Localized environmental isolation making outside communication temporarily impossible',
        'Unpredictable onset with zero conventional meteorological precursors'
      ],
      warnings: [
        'Always carry a physical liquid-filled compass and paper topo map as backup against GPS drift',
        'Do not enter unexplained structures, stairways, or shimmering atmospheric distortions encountered in remote wilderness',
        'Evacuate the perimeter immediately if total Oz-Factor silence pairs with vertigo or metallic air ionization'
      ],
      weaknesses: [
        'Currently Unknown — phenomenon appears environmental or dimensional rather than biological'
      ],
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
    { id: 'blue_ridge_k', handle: '@BlueRidgeEcho', name: 'Hannah Boone', initials: 'HB', color: '#10b981', region: 'Asheville, NC', gear: 'Thermal Monocular, Ham Radio', bio: 'Documenting Pisgah National Forest anomalies and ridge trackways.', isPrivate: false, accessGranted: true, equippedTitle: 'cartographer_eye', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 19, baseReports: 5, baseUncatReports: 1, baseLogs: 6, baseHours: 22 },
    { id: 'cc_archives', handle: '@AtlasArchives', name: 'Global Field Archives', initials: 'AA', color: '#64748b', region: 'Global Historical Registry', gear: 'Primary Case Files, Newspaper Microfilm, Sonar & Photo Plates', bio: 'Preloaded historical and corroborated modern sighting records verified for the global map.', isPrivate: false, accessGranted: true, equippedTitle: 'chronicler', isAdmin: false, isBanned: false, banReason: '', baseUpvotes: 120, baseReports: 38, baseUncatReports: 14, baseLogs: 0, baseHours: 0 }
  ],

  /**
   * PRELOADED HISTORICAL & MODERN SIGHTINGS (Displayed in BOTH Live Cloud & Demo Mode)
   * Merged alongside live user reports from Supabase so the global map is rich from day one.
   */
  ARCHIVAL_SIGHTINGS: [
    // MOTHMAN (Historical + Modern)
    { id: 'arc_m1', isArchival: true, era: 'Historical', caseCode: 'WV-1966-01', evidenceType: 'Archival Case File', category: 'mothman', title: 'TNT Munitions Bunker Pursuit', location: 'Point Pleasant, WV', lat: 38.8942, lng: -82.1268, date: '1966-11-15', agentId: 'cc_archives', upvotes: 48, desc: 'Two young couples driving past the abandoned WWII TNT bunkers encountered a seven-foot grey winged entity with glowing red eyes that paced their vehicle at over 100 mph down Route 62.' },
    { id: 'arc_m2', isArchival: true, era: 'Historical', caseCode: 'WV-1967-12', evidenceType: 'Pre-Collapse Report', category: 'mothman', title: 'Silver Bridge Span Winged Perch', location: 'Point Pleasant, WV', lat: 38.8428, lng: -82.1422, date: '1967-12-15', agentId: 'cc_archives', upvotes: 37, desc: 'Multiple riverfront witnesses reported a massive dark-winged silhouette perched atop the Ohio River suspension truss in the days preceding the catastrophic eyebar failure.' },
    { id: 'arc_m3', isArchival: true, era: 'Modern', caseCode: 'IL-2024-08', evidenceType: 'Night-Vision Plate', category: 'mothman', title: 'O’Hare Cargo Perimeter Silent Launch', location: 'Chicago, IL', lat: 41.9742, lng: -87.9073, date: '2024-08-22', agentId: 'cc_archives', upvotes: 29, desc: 'Ground-crew workers documented a seven-foot bat-winged humanoid with glowing red eyes dropping off a cargo hangar roof and ascending vertically without audible wingbeats.' },
    { id: 'arc_m4', isArchival: true, era: 'Modern', caseCode: 'GA-2026-11', evidenceType: 'Thermal Capture', category: 'mothman', title: 'Tallulah Gorge Rim Crimson Eyes', location: 'Tallulah Falls, GA', lat: 34.7393, lng: -83.3935, date: '2026-11-18', agentId: 'cc_archives', upvotes: 21, desc: 'Perched atop a dead pine overlooking the gorge rim at 11:40 PM; emitted rapid metallic clicks before gliding silently into the canyon updraft.' },

    // BIGFOOT / SASQUATCH (Historical + Modern)
    { id: 'arc_b1', isArchival: true, era: 'Historical', caseCode: 'CA-1967-10', evidenceType: '16mm Film Frame', category: 'bigfoot', title: 'Bluff Creek Sandbar Encounter', location: 'Orleans, CA', lat: 41.4414, lng: -123.6625, date: '1967-10-20', agentId: 'cc_archives', upvotes: 64, desc: 'Recorded along a sandbar in Six Rivers National Forest; clear bipedal stride with compliant gait, muscular back profile, and 14.5-inch trackways cast in wet silt.' },
    { id: 'arc_b2', isArchival: true, era: 'Historical', caseCode: 'WA-1924-07', evidenceType: 'Archival Case File', category: 'bigfoot', title: 'Ape Canyon Prospector Cabin Siege', location: 'Mount St. Helens, WA', lat: 46.1662, lng: -122.0928, date: '1924-07-11', agentId: 'cc_archives', upvotes: 41, desc: 'Five prospectors barricaded themselves inside their timber cabin overnight after towering hair-covered hominids pounded the walls and hurled boulders from the canyon rim.' },
    { id: 'arc_b3', isArchival: true, era: 'Modern', caseCode: 'GA-2025-10', evidenceType: 'Acoustic Log', category: 'bigfoot', title: 'Cohutta Ridge Wood-Knock Exchange', location: 'Blue Ridge, GA', lat: 34.8639, lng: -84.3241, date: '2025-10-19', agentId: 'cc_archives', upvotes: 26, desc: 'Three deliberate heavy timber knocks answered from opposing saddles at 2:10 AM, followed by a sub-bass infrasound howl that vibrated tent stakes.' },
    { id: 'arc_b4', isArchival: true, era: 'Modern', caseCode: 'WA-2026-04', evidenceType: 'Track Cast Plate', category: 'bigfoot', title: 'Bogachiel River 17-Inch Trackway', location: 'Forks, WA', lat: 47.9012, lng: -124.3821, date: '2026-04-12', agentId: 'cc_archives', upvotes: 23, desc: 'Eleven consecutive barefoot impressions displaying distinct mid-tarsal pressure ridges crossing glacial clay along an overgrown logging grade.' },

    // DOGMAN (Historical + Modern)
    { id: 'arc_d1', isArchival: true, era: 'Historical', caseCode: 'MI-1887-06', evidenceType: 'Archival Case File', category: 'dogman', title: 'Wexford County Lumber Camp Sighting', location: 'Cadillac, MI', lat: 44.2519, lng: -85.4012, date: '1887-06-14', agentId: 'cc_archives', upvotes: 35, desc: 'Two Michigan lumberjacks reported a seven-foot upright entity with a wolf-like head and muscular torso standing erect beside a fallen white pine before bounding into the timber.' },
    { id: 'arc_d2', isArchival: true, era: 'Historical', caseCode: 'WI-1991-10', evidenceType: 'Eyewitness Plate', category: 'dogman', title: 'Bray Road Ditchline Upright Canid', location: 'Elkhorn, WI', lat: 42.6525, lng: -88.4906, date: '1991-10-31', agentId: 'cc_archives', upvotes: 49, desc: 'Multiple motorists along rural Bray Road documented a heavy-shouldered, grey-brown lupine creature kneeling by the roadside that rose onto hock-jointed legs and lunged toward passing vehicles.' },
    { id: 'arc_d3', isArchival: true, era: 'Modern', caseCode: 'KY-2023-11', evidenceType: 'Thermal Capture', category: 'dogman', title: 'Land Between the Lakes Pacing Incident', location: 'Cadiz, KY', lat: 36.8421, lng: -88.0619, date: '2023-11-05', agentId: 'cc_archives', upvotes: 34, desc: 'Bipedal canid with amber eye-shine paced a pickup along a gravel forestry road for nearly half a mile before clearing a barbed-wire fence in a single bound.' },
    { id: 'arc_d4', isArchival: true, era: 'Modern', caseCode: 'GA-2025-12', evidenceType: 'Night-Vision Plate', category: 'dogman', title: 'Chattahoochee Creek Bank Figure', location: 'Helen, GA', lat: 34.7015, lng: -83.7316, date: '2025-12-08', agentId: 'cc_archives', upvotes: 22, desc: 'Pointed ears, broad shoulders, and guttural low-frequency growls recorded along a moonlit creek bend near the headwaters.' },

    // GHOSTS / DEMONS / ANGELS (Unified 'spirits' category with subType!)
    { id: 'arc_sp1', isArchival: true, era: 'Historical', caseCode: 'KY-1926-10', evidenceType: 'Thermal / EVP Plate', category: 'spirits', subType: 'ghosts', title: 'Waverly Hills 4th & 5th Floor Apparitions', location: 'Louisville, KY', lat: 38.1306, lng: -85.8424, date: '1926-10-08', agentId: 'cc_archives', upvotes: 44, desc: 'Persistent full-bodied residual and intelligent apparitions logged across the former tuberculosis sanatorium corridors alongside sudden 17°F thermal drops.' },
    { id: 'arc_sp2', isArchival: true, era: 'Modern', caseCode: 'PA-2025-07', evidenceType: 'Full-Spectrum Plate', category: 'spirits', subType: 'ghosts', title: 'Gettysburg Devil’s Den Twilight Silhouette', location: 'Gettysburg, PA', lat: 39.7916, lng: -77.2426, date: '2025-07-19', agentId: 'cc_archives', upvotes: 28, desc: 'Semi-translucent period figure observed moving between granite boulders at dusk; battery packs dropped from 90% to 0% simultaneously.' },
    { id: 'arc_sp3', isArchival: true, era: 'Historical', caseCode: 'TN-1817-09', evidenceType: 'Archival Case File', category: 'spirits', subType: 'demons', title: 'Adams Homestead Bell Entity Manifestation', location: 'Adams, TN', lat: 36.5831, lng: -87.0642, date: '1817-09-22', agentId: 'cc_archives', upvotes: 46, desc: 'Multi-year documented infestation featuring disembodied mocking voices, violent physical blows, mimicry, and nocturnal knocking verified by dozens of outside observers.' },
    { id: 'arc_sp4', isArchival: true, era: 'Modern', caseCode: 'KS-2024-03', evidenceType: 'EMF / Physical Log', category: 'spirits', subType: 'demons', title: 'Atchison House Oppressive Escalation', location: 'Atchison, KS', lat: 39.5631, lng: -95.1216, date: '2024-03-04', agentId: 'cc_archives', upvotes: 31, desc: 'Deceptive child-voice mimicry rapidly escalated into oppressive basement cold-zones, sulfur odor, and unexplained triad scratches on investigators.' },
    { id: 'arc_sp5', isArchival: true, era: 'Historical', caseCode: 'BE-1914-08', evidenceType: 'Archival Case File', category: 'spirits', subType: 'angels', title: 'Mons Retreat Radiant Line of Watchers', location: 'Mons, Belgium', lat: 50.4542, lng: 3.9567, date: '1914-08-23', agentId: 'cc_archives', upvotes: 39, desc: 'Retreating soldiers during the opening engagement of 1914 described towering luminous winged figures standing calmly between exhausted lines and advancing fire.' },
    { id: 'arc_sp6', isArchival: true, era: 'Modern', caseCode: 'TN-2023-12', evidenceType: 'Eyewitness Report', category: 'spirits', subType: 'angels', title: 'Monteagle Pass Fog Radiant Intervener', location: 'Monteagle, TN', lat: 35.2401, lng: -85.8397, date: '2023-12-18', agentId: 'cc_archives', upvotes: 27, desc: 'During zero-visibility freezing fog on a steep mountain grade, a calm warm-lit figure flagged a stranded driver away from a multi-car pileup seconds before impact, then vanished without footprints in fresh frost.' },

    // ALIENS / OTHERWORLDLY
    { id: 'arc_a1', isArchival: true, era: 'Historical', caseCode: 'KY-1955-08', evidenceType: 'Archival Case File', category: 'aliens', title: 'Kelly-Hopkinsville Farmhouse Siege', location: 'Kelly, KY', lat: 36.9381, lng: -87.4847, date: '1955-08-21', agentId: 'cc_archives', upvotes: 45, desc: 'Eleven family members reported three-foot luminous silvery entities with large ears and clawed hands peering into farmhouse windows and floating down from trees after a bright object descended nearby.' },
    { id: 'arc_a2', isArchival: true, era: 'Historical', caseCode: 'NH-1961-09', evidenceType: 'Archival Case File', category: 'aliens', title: 'White Mountains Route 3 Missing Time', location: 'Lancaster, NH', lat: 44.4889, lng: -71.5692, date: '1961-09-19', agentId: 'cc_archives', upvotes: 42, desc: 'Two motorists observed a double-row lighted craft pacing their car across Franconia Notch, followed by two unaccounted hours, compass anomalies, and metallic buzzes on the trunk.' },
    { id: 'arc_a3', isArchival: true, era: 'Modern', caseCode: 'BR-2024-05', evidenceType: 'Field Report', category: 'aliens', title: 'Varginha Outskirts Bipedal Entity Report', location: 'Varginha, Brazil', lat: -21.5514, lng: -45.4303, date: '2024-05-11', agentId: 'cc_archives', upvotes: 30, desc: 'Updated corridor witness report echoing the 1996 incident: crouching dark-brown oily-skinned bipedal being with three cranial ridges and vivid crimson eyes spotted near wooded drainage.' },

    // SKY ANOMALIES
    { id: 'arc_sk1', isArchival: true, era: 'Historical', caseCode: 'AZ-1997-03', evidenceType: 'Optical Plate', category: 'sky', title: 'Phoenix Lights Silent V-Formation', location: 'Phoenix, AZ', lat: 33.4484, lng: -112.0740, date: '1997-03-13', agentId: 'cc_archives', upvotes: 57, desc: 'Thousands of witnesses across Arizona observed a mile-wide silent dark chevron with steady amber lights gliding slowly over South Mountain while occluding background stars.' },
    { id: 'arc_sk2', isArchival: true, era: 'Historical', caseCode: 'CA-2004-11', evidenceType: 'FLIR / Radar Track', category: 'sky', title: 'San Diego Offshore Trans-Medium Craft', location: 'San Diego Basin, CA', lat: 32.5149, lng: -117.8520, date: '2004-11-14', agentId: 'cc_archives', upvotes: 53, desc: 'Carrier strike radar and naval aviators tracked a smooth white oblong object descending from 80,000 feet to sea level in under a second over churning subsurface water.' },
    { id: 'arc_sk3', isArchival: true, era: 'Modern', caseCode: 'NO-2025-11', evidenceType: 'Spectroscopy Plate', category: 'sky', title: 'Hessdalen Valley Sustained Plasma Orb', location: 'Hessdalen, Norway', lat: 62.8256, lng: 11.1965, date: '2025-11-09', agentId: 'cc_archives', upvotes: 34, desc: 'Automated valley observatory captured a brilliant white-blue plasma sphere hovering for 18 minutes before accelerating vertically with zero acoustic signature.' },

    // FAEFOLK
    { id: 'arc_f1', isArchival: true, era: 'Historical', caseCode: 'UK-1895-05', evidenceType: 'Folklore Registry', category: 'faefolk', title: 'Fairy Glen Phantom Music & Mist Ring', location: 'Isle of Skye, Scotland', lat: 57.5836, lng: -6.3228, date: '1895-05-01', agentId: 'cc_archives', upvotes: 31, desc: 'Shepherds crossing the conical basalt mounds at twilight documented unplaceable pipe music, drifting blue lights, and a three-hour spatial loop around a familiar path.' },
    { id: 'arc_f2', isArchival: true, era: 'Modern', caseCode: 'GA-2025-06', evidenceType: 'Low-Light Capture', category: 'faefolk', title: 'Amicalola Creek Solstice Lantern Cluster', location: 'Dawsonville, GA', lat: 34.5653, lng: -84.2494, date: '2025-06-21', agentId: 'cc_archives', upvotes: 24, desc: 'Cluster of hovering pale-gold sparks circled a fallen hemlock beside the creek while all insect and water sound abruptly cut out for four minutes.' },
    { id: 'arc_f3', isArchival: true, era: 'Modern', caseCode: 'RO-2026-05', evidenceType: 'Field Compass Log', category: 'faefolk', title: 'Hoia-Baciu Circular Clearing Distortion', location: 'Cluj-Napoca, Romania', lat: 46.7745, lng: 23.5206, date: '2026-05-03', agentId: 'cc_archives', upvotes: 20, desc: 'Hikers entering the treeless ring reported sudden metallic chimes, misplaced daypacks found 40 meters away, and severe compass oscillation.' },

    // SEA ANOMALIES
    { id: 'arc_se1', isArchival: true, era: 'Historical', caseCode: 'UK-1933-05', evidenceType: 'Archival Photo Plate', category: 'sea', title: 'Loch Ness Urquhart Bay Multi-Hump Wake', location: 'Inverness, Scotland', lat: 57.3229, lng: -4.4244, date: '1933-05-02', agentId: 'cc_archives', upvotes: 52, desc: 'Shoreline witnesses near Urquhart Castle observed a massive dark-humped creature rolling and plunging across glassy water, throwing a heavy counter-wind wake.' },
    { id: 'arc_se2', isArchival: true, era: 'Historical', caseCode: 'NY-1977-07', evidenceType: 'Color Photo Plate', category: 'sea', title: 'Lake Champlain Bulwagga Bay Breach', location: 'Port Henry, NY', lat: 44.0419, lng: -73.4578, date: '1977-07-05', agentId: 'cc_archives', upvotes: 38, desc: 'Family shoreline photograph captured a dark curved neck and head rising cleanly above calm water over the deep lake channel.' },
    { id: 'arc_se3', isArchival: true, era: 'Modern', caseCode: 'PAC-2025-08', evidenceType: 'Hydrophone / Sonar', category: 'sea', title: 'Western Pacific Deep Sonar Contact', location: 'Mariana Trench Margin', lat: 15.2000, lng: 145.6500, date: '2025-08-17', agentId: 'cc_archives', upvotes: 25, desc: 'Deep-tow research hydrophone logged a biological-profile ultra-low frequency sweep paired with a 25-meter mobile sonar return below 1,200 meters.' },

    // WEIRD HAPPENINGS
    { id: 'arc_w1', isArchival: true, era: 'Historical', caseCode: 'UT-1974-09', evidenceType: 'RF / Field Log', category: 'weird', title: 'Uinta Basin Electromagnetic Dome & Portal', location: 'Ballard, UT', lat: 40.2580, lng: -109.8880, date: '1974-09-12', agentId: 'cc_archives', upvotes: 47, desc: 'Multi-decade high-strangeness corridor featuring localized 1.6 GHz RF spikes, sudden GPS displacement, luminous apertures above the mesa, and livestock panic.' },
    { id: 'arc_w2', isArchival: true, era: 'Modern', caseCode: 'VT-2024-10', evidenceType: 'Field Report', category: 'weird', title: 'Glastenbury Mountain Oz-Factor Silence', location: 'Bennington, VT', lat: 42.9665, lng: -73.0731, date: '2024-10-28', agentId: 'cc_archives', upvotes: 29, desc: 'Two experienced backcountry hikers stepped into an abrupt silent zone where wind, birds, and footsteps vanished; watches lost 42 minutes upon exiting the ridge.' },

    // 14 UNCATALOGUED CRYPTIDS (?) — Historical & Modern Records
    { id: 'arc_u1', isArchival: true, era: 'Historical', caseCode: 'NJ-1909-01', evidenceType: 'Track & Press Archive', category: 'uncatalogued', uncatName: 'Jersey Devil', title: 'Leeds Point & Wharton Swamp Winged Hoofprints', location: 'Pine Barrens, NJ', lat: 39.7082, lng: -74.6443, date: '1909-01-16', agentId: 'cc_archives', upvotes: 36, desc: 'Single-file cloven hoofprints spanned rooftops, fences, and cedar swamps across southern New Jersey alongside sightings of a screeching bat-winged equine creature.' },
    { id: 'arc_u2', isArchival: true, era: 'Historical', caseCode: 'PR-1995-03', evidenceType: 'Archival Case File', category: 'uncatalogued', uncatName: 'Chupacabra', title: 'Canóvanas Spine-Backed Leaper', location: 'Canóvanas, Puerto Rico', lat: 18.3780, lng: -65.9013, date: '1995-03-11', agentId: 'cc_archives', upvotes: 33, desc: 'Four-foot hunched bipedal entity with dorsal quills and glowing crimson eyes cleared a tall livestock fence following unexplained nocturnal predation.' },
    { id: 'arc_u3', isArchival: true, era: 'Modern', caseCode: 'ON-2024-11', evidenceType: 'Thermal / Audio Log', category: 'uncatalogued', uncatName: 'Wendigo', title: 'Quetico Frost-Breath Gaunt Stalker', location: 'Atikokan, Ontario', lat: 48.5500, lng: -91.4500, date: '2024-11-22', agentId: 'cc_archives', upvotes: 40, desc: 'Skeletal nine-foot figure mimicked a distressed human voice from deep boreal spruce while ambient temperatures plummeted sharply.' },
    { id: 'arc_u4', isArchival: true, era: 'Historical', caseCode: 'CA-2007-11', evidenceType: 'CCTV Frame Plate', category: 'uncatalogued', uncatName: 'Fresno Nightcrawler', title: 'Fresno Driveway Bipedal Striders', location: 'Fresno, CA', lat: 36.8252, lng: -119.7029, date: '2007-11-12', agentId: 'cc_archives', upvotes: 31, desc: 'Home security camera captured two pale, slender, armless three-foot figures gliding across a front lawn with elongated pendulous strides.' },
    { id: 'arc_u5', isArchival: true, era: 'Historical', caseCode: 'WV-1952-09', evidenceType: 'Archival Case File', category: 'uncatalogued', uncatName: 'Flatwoods Monster', title: 'Braxton County Spade-Headed Hoverer', location: 'Flatwoods, WV', lat: 38.7226, lng: -80.6512, date: '1952-09-12', agentId: 'cc_archives', upvotes: 38, desc: 'Seven witnesses investigating a glowing hilltop landing encountered a ten-foot hovering entity with a dark spade-shaped cowl, fiery eyes, and pungent metallic mist.' },
    { id: 'arc_u6', isArchival: true, era: 'Modern', caseCode: 'GA-2025-11', evidenceType: 'Side-Scan Sonar', category: 'uncatalogued', uncatName: 'Altamaha-ha', title: 'Darien Tidal Channel Sturgeon-Serpent', location: 'Darien, GA', lat: 31.3702, lng: -81.4340, date: '2025-11-30', agentId: 'cc_archives', upvotes: 35, desc: 'Twenty-five-foot ridged grey-brown river cryptid surfaced parallel to shrimp boats near Butler Island along the dark Altamaha estuary.' },
    { id: 'arc_u7', isArchival: true, era: 'Historical', caseCode: 'AU-1845-07', evidenceType: 'Colonial & Indigenous Log', category: 'uncatalogued', uncatName: 'Bunyip', title: 'Murray Billabong Booming Ambush', location: 'Mildura, Australia', lat: -34.1855, lng: 142.1625, date: '1845-07-14', agentId: 'cc_archives', upvotes: 24, desc: 'Resonant booming call shook the reed banks before a dark shaggy, broad-muzzled aquatic head surfaced and dove cleanly.' },
    { id: 'arc_u8', isArchival: true, era: 'Historical', caseCode: 'MN-1922-06', evidenceType: 'Expedition Log', category: 'uncatalogued', uncatName: 'Mongolian Death Worm', title: 'South Gobi Post-Storm Dune Surge', location: 'Dalanzadgad, Mongolia', lat: 43.5708, lng: 104.4250, date: '1922-06-18', agentId: 'cc_archives', upvotes: 32, desc: 'Crimson thick-bodied sand-burrower documented by Gobi nomads emerging after rare summer rainstorms; localized static discharge reported nearby.' },
    { id: 'arc_u9', isArchival: true, era: 'Historical', caseCode: 'FR-1764-06', evidenceType: 'Royal Parish Registry', category: 'uncatalogued', uncatName: 'Beast of Gévaudan', title: 'Lozère Ridge Black-Striped Predator', location: 'Mende, France', lat: 44.5186, lng: 3.5019, date: '1764-06-30', agentId: 'cc_archives', upvotes: 34, desc: 'Enormous rust-furred wolf-hyena predator bearing a heavy black dorsal stripe and massive tufted tail documented across over a hundred parish records in south-central France.' },
    { id: 'arc_u10', isArchival: true, era: 'Modern', caseCode: 'PA-2023-10', evidenceType: 'Optical Plate', category: 'uncatalogued', uncatName: 'Thunderbird', title: 'Black Forest Rim Giant Raptor', location: 'Coudersport, PA', lat: 41.7745, lng: -78.0206, date: '2023-10-31', agentId: 'cc_archives', upvotes: 29, desc: 'Dark raptor with an estimated 18-to-20-foot wingspan soared low across Route 44, casting a shadow wider than a two-lane highway.' },
    { id: 'arc_u11', isArchival: true, era: 'Historical', caseCode: 'WI-1893-10', evidenceType: 'Timber Archive', category: 'uncatalogued', uncatName: 'Hodag', title: 'Rhinelander Pine-Stump Horned Beast', location: 'Rhinelander, WI', lat: 45.6366, lng: -89.4121, date: '1893-10-21', agentId: 'cc_archives', upvotes: 19, desc: 'Low-slung dark-furred beast with ridged dorsal spines and curved horns reported slipping beneath an old Oneida County logging bridge.' },
    { id: 'arc_u12', isArchival: true, era: 'Historical', caseCode: 'OH-1972-03', evidenceType: 'Police Dispatch Log', category: 'uncatalogued', uncatName: 'Loveland Frogman', title: 'Little Miami River Guardrail Amphibian', location: 'Loveland, OH', lat: 39.2689, lng: -84.2638, date: '1972-03-03', agentId: 'cc_archives', upvotes: 28, desc: 'Patrol officer headlights illuminated a four-foot upright leathery amphibian crouching by the river road before it vaulted cleanly over the guardrail into the water.' },
    { id: 'arc_u13', isArchival: true, era: 'Historical', caseCode: 'MA-1977-04', evidenceType: 'Witness Sketch Plate', category: 'uncatalogued', uncatName: 'Dover Demon', title: 'Farm Street Stone-Wall Crawler', location: 'Dover, MA', lat: 42.2459, lng: -71.2823, date: '1977-04-21', agentId: 'cc_archives', upvotes: 31, desc: 'Four independent teenage witnesses across two nights observed a three-foot hairless peach-skinned creature with long tendril fingers and glowing orange eyes gripping a roadside stone wall.' },
    { id: 'arc_u14', isArchival: true, era: 'Modern', caseCode: 'ANT-2022-02', evidenceType: 'Maritime Observation', category: 'uncatalogued', uncatName: 'Ningen', title: 'Southern Ocean Sub-Surface Humanoid', location: 'Antarctic Peninsula', lat: -64.8255, lng: -62.8500, date: '2022-02-14', agentId: 'cc_archives', upvotes: 37, desc: 'Blinding-white 60-foot finned pale humanoid silhouette observed gliding parallel beneath clear pack-ice water before banking steeply into the abyss.' }
  ],

  SEED_PARTIES: [
    {
      id: 'p1', name: 'Appalachian Night Watch', category: 'mothman', region: 'Point Pleasant, WV / Blue Ridge',
      lat: 38.8942, lng: -82.1268, leaderId: 'nightscout', inviteOnly: true, inviteCode: 'CC-MOTH',
      pinnedTopic: 'Bunker sweep tonight 11:00 PM EST — bring FLIR thermal & parabolic mics.',
      members: ['nightscout', 'pointpleasant_v', 'blue_ridge_k'],
      memberRoles: { nightscout: 'Leader', pointpleasant_v: 'Scout', blue_ridge_k: 'Tracker' },
      pendingRequests: [], bannedMembers: [], banReasons: {},
      desc: 'Invite-only nocturnal sweep of Ohio River bunkers and Appalachian gorge bridges. Demo code: CC-MOTH.',
      messages: [
        { id: 'pm1', agentId: 'pointpleasant_v', time: '22:14', text: 'Bunker perimeter thermal check complete. EMF spiked to 3.8 mG near Igloo 14.' },
        { id: 'pm2', agentId: 'blue_ridge_k', time: '22:19', text: 'Dropping waypoint at the north ridge overlook.', coords: { lat: 38.902, lng: -82.118, label: 'North Ridge Overlook' } }
      ]
    },
    {
      id: 'p2', name: 'Cascadia Trackers', category: 'bigfoot', region: 'Northern California / Oregon',
      lat: 41.4414, lng: -123.6625, leaderId: 'cascadia_pine', inviteOnly: false, inviteCode: '',
      pinnedTopic: 'Acoustic array #4 active along Bluff Creek sandbar.',
      members: ['cascadia_pine', 'nightscout', 'blue_ridge_k'],
      memberRoles: { cascadia_pine: 'Leader', nightscout: 'Scout', blue_ridge_k: 'Archivist' },
      pendingRequests: [], bannedMembers: [], banReasons: {},
      desc: 'Open forestry unit running acoustic arrays and track-casting expeditions.',
      messages: [
        { id: 'pm3', agentId: 'cascadia_pine', time: '19:40', text: 'Audio recorder #4 picked up three wood knocks near Bluff Creek bend.' }
      ]
    },
    {
      id: 'p3', name: 'Skinwalker Perimeter Unit', category: 'weird', region: 'Uinta Basin, UT',
      lat: 40.2580, lng: -109.8880, leaderId: 'basin_zero', inviteOnly: true, inviteCode: 'CC-SKIN',
      pinnedTopic: 'Monitor 1.6 GHz RF band continuously along eastern ridge.',
      members: ['basin_zero', 'skywatch_alpha'],
      memberRoles: { basin_zero: 'Leader', skywatch_alpha: 'Comms' },
      pendingRequests: [], bannedMembers: [], banReasons: {},
      desc: 'Invite-only RF & optical surveillance squad. Demo code: CC-SKIN.',
      messages: [
        { id: 'pm5', agentId: 'basin_zero', time: '23:05', text: '1.6 GHz signal spike detected along the eastern ridge.' }
      ]
    },
    {
      id: 'p4', name: 'Georgia Tidal Sonar Crew', category: 'sea', region: 'Darien / Altamaha River, GA',
      lat: 31.3702, lng: -81.4340, leaderId: 'sonar_drift', inviteOnly: false, inviteCode: '',
      pinnedTopic: 'Launching at slack tide near Butler Island.',
      members: ['sonar_drift', 'nightscout'],
      memberRoles: { sonar_drift: 'Leader', nightscout: 'Recon' },
      pendingRequests: [], bannedMembers: [], banReasons: {},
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
        { id: 'd1', from: 'pointpleasant_v', time: '21:18', text: 'Saw your Tallulah Gorge report! Let me know when you want to schedule the next sweep.', coords: { lat: 38.8942, lng: -82.1268, label: 'TNT Bunker Igloo #14' } }
      ]
    }
  },

  SEED_FLAGS: []
};
