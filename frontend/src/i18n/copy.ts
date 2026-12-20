import type { LanguageCode } from '../types/api'

/**
 * Localized UI chrome (NFC). Safety verdict strings stay in strings.ts and the
 * backend. NOTE: Yorùbá / Pidgin lines are drafts — native-speaker review pending.
 */
export interface PageCopy {
  title: string
  subtitle: string
}

export interface ScamCopy extends PageCopy {
  orbStatus: {
    idle: string
    thinking: string
    verdict_scam: string
    verdict_verified: string
  }
  textareaLabel: string
  textareaPlaceholder: string
  uploadFlyer: string
  removeFlyer: string
  verifyCta: string
  verifyingCta: string
  quickTestLabel: string
  quickFakeLabel: string
  quickOfficialLabel: string
  emptyError: string
  loadingStage: string
  fallbackError: string
  riskLabel: string
  playVoice: string
  stopVoice: string
  loadingVoice: string
  rulesTitle: string
  noRulesTriggered: string
  verifiedSealTitle: string
  safeAltBadge: string
  safeAltTitle: string
  safeAltSubtitle: string
  ruleLabels: Record<string, string>
}

export interface TransitionBannerCopy {
  badge: string
  title: string
  body: string
  playDemoCta: string
  whatsappCta: string
  collapsedLabel: string
  dismissLabel: string
  expandLabel: string
}

export interface ShellCopy {
  tagline: string
  tapToSpeak: string
  composerPlaceholder: string
  uploadShortcut: string
  send: string
  tabs: Record<'find-help' | 'scam-shield' | 'doc-check' | 'my-pack', string>
  scam: ScamCopy
  doc: PageCopy
  pack: PageCopy
  transitionBanner: TransitionBannerCopy
}

