import type { LanguageCode } from '../types/api'

export type AudioClipId =
  // Iranlowo assistant (Yorùbá, "adaora")
  | '01_welcome_yo'
  | '02_ask_shop_years_yo'
  | '03_ask_docs_yo'
  | '04_match_coaching_yo'
  | '05_scam_danger_yo'
  | '06_doc_blurry_yo'
  | '07_doc_clear_yo'
  | '08_ask_goal_yo'
  | '09_pack_ready_yo'
  // Mama Bilikis citizen voice (Yorùbá, "mary")
  | 'mama_01_request_yo'
  | 'mama_02_shop_years_yo'
  | 'mama_03_docs_yo'
  | 'mama_04_goal_yo'
  // Ibrahim Bursary Student (English, "adaora")
  | 'ibrahim_01_bursary_closed_en'
  | 'ibrahim_02_scam_bursary_en'
  | 'ibrahim_03_doc_mismatch_en'
  | 'ibrahim_04_pack_waitlist_en'
  // Sola Mandate Market Tailor (Pidgin, "adaora")
  | 'sola_01_ask_docs_pcm'
  | 'sola_02_match_coaching_pcm'
  | 'sola_03_pack_ready_pcm'
  // Rule traps & abstention (English, "adaora")
  | 'amina_01_online_rule_trap_en'
  | 'abstain_01_unverified_en'
  // Persistent Yorùbá intake & edge-case prompt pack ("adaora")
  | 'yo_ask_citizen_type'
  | 'yo_ask_location_lga'
  | 'yo_ask_shop_and_years'
  | 'yo_ask_physical_shop'
  | 'yo_ask_years_operating'
  | 'yo_ask_docs_owned'
  | 'yo_ask_nin'
  | 'yo_ask_bank_account'
  | 'yo_ask_kwasrra_id'
  | 'yo_ask_indigene'
  | 'yo_ask_tertiary'
  | 'yo_ask_gov_school'
  | 'yo_edge_out_of_context'
  | 'yo_edge_unclear_audio'
  | 'yo_edge_scam_redirect'

export interface AudioManifestEntry {
  id: AudioClipId
  path: string
  language: LanguageCode
  speaker: 'assistant' | 'citizen'
  text: string
  englishGloss: string
  matchTokens: string[]
}

/**
 * Tier-1 static local MP3 manifest for all 22 pre-generated YarnGPT clips
 * across Yorùbá, Nigerian Pidgin, and English (0ms latency, 0 live credits).
 */
export const AUDIO_MANIFEST: Record<AudioClipId, AudioManifestEntry> = {
  // --- Iranlowo Assistant (Yorùbá) ---
  '01_welcome_yo': {
    id: '01_welcome_yo',
    path: '/audio/yoruba/01_welcome_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ káàsán mà! Ẹ káàbọ̀ sí Ìrànlọ́wọ́! Sọ iṣẹ́ yín tàbí ohun tí ẹ fẹ́ — màá fi òfin ìjọba Kwara ṣàyẹ̀wò fún yín.',
    englishGloss:
      'Good afternoon, ma! Welcome to Iranlowo! Tell me your trade or what you need — I will check Kwara State rules for you.',
    matchTokens: ['ẹ káàsán mà', 'ẹ káàbọ̀ sí ìrànlọ́wọ́'],
  },
  '02_ask_shop_years_yo': {
    id: '02_ask_shop_years_yo',
    path: '/audio/yoruba/02_ask_shop_years_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ kú iṣẹ́ mà! Inú mi dùn láti ràn yín lọ́wọ́. Kí n tó ṣàyẹ̀wò òfin ìjọba Kwara, ẹ jọ̀wọ́ ẹ sọ fún mi: ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi ní Ọjà Ọba, àti pé ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ yìí?',
    englishGloss:
      "Well done, ma! I'm glad to help you. Before I check Kwara's official rules, please tell me: do you have a physical shop or market stall, and how many years have you been running this business?",
    matchTokens: ['ẹ kú iṣẹ́ mà', 'ibi ìtajà gidi'],
  },
  '03_ask_docs_yo': {
    id: '03_ask_docs_yo',
    path: '/audio/yoruba/03_ask_docs_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ó dára púpọ̀ mà! Níní ṣọ́ọ̀bù gidi fún ọdún mẹ́rin ṣe pàtàkì gan-an fún ìrànlọ́wọ́ Kwara. Ìbéèrè kan ṣoṣo sí i: àwọn ìwé wo ni ẹ ní lọ́wọ́ báyìí — ṣé ẹ ní NIN, BVN, CAC, tàbí káàdì ìpínlẹ̀ Kwara (KWASRRA)?',
    englishGloss:
      "That's very good, ma! Having a physical stall for four years is key for Kwara grants. Just one more question: which documents do you currently have — NIN, BVN, CAC, or your Kwara Resident ID (KWASRRA)?",
    matchTokens: ['ó dára púpọ̀ mà', 'àwọn ìwé wo ni ẹ ní'],
  },
  '04_match_coaching_yo': {
    id: '04_match_coaching_yo',
    path: '/audio/yoruba/04_match_coaching_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ ṣé púpọ̀ mà! Mo ti ṣàyẹ̀wò òfin ìjọba Kwara báyìí. Àwọn àǹfààní méjì ló bá iṣẹ́ yín mu: Àkọ́kọ́, ẹ yẹ fún KWASSIP Petty Trader Money. Èkejì, ìpínlẹ̀ Kwara ṣẹ̀ṣẹ̀ gba àṣẹ fún NG-CARES 2.0 — kò tíì ṣí fún ìforúkọsílẹ̀ síbẹ̀, ṣùgbọ́n ẹ ti lè múra sílẹ̀ nítorí ṣọ́ọ̀bù yín ti pé ọdún mẹ́rin. Ọ̀fẹ́ ni gbogbo rẹ̀, ₦0! Mo tún rí i pé ẹ ò tíì ní KWASRRA — màá fi ibi tí ẹ ti lè ṣe é lọ́fẹ̀ẹ́ kún àpò yín. Kí ni ẹ fẹ́ ká ṣe tẹ̀lé e?',
    englishGloss:
      "Thank you, ma! Two opportunities fit your business: First, you qualify for KWASSIP Petty Trader Money. Second, Kwara was cleared for NG-CARES 2.0 — registration hasn't opened yet, but you can prepare now since your stall is 4 years old. Both are ₦0 FREE! I'll also add where to get KWASRRA free into your pack.",
    matchTokens: ['àwọn àǹfààní méjì ló bá', 'kwassip petty trader money'],
  },
  '05_scam_danger_yo': {
    id: '05_scam_danger_yo',
    path: '/audio/yoruba/05_scam_danger_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ewu ni mà! Ẹ má san owó kankan rárá! Àyẹ̀wò mi fihàn pé línkì yìí jẹ́ jìbìtì! Ìjọba Kwara kì í gba ₦2,500 tàbí owó fọ́ọ̀mù kankan, bẹ́ẹ̀ ni NG-CARES 2.0 kò tíì ṣí lórí ayélujára. Ẹ yọ ọ́ kúrò, ẹ sì má ṣe fi BVN tàbí PIN yín ránṣẹ́ sí ẹnikẹ́ni!',
    englishGloss:
      'Danger, ma! Do not pay a single kobo! This link is a scam. Kwara government never charges ₦2,500 or any form fee, and NG-CARES 2.0 has not opened online yet. Delete it, and never send your BVN or PIN to anyone!',
    matchTokens: ['ewu ni mà', 'ẹ má san owó kankan rárá', 'ẹ ṣọ́ra! èyí jẹ́ jìbìtì'],
  },
  '06_doc_blurry_yo': {
    id: '06_doc_blurry_yo',
    path: '/audio/yoruba/06_doc_blurry_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ jọ̀wọ́ mà, àwòrán yìí kò ṣe kedere díẹ̀ nítorí òjìji. Ẹ lọ síbi ìmọ́lẹ̀ níta, kí ẹ sì tún un yà kí gbogbo igun rẹ̀ hàn dáadáa.',
    englishGloss:
      'Please ma, this photo is slightly blurry because of shadows. Step into daylight and retake it so all four edges show clearly.',
    matchTokens: ['kò ṣe kedere díẹ̀', 'kò mọ́ kedere', 'ṣú jù'],
  },
  '07_doc_clear_yo': {
    id: '07_doc_clear_yo',
    path: '/audio/yoruba/07_doc_clear_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ó dára gan-an! Àwòrán yìí mọ́ gaara. A sì ti pa á rẹ́ kúrò nínú ẹ̀rọ lẹ́sẹ̀kẹsẹ̀ láti dáàbò bo àṣírí yín.',
    englishGloss:
      "Excellent! This photo is crystal clear. And we've already erased it from memory immediately to protect your privacy.",
    matchTokens: ['mọ́ gaara', 'pa á rẹ́ kúrò nínú ẹ̀rọ', 'àwọn ìwé tí ẹ fi ránṣẹ́ dára'],
  },
  '08_ask_goal_yo': {
    id: '08_ask_goal_yo',
    path: '/audio/yoruba/08_ask_goal_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ìbéèrè ìkẹyìn mà kí n tó kọ ìwé ìbéèrè yín sí èdè Gẹ̀ẹ́sì: bí ìjọba bá fún yín ní owó ìrànlọ́wọ́ yìí, kí ni ẹ óò fi ṣe lórí iṣẹ́ yín?',
    englishGloss:
      'One final question, ma, before I write your application in English: if the government gives you this grant, what will you use it for in your business?',
    matchTokens: ['ìbéèrè ìkẹyìn mà', 'kí ni ẹ óò fi ṣe lórí iṣẹ́'],
  },
  '09_pack_ready_yo': {
    id: '09_pack_ready_yo',
    path: '/audio/yoruba/09_pack_ready_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Àpò ìbéèrè yín — My Pack — ti ṣetán báyìí mà! Mo ti tú ìtàn iṣẹ́ yín sí èdè Gẹ̀ẹ́sì tó mọ́ gaara, mo fi línkì ìjọba gidi (₦0) sí i, mo sì ṣe àkọsílẹ̀ àwọn ìwé yín. Ẹ lè fi hàn ọmọ yín tàbí kí ẹ tẹ̀ ẹ́ jáde kí ẹ lè forúkọsílẹ̀ láìsí àṣìṣe kankan.',
    englishGloss:
      "Your application folder — My Pack — is ready now, ma! I've translated your business story into clean English, included only official ₦0 government links, and listed your verified documents.",
    matchTokens: ['àpò ìbéèrè yín', 'my pack — ti ṣetán'],
  },

  // --- Mama Bilikis Citizen Voice (Yorùbá, "mary") ---
  mama_01_request_yo: {
    id: 'mama_01_request_yo',
    path: '/audio/yoruba/mama_01_request_yo.mp3',
    language: 'yo',
    speaker: 'citizen',
    text: 'Ẹ káàsán o. Mo ń ta ata àti oúnjẹ ní Ọjà Ọba ní Ìlọrin. Àwọn aládùúgbò mi ń sọ pé ìjọba Kwara ń pín owó ìrànlọ́wọ́, mo fẹ́ mọ̀ bóyá mo yẹ fún un.',
    englishGloss:
      'Good afternoon. I sell pepper and foodstuffs at Oja Oba in Ilorin. My neighbors say the Kwara government is sharing grants, and I want to know if I qualify.',
    matchTokens: ['àwọn aládùúgbò mi ń sọ'],
  },
  mama_02_shop_years_yo: {
    id: 'mama_02_shop_years_yo',
    path: '/audio/yoruba/mama_02_shop_years_yo.mp3',
    language: 'yo',
    speaker: 'citizen',
    text: 'Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. Ó ti tó ọdún mẹ́rin báyìí tí mo ti ń tà níbẹ̀.',
    englishGloss: "Yes, I have my own physical stall there. It's been four years now.",
    matchTokens: ['mo ní ṣọ́ọ̀bù ti ara mi'],
  },
  mama_03_docs_yo: {
    id: 'mama_03_docs_yo',
    path: '/audio/yoruba/mama_03_docs_yo.mp3',
    language: 'yo',
    speaker: 'citizen',
    text: 'Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.',
    englishGloss: "I have my NIN and BVN, but I haven't done CAC or KWASRRA yet.",
    matchTokens: ['mo ní nin àti bvn mi'],
  },
  mama_04_goal_yo: {
    id: 'mama_04_goal_yo',
    path: '/audio/yoruba/mama_04_goal_yo.mp3',
    language: 'yo',
    speaker: 'citizen',
    text: 'Màá fi ra àpò ata, epo pupa, àti ẹ̀gúsí sí i ní ṣọ́ọ̀bù mi, kí n sì tún lè gba ọmọ iṣẹ́ kan sí i.',
    englishGloss: 'I will buy more bags of pepper, palm oil, and egusi for my stall, and hire one assistant.',
    matchTokens: ['màá fi ra àpò ata'],
  },

  // --- Ibrahim Bursary Student (English, "adaora") ---
  ibrahim_01_bursary_closed_en: {
    id: 'ibrahim_01_bursary_closed_en',
    path: '/audio/english/ibrahim_01_bursary_closed_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: "I checked Kwara State's official rules for you. The 2025/2026 Kwara State Bursary closed on November 16, 2026, so do not pay anyone claiming it is still open today. All official applications are ₦0 FREE! Get your free KWASRRA Resident ID ready now ahead of the next cycle.",
    englishGloss:
      '2025/2026 Kwara Bursary CLOSED on Nov 16, 2026. Do not pay anyone — prepare KWASRRA SSID for the next official cycle (₦0 FREE).',
    matchTokens: ['2025/2026 kwara state bursary closed', 'bursary closed on november 16, 2026'],
  },
  ibrahim_02_scam_bursary_en: {
    id: 'ibrahim_02_scam_bursary_en',
    path: '/audio/english/ibrahim_02_scam_bursary_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: 'Warning! This link is a high-risk scam. It uses a hidden bit.ly shortener, fake midnight urgency, and falsely claims the closed Kwara Bursary is still open. Delete it immediately and check only scholarship.kwarastate.gov.ng.',
    englishGloss:
      'High-risk scam: bit.ly shortener + fake urgency + falsely claims closed bursary is open. Check only scholarship.kwarastate.gov.ng.',
    matchTokens: ['hidden bit.ly shortener', 'closed kwara bursary is still open'],
  },
  ibrahim_03_doc_mismatch_en: {
    id: 'ibrahim_03_doc_mismatch_en',
    path: '/audio/english/ibrahim_03_doc_mismatch_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: 'Hold on! Both photos are clear, but my cross-document check caught a surname mismatch: your Admission Letter reads Ibrahim Adewale Musa, while your Student ID reads Musa Ibrahim Balogun. Fix this name alignment before the next bursary cycle opens.',
    englishGloss:
      'Cross-document check flagged surname mismatch between Admission Letter and Student ID.',
    matchTokens: ['surname mismatch', 'musa ibrahim balogun'],
  },
  ibrahim_04_pack_waitlist_en: {
    id: 'ibrahim_04_pack_waitlist_en',
    path: '/audio/english/ibrahim_04_pack_waitlist_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: 'Your Bursary Waitlist Readiness Pack is ready! It lists your free KWASRRA registration step, reminds you to align your surname across both documents, and includes only official ₦0 Kwara Scholarship Board links.',
    englishGloss:
      'Bursary Waitlist Readiness Pack ready with KWASRRA step, surname alignment fix, and official ₦0 links.',
    matchTokens: ['bursary waitlist readiness pack'],
  },

  // --- Sola Mandate Market Tailor (Pidgin, "adaora") ---
  sola_01_ask_docs_pcm: {
    id: 'sola_01_ask_docs_pcm',
    path: '/audio/pidgin/sola_01_ask_docs_pcm.mp3',
    language: 'pcm',
    speaker: 'assistant',
    text: 'Well done o! Having your own tailoring workshop at Mandate Market for four years is strong for Kwara support. Just one quick question: which papers you get right now — NIN, bank account, CAC, or your Kwara Resident ID (KWASRRA)?',
    englishGloss:
      'Having your own tailoring workshop at Mandate Market for 4 years is strong. Which documents do you currently have — NIN, bank account, CAC, or KWASRRA?',
    matchTokens: ['tailoring workshop at mandate market', 'which papers you get right now'],
  },
  sola_02_match_coaching_pcm: {
    id: 'sola_02_match_coaching_pcm',
    path: '/audio/pidgin/sola_02_match_coaching_pcm.mp3',
    language: 'pcm',
    speaker: 'assistant',
    text: 'Correct! I don check Kwara official rules for your tailoring work. You qualify for KWASSIP Petty Trader Support, KWASSIP Kwapreneur Artisan Grant, and you fit prepare now for NG-CARES 2.0. Everything na ₦0 FREE! Iranlowo go help you write your English business summary now.',
    englishGloss:
      'You qualify for KWASSIP Petty Trader Support, Kwapreneur Artisan Grant, and NG-CARES 2.0 preparation. Everything is ₦0 FREE!',
    matchTokens: ['kwapreneur artisan grant', 'tailoring work'],
  },
  sola_03_pack_ready_pcm: {
    id: 'sola_03_pack_ready_pcm',
    path: '/audio/pidgin/sola_03_pack_ready_pcm.mp3',
    language: 'pcm',
    speaker: 'assistant',
    text: 'Your Mandate Market Tailor Pack don ready! I don turn your Pidgin story into clean formal English for KWASSIP Kwapreneur and NG-CARES 2.0, with only verified ₦0 government portals.',
    englishGloss:
      'Your Mandate Market Tailor Pack is ready! Your Pidgin story is now formal English with verified ₦0 portals.',
    matchTokens: ['mandate market tailor pack don ready'],
  },

  // --- Rule Traps & Honesty (English, "adaora") ---
  amina_01_online_rule_trap_en: {
    id: 'amina_01_online_rule_trap_en',
    path: '/audio/english/amina_01_online_rule_trap_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: "Thank you for sharing honestly! Under Kwara's official NG-CARES 2.0 rules, online-only businesses without a physical shop are strictly excluded, even with CAC registration. However, you still qualify to apply for KWASSIP Kwapreneur Artisan Grant using a written business summary, and registration is ₦0 FREE!",
    englishGloss:
      'NG-CARES 2.0 strictly excludes online-only businesses even with CAC. Alternative: KWASSIP Kwapreneur Artisan Grant (₦0 FREE).',
    matchTokens: ['online-only businesses without a physical shop', 'strictly excluded'],
  },
  abstain_01_unverified_en: {
    id: 'abstain_01_unverified_en',
    path: '/audio/english/abstain_01_unverified_en.mp3',
    language: 'en',
    speaker: 'assistant',
    text: 'I checked the verified Kwara State registry and found no official program matching a ₦1M instant zero-ID loan. Please be careful of scams — genuine Kwara grants are ₦0 FREE and announced only on kwarastate.gov.ng and kwassip.kwarastate.gov.ng.',
    englishGloss:
      'Abstained honestly: no verified Kwara program matches a ₦1M instant zero-ID loan. Check only official .gov.ng portals.',
    matchTokens: ['zero-id loan', 'no official program matching'],
  },

  // --- Persistent Yorùbá Intake & Edge-Case Prompt Pack ("adaora") ---
  yo_ask_citizen_type: {
    id: 'yo_ask_citizen_type',
    path: '/audio/yoruba/prompts/ask_occupation_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ kú iṣẹ́ mà! Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara — oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́?',
    englishGloss: 'What is your main occupation in Kwara State (trader, artisan, farmer, or student)?',
    matchTokens: ['iṣẹ́ wo ni ẹ ń ṣe'],
  },
  yo_ask_location_lga: {
    id: 'yo_ask_location_lga',
    path: '/audio/yoruba/prompts/ask_location_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ ṣé mà! Ní ìjọba ìbílẹ̀ (LGA) wo ní Ìpínlẹ̀ Kwara ni ẹ ti ń gbé tàbí ṣe iṣẹ́?',
    englishGloss: 'Which Local Government Area (LGA) in Kwara State do you reside or operate in?',
    matchTokens: ['ìjọba ìbílẹ̀ (lga) wo'],
  },
  yo_ask_shop_and_years: {
    id: 'yo_ask_shop_and_years',
    path: '/audio/yoruba/prompts/ask_shop_years_generic_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ kú iṣẹ́ mà! Inú mi dùn láti ràn yín lọ́wọ́. Kí n tó ṣàyẹ̀wò òfin ìjọba Kwara, ẹ jọ̀wọ́ ẹ sọ fún mi: ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi, àti pé ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ yìí?',
    englishGloss:
      'Do you have a physical shop or market stall, and how many years have you been running this business?',
    matchTokens: ['ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi, àti pé ọdún mélòó'],
  },
  yo_ask_physical_shop: {
    id: 'yo_ask_physical_shop',
    path: '/audio/yoruba/prompts/ask_physical_shop_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ jọ̀wọ́ mà, ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi tí ènìyàn lè rí ní ojúkòró?',
    englishGloss: 'Do you operate from a physical shop or business premises?',
    matchTokens: ['ibi ìtajà gidi tí ènìyàn lè rí ní ojúkòró'],
  },
  yo_ask_years_operating: {
    id: 'yo_ask_years_operating',
    path: '/audio/yoruba/prompts/ask_years_operating_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ jọ̀wọ́ mà, ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí?',
    englishGloss: 'How many years have you been operating this business?',
    matchTokens: ['ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí'],
  },
  yo_ask_docs_owned: {
    id: 'yo_ask_docs_owned',
    path: '/audio/yoruba/prompts/ask_docs_generic_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ó dára púpọ̀ mà! Níní ṣọ́ọ̀bù gidi ṣe pàtàkì gan-an fún ìrànlọ́wọ́ Kwara. Ìbéèrè kan ṣoṣo sí i: àwọn ìwé wo ni ẹ ní lọ́wọ́ báyìí — ṣé ẹ ní NIN, BVN, CAC, tàbí káàdì ìpínlẹ̀ Kwara (KWASRRA)?',
    englishGloss:
      'Which documents do you currently have — NIN, BVN, CAC, or your Kwara Resident ID (KWASRRA)?',
    matchTokens: ['níní ṣọ́ọ̀bù gidi ṣe pàtàkì gan-an'],
  },
  yo_ask_nin: {
    id: 'yo_ask_nin',
    path: '/audio/yoruba/prompts/ask_nin_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ṣé ẹ ní káàdì ìdánimọ̀ orílẹ̀-èdè (NIN)?',
    englishGloss: 'Do you have a valid National Identification Number (NIN)?',
    matchTokens: ['káàdì ìdánimọ̀ orílẹ̀-èdè (nin)'],
  },
  yo_ask_bank_account: {
    id: 'yo_ask_bank_account',
    path: '/audio/yoruba/prompts/ask_bank_account_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ṣé ẹ ní àkáǹtì báǹkì ti ara yín tó ń ṣiṣẹ́?',
    englishGloss: 'Do you have an active personal bank account in your own name?',
    matchTokens: ['àkáǹtì báǹkì ti ara yín'],
  },
  yo_ask_kwasrra_id: {
    id: 'yo_ask_kwasrra_id',
    path: '/audio/yoruba/prompts/ask_kwasrra_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ ṣé mà! Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé Ìpínlẹ̀ Kwara (KWASRRA ID)?',
    englishGloss: 'Do you already have your Kwara State Resident Registration (KWASRRA) ID?',
    matchTokens: ['káàdì ìforúkọsílẹ̀ olùgbé ìpínlẹ̀ kwara (kwasrra id)'],
  },
  yo_ask_indigene: {
    id: 'yo_ask_indigene',
    path: '/audio/yoruba/prompts/ask_indigene_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ṣé ọmọ bíbí Ìpínlẹ̀ Kwara (Kwara State indigene) ni yín?',
    englishGloss: 'Are you a Kwara State indigene?',
    matchTokens: ['ọmọ bíbí ìpínlẹ̀ kwara'],
  },
  yo_ask_tertiary: {
    id: 'yo_ask_tertiary',
    path: '/audio/yoruba/prompts/ask_tertiary_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ṣé akẹ́kọ̀ọ́ ilé-ẹ̀kọ́ gíga ni yín lọ́wọ́lọ́wọ́ pẹ̀lú ìwé àṣẹ ìwọlé?',
    englishGloss: 'Are you currently enrolled in a tertiary institution with an admission letter?',
    matchTokens: ['akẹ́kọ̀ọ́ ilé-ẹ̀kọ́ gíga ni yín'],
  },
  yo_ask_gov_school: {
    id: 'yo_ask_gov_school',
    path: '/audio/yoruba/prompts/ask_gov_school_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ṣé ilé-ẹ̀kọ́ gíga ìjọba àpapọ̀ tàbí ìpínlẹ̀ ni ilé-ìwé yín?',
    englishGloss: 'Is your institution a federal or state government-owned school?',
    matchTokens: ['ilé-ẹ̀kọ́ gíga ìjọba àpapọ̀'],
  },
  yo_edge_out_of_context: {
    id: 'yo_edge_out_of_context',
    path: '/audio/yoruba/prompts/edge_out_of_context_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ má bínú mà! Ìrànlọ́wọ́ ń ṣàyẹ̀wò ètò ìrànlọ́wọ́ ìjọba Kwara (₦0 ọ̀fẹ́) àti líǹkì jìbìtì nìkan. Ẹ kú iṣẹ́ mà! Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara — oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́?',
    englishGloss:
      'Sorry, I can only help check verified Kwara State grants (₦0 FREE) and scam links. What is your main occupation in Kwara State?',
    matchTokens: ['ẹ má bínú mà! ìrànlọ́wọ́ ń ṣàyẹ̀wò'],
  },
  yo_edge_unclear_audio: {
    id: 'yo_edge_unclear_audio',
    path: '/audio/yoruba/prompts/edge_unclear_audio_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ má bínú mà, mi ò gbọ́ ohùn yín dáadáa. Ẹ jọ̀wọ́ ẹ tẹ̀ ẹ́ tàbí kí ẹ dì í mú, kí ẹ sì sọ̀rọ̀ ní ṣókí nítòsí máìkì.',
    englishGloss:
      "I didn't catch that clearly. Please tap or hold the mic and speak closer to your phone.",
    matchTokens: ['mi ò gbọ́ ohùn yín dáadáa'],
  },
  yo_edge_scam_redirect: {
    id: 'yo_edge_scam_redirect',
    path: '/audio/yoruba/prompts/edge_scam_redirect_yo.mp3',
    language: 'yo',
    speaker: 'assistant',
    text: 'Ẹ ṣọ́ra mà! Gbogbo ìrànlọ́wọ́ ìjọba Kwara jẹ́ ₦0 ọ̀fẹ́ — ẹ má san owó kankan rárá! Ẹ jọ̀wọ́ ẹ ṣàyẹ̀wò líǹkì tàbí ìfiránṣẹ́ yìí nínú Scam Shield.',
    englishGloss:
      'Be careful! Official Kwara State grants are ₦0 FREE. Please verify that message inside Scam Shield.',
    matchTokens: ['ẹ ṣọ́ra mà! gbogbo ìrànlọ́wọ́ ìjọba kwara'],
  },
}

const MANIFEST_LIST = Object.values(AUDIO_MANIFEST)

/** Resolve a Tier-1 static local MP3 entry by explicit clip ID or normalized text match. */
export function resolveStaticAudioClip(
  text: string,
  language: LanguageCode,
  clipId?: string | null,
): AudioManifestEntry | null {
  if (clipId && clipId in AUDIO_MANIFEST) {
    return AUDIO_MANIFEST[clipId as AudioClipId]
  }
  const normalized = text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!normalized) return null
  for (const entry of MANIFEST_LIST) {
    if (entry.language !== language) continue
    if (entry.text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim() === normalized) {
      return entry
    }
    if (entry.matchTokens.some((tok) => normalized.includes(tok.normalize('NFC').toLowerCase()))) {
      return entry
    }
  }
  return null
}