export const SHELL_COPY: Record<LanguageCode, ShellCopy> = {
  yo: {
    tagline: 'Olùrànlọ́wọ́ Kwara · Ọ̀fẹ́',
    tapToSpeak: 'Tẹ̀ ẹ́ láti sọ̀rọ̀',
    composerPlaceholder: 'Tàbí kọ ọ́ síbí…',
    uploadShortcut: 'Ṣàyẹ̀wò ìwé',
    send: 'Fi ránṣẹ́',
    tabs: {
      'find-help': 'Ìrànlọ́wọ́',
      'scam-shield': 'Ààbò Ẹlẹ́tàn',
      'doc-check': 'Àyẹ̀wò Ìwé',
      'my-pack': 'Ìwé Mi',
    },
    scam: {
      title: 'Ààbò Lọ́wọ́ Ẹlẹ́tàn',
      subtitle: 'Ṣàyẹ̀wò ìfiránṣẹ́ WhatsApp, SMS àti ìwé ìkéde pẹ̀lú ìjọba Kwara.',
      orbStatus: {
        idle: 'Ṣetán láti ṣàyẹ̀wò',
        thinking: 'Ń ṣàyẹ̀wò àwọn òfin...',
        verdict_scam: 'Ewu Jìbìtì',
        verdict_verified: 'Ojúewé Ìjọba Tòótọ́',
      },
      textareaLabel: 'Fi ìfiránṣẹ́ ìrànlọ́wọ́ WhatsApp, SMS, tàbí líǹkì síbí',
      textareaPlaceholder: 'Fi ìfiránṣẹ́ ìrànlọ́wọ́ WhatsApp, SMS, tàbí líǹkì síbí...',
      uploadFlyer: 'Gbe Fọ́tò Ìkéde Sókè',
      removeFlyer: 'Yọ fọ́tò ìkéde kúrò',
      verifyCta: 'Ṣàyẹ̀wò Ààbò Báyìí',
      verifyingCta: 'Ń ṣàyẹ̀wò...',
      quickTestLabel: 'Àyẹ̀wò kíákíá',
      quickFakeLabel: 'NG-CARES Ayédèrú',
      quickOfficialLabel: 'KWASSIP Tòótọ́',
      emptyError: 'Ẹ kọ́kọ́ fi ìfiránṣẹ́/líǹkì WhatsApp síbí tàbí kí ẹ gbe fọ́tò ìkéde sókè.',
      loadingStage: 'Ń ṣàyẹ̀wò àtòjọ ojúewé ìjọba àti òfin jìbìtì...',
      fallbackError: 'A kò lè ṣàyẹ̀wò ìfiránṣẹ́ yìí báyìí. Ẹ gbìyànjú lẹ́ẹ̀kan sí i.',
      riskLabel: 'Ewu',
      playVoice: 'Gbọ́ Ìkìlọ̀ Ohùn',
      stopVoice: 'Dá Ìkìlọ̀ Ohùn Dúró',
      loadingVoice: 'Ń mú ohùn ìkìlọ̀ wá...',
      rulesTitle: 'Àwọn Òfin Jìbìtì Tí A Rí',
      noRulesTriggered: 'Kò sí òfin jìbìtì kankan tó ṣẹlẹ̀. Ojúewé ìjọba Kwara ti fìdí múlẹ̀.',
      verifiedSealTitle: 'Ìdánilójú Ojúewé Kwara',
      safeAltBadge: '₦0 Ọ̀FẸ́ · Ojúewé Ìjọba Nìkan',
      safeAltTitle: 'Àwọn Ojúewé Ìjọba Kwara Tòótọ́',
      safeAltSubtitle: 'Ẹ ṣàyẹ̀wò gbogbo ìrànlọ́wọ́ ìjọba Kwara nìkan lórí àwọn ojúewé yìí:',
      ruleLabels: {
        ILLEGAL_FEE_DEMAND: 'Ìbéèrè Owó Àìtọ́',
        CREDENTIAL_PHISHING: 'Ìtànjẹ BVN / PIN / OTP',
        LOOKALIKE_DOMAIN: 'Ojúewé Ayédèrú Tó Jọ Tòótọ́',
        URL_SHORTENER: 'Líǹkì Kúrú Tó Fi Ojúewé Pamọ́',
        UNOFFICIAL_DOMAIN: 'Ojúewé Tí Kì Í Ṣe Ti Ìjọba',
        HIGH_RISK_TLD: 'Ìpẹ̀kun Líǹkì Ewu',
        VIRAL_SHARE_TRAP: 'Ìtànjẹ Pípín Sí Ẹgbẹ́ WhatsApp',
        CONFLICTS_WITH_CLOSED_STATUS: 'Ètò Yìí Ti Dìde / Ti Parí',
      },
    },
    doc: {
      title: 'Ṣàyẹ̀wò Ìwé Yín Kí Ẹ Tó Fi Ránṣẹ́',
      subtitle: 'A ó mú fọ́tò tí kò mọ́, orúkọ tí kò dọ́gba àti ìwé tó kù kí ẹ tó fi ránṣẹ́.',
    },
    pack: {
      title: 'Ìwé Ìmúrasílẹ̀ Mi',
      subtitle:
        'Ẹ sọ ìtàn yín ní èdè yín — a ó sọ ọ́ di àkópọ̀ Gẹ̀ẹ́sì tó péye àti àtòjọ ohun tí ẹ nílò.',
    },
    transitionBanner: {
      badge: 'Ipò Kejì · Kwara AI Summit 2.0',
      title: 'Ìrànlọ́wọ́ ń lọ sórí WhatsApp',
      body: 'A ń mú Ìrànlọ́wọ́ ohùn wá sórí WhatsApp fún gbogbo ará ìpínlẹ̀ Kwara. Ẹ dán àpẹẹrẹ yìí wò ní ìsàlẹ̀ — ₦0 ọ̀fẹ́ ni.',
      playDemoCta: 'Bẹ̀rẹ̀ Àpẹẹrẹ Ohùn',
      whatsappCta: 'Darapọ̀ mọ́ WhatsApp',
      collapsedLabel: 'Ń lọ sórí WhatsApp · Àpẹẹrẹ',
      dismissLabel: 'Di ìfitónilétí WhatsApp pa',
      expandLabel: 'Ṣí ìfitónilétí WhatsApp',
    },
  },
  pcm: {
    tagline: 'Kwara Help Guide · 100% Free',
    tapToSpeak: 'Tap to tok',
    composerPlaceholder: 'Or type am here…',
    uploadShortcut: 'Check papers',
    send: 'Send',
    tabs: {
      'find-help': 'Find Help',
      'scam-shield': 'Scam Check',
      'doc-check': 'Check Paper',
      'my-pack': 'My Pack',
    },
    scam: {
      title: 'Scam Shield',
      subtitle: 'Check WhatsApp grant message, SMS or flyer against real Kwara sites.',
      orbStatus: {
        idle: 'Ready to check',
        thinking: 'Checking safety rules...',
        verdict_scam: 'Scam Detected',
        verdict_verified: 'Official Kwara Site',
      },
      textareaLabel: 'Paste WhatsApp grant message, SMS, or link',
      textareaPlaceholder: 'Paste WhatsApp grant message, SMS, or link...',
      uploadFlyer: 'Upload Flyer Screenshot',
      removeFlyer: 'Remove flyer screenshot',
      verifyCta: 'Verify Safety Now',
      verifyingCta: 'Checking now...',
      quickTestLabel: 'Quick Test',
      quickFakeLabel: 'Fake NG-CARES',
      quickOfficialLabel: 'Official KWASSIP',
      emptyError: 'Abeg paste WhatsApp message/link or upload flyer screenshot first.',
      loadingStage: 'Checking domain allowlist & fraud rules...',
      fallbackError: 'No fit verify this message right now. Abeg try again.',
      riskLabel: 'Risk',
      playVoice: 'Play Voice Warning',
      stopVoice: 'Stop Voice Warning',
      loadingVoice: 'Loading Voice Warning...',
      rulesTitle: 'Fraud Rules Wey Match',
      noRulesTriggered: 'No scam or phishing rule match. Real Kwara government site confirmed.',
      verifiedSealTitle: 'Verified Kwara Domain',
      safeAltBadge: '₦0 FREE · Official Portal Only',
      safeAltTitle: 'Safe Official Kwara Portals',
      safeAltSubtitle: 'Only check Kwara grants and bursaries on these real government websites:',
      ruleLabels: {
        ILLEGAL_FEE_DEMAND: 'Illegal Fee Demand',
        CREDENTIAL_PHISHING: 'BVN / PIN / OTP Trap',
        LOOKALIKE_DOMAIN: 'Fake Lookalike Domain',
        URL_SHORTENER: 'Hidden Link Shortener',
        UNOFFICIAL_DOMAIN: 'Not Official .gov.ng Site',
        HIGH_RISK_TLD: 'High-Risk Domain Ending',
        VIRAL_SHARE_TRAP: 'Share-to-Groups Chain Trap',
        CONFLICTS_WITH_CLOSED_STATUS: 'Program Don Already Close',
      },
    },
    doc: {
      title: 'Check Your Papers First',
      subtitle: 'Make we catch blur photo, name wahala and missing papers before you submit.',
    },
    pack: {
      title: 'My Application Pack',
      subtitle:
        'Tell your story your way — I go turn am to correct English summary and checklist.',
    },
    transitionBanner: {
      badge: '2nd Place · Kwara AI Summit 2.0',
      title: 'Iranlowo dey move go WhatsApp',
      body: 'We dey roll out our WhatsApp Voice Bot for everybody for Kwara. Try di full interactive demo below — ₦0 free.',
      playDemoCta: 'Play Guided Demo',
      whatsappCta: 'Join WhatsApp Updates',
      collapsedLabel: 'Dey move go WhatsApp · Interactive Demo',
      dismissLabel: 'Collapse WhatsApp announcement',
      expandLabel: 'Expand WhatsApp announcement',
    },
  },
  en: {
    tagline: 'Kwara Aid Guide · Always Free',
    tapToSpeak: 'Tap to Speak',
    composerPlaceholder: 'Or type your request…',
    uploadShortcut: 'Check documents',
    send: 'Send',
    tabs: {
      'find-help': 'Find Help',
      'scam-shield': 'Scam Shield',
      'doc-check': 'Doc Check',
      'my-pack': 'My Pack',
    },
    scam: {
      title: 'Scam Shield',
      subtitle: 'Check WhatsApp grants, SMS & flyers against official Kwara sites.',
      orbStatus: {
        idle: 'Ready to verify',
        thinking: 'Checking fraud rules...',
        verdict_scam: 'Scam Detected',
        verdict_verified: 'Verified Official',
      },
      textareaLabel: 'Paste WhatsApp grant message, SMS, or link',
      textareaPlaceholder: 'Paste WhatsApp grant message, SMS, or link...',
      uploadFlyer: 'Upload Flyer Screenshot',
      removeFlyer: 'Remove uploaded flyer screenshot',
      verifyCta: 'Verify Safety Now',
      verifyingCta: 'Verifying Safety...',
      quickTestLabel: 'Quick Test',
      quickFakeLabel: 'Fake NG-CARES',
      quickOfficialLabel: 'Official KWASSIP',
      emptyError: 'Paste a WhatsApp message/link or upload a flyer screenshot first.',
      loadingStage: 'Checking domain allowlist & deterministic fraud rules...',
      fallbackError: 'Unable to verify message right now.',
      riskLabel: 'Risk',
      playVoice: 'Play Voice Warning',
      stopVoice: 'Stop Voice Warning',
      loadingVoice: 'Loading Voice Warning...',
      rulesTitle: 'Deterministic Fraud Rules',
      noRulesTriggered: 'No scam or phishing rules triggered. Official Kwara domain verified.',
      verifiedSealTitle: 'Verified Kwara Domain',
      safeAltBadge: '₦0 FREE · Official Portal Only',
      safeAltTitle: 'Safe Official Alternative',
      safeAltSubtitle: 'Always verify Kwara grants and bursaries only on these official portals:',
      ruleLabels: {
        ILLEGAL_FEE_DEMAND: 'Illegal Fee Demand',
        CREDENTIAL_PHISHING: 'BVN / PIN / OTP Trap',
        LOOKALIKE_DOMAIN: 'Lookalike Domain Spoof',
        URL_SHORTENER: 'URL Shortener Detected',
        UNOFFICIAL_DOMAIN: 'Unofficial Domain',
        HIGH_RISK_TLD: 'High-Risk Domain TLD',
        VIRAL_SHARE_TRAP: 'Viral Chain Share Trap',
        CONFLICTS_WITH_CLOSED_STATUS: 'Conflicts With Closed Deadline',
      },
    },
    doc: {
      title: 'Document Check',
      subtitle:
        'Catch blurry photos, mismatched names and missing documents before you submit on an official Kwara portal.',
    },
    pack: {
      title: 'My Readiness Pack',
      subtitle:
        'Turn your spoken story into a formal English summary and a verified checklist.',
    },
    transitionBanner: {
      badge: '2nd Place · Kwara AI Summit 2.0',
      title: 'Iranlowo is moving to WhatsApp',
      body: 'We are rolling out our native WhatsApp Voice Bot for Kwara citizens. Explore the interactive demo below — 100% free (₦0).',
      playDemoCta: 'Play Guided Demo',
      whatsappCta: 'Join WhatsApp Updates',
      collapsedLabel: 'Moving to WhatsApp · Interactive Demo',
      dismissLabel: 'Collapse WhatsApp announcement',
      expandLabel: 'Expand WhatsApp announcement',
    },
  },
}
