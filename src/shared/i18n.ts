export type OfficialLanguageCode =
  | 'en'
  | 'hi'
  | 'bn'
  | 'te'
  | 'mr'
  | 'ta'
  | 'ur'
  | 'gu'
  | 'kn'
  | 'or'
  | 'ml'
  | 'pa'
  | 'as'
  | 'mai'
  | 'sat'
  | 'ks'
  | 'ne'
  | 'kok'
  | 'sd'
  | 'doi'
  | 'mni'
  | 'brx'
  | 'sa';

export interface OfficialLanguageMeta {
  code: OfficialLanguageCode;
  englishName: string;
  nativeName: string;
  scheduleTag: 'Official Union Language' | 'Eighth Schedule (Official)';
  states: string;
  greetingPrompt: string;
  rtl?: boolean;
}

export const OFFICIAL_INDIAN_LANGUAGES: OfficialLanguageMeta[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    scheduleTag: 'Official Union Language',
    states: 'All India · Union & State Portals',
    greetingPrompt: 'Which language do you prefer?',
  },
  {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Delhi, UP, MP, Bihar, Rajasthan, Haryana, HP, UK, JH, CG',
    greetingPrompt: 'आप कौन सी भाषा चुनना चाहते हैं?',
  },
  {
    code: 'bn',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'West Bengal, Tripura, Barak Valley (Assam)',
    greetingPrompt: 'আপনি কোন ভাষা পছন্দ করেন?',
  },
  {
    code: 'te',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Andhra Pradesh, Telangana, Yanam',
    greetingPrompt: 'మీరు ఏ భాషను ఎంచుకోవాలనుకుంటున్నారు?',
  },
  {
    code: 'mr',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Maharashtra, Goa, DNH & DD',
    greetingPrompt: 'तुम्ही कोणती भाषा निवडू इच्छिता?',
  },
  {
    code: 'ta',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Tamil Nadu, Puducherry',
    greetingPrompt: 'நீங்கள் எந்த மொழியை விரும்புகிறீர்கள்?',
  },
  {
    code: 'ur',
    englishName: 'Urdu',
    nativeName: 'اردو',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'J&K, Telangana, UP, Bihar, Delhi',
    greetingPrompt: 'آپ کون سی زبان منتخب کرنا چاہتے ہیں؟',
    rtl: true,
  },
  {
    code: 'gu',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Gujarat, Dadra & Nagar Haveli, Daman & Diu',
    greetingPrompt: 'તમે કઈ ભાષા પસંદ કરવા માંગો છો?',
  },
  {
    code: 'kn',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Karnataka',
    greetingPrompt: 'ನೀವು ಯಾವ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?',
  },
  {
    code: 'or',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Odisha',
    greetingPrompt: 'ଆପଣ କେଉଁ ଭାଷା ବାଛିବାକୁ ଚାହୁଁଛନ୍ତି?',
  },
  {
    code: 'ml',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Kerala, Lakshadweep, Mahe',
    greetingPrompt: 'നിങ്ങൾ ഏത് ഭാഷയാണ് തിരഞ്ഞെടുക്കുന്നത്?',
  },
  {
    code: 'pa',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Punjab, Chandigarh, Delhi, Haryana',
    greetingPrompt: 'ਤੁਸੀਂ ਕਿਹੜੀ ਭਾਸ਼ਾ ਚੁਣਨਾ ਚਾਹੁੰਦੇ ਹੋ?',
  },
  {
    code: 'as',
    englishName: 'Assamese',
    nativeName: 'অসমীয়া',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Assam, Arunachal Pradesh',
    greetingPrompt: 'আপুনি কোনটো ভাষা বাছনি কৰিব বিচাৰে?',
  },
  {
    code: 'mai',
    englishName: 'Maithili',
    nativeName: 'मैथिली',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Bihar (Mithila), Jharkhand',
    greetingPrompt: 'अहाँ कोन भाषा चुनय चाहैत छी?',
  },
  {
    code: 'sat',
    englishName: 'Santali',
    nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Jharkhand, Odisha, West Bengal, Bihar',
    greetingPrompt: 'ᱟᱢ ᱚᱠᱟ ᱯᱟᱹᱨᱥᱤᱢ ᱵᱟᱪᱷᱟᱣᱟ?',
  },
  {
    code: 'ks',
    englishName: 'Kashmiri',
    nativeName: 'कॉशुर / کٲشُر',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Jammu & Kashmir',
    greetingPrompt: 'تُہؠ کۄس زَبان ژارَن چھِو یَژھان؟',
  },
  {
    code: 'ne',
    englishName: 'Nepali',
    nativeName: 'नेपाली',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Sikkim, Darjeeling & Kalimpong (West Bengal)',
    greetingPrompt: 'तपाईं कुन भाषा छान्न चाहनुहुन्छ?',
  },
  {
    code: 'kok',
    englishName: 'Konkani',
    nativeName: 'कोंकणी',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Goa, Coastal Karnataka, Maharashtra',
    greetingPrompt: 'तुम्ही खंयची भास निवडूंक सोदतात?',
  },
  {
    code: 'sd',
    englishName: 'Sindhi',
    nativeName: 'सिन्धी / سنڌي',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Gujarat, Maharashtra, Rajasthan, MP',
    greetingPrompt: 'توهان ڪهڙي ٻولي چونڊڻ چاهيو ٿا؟',
  },
  {
    code: 'doi',
    englishName: 'Dogri',
    nativeName: 'डोगरी',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Jammu & Kashmir, Himachal Pradesh, Punjab',
    greetingPrompt: 'तुस केह्ड़ी भाशा चुनना चांह्दे ओ?',
  },
  {
    code: 'mni',
    englishName: 'Manipuri (Meitei)',
    nativeName: 'মৈতৈলোন্',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Manipur',
    greetingPrompt: 'অদোম্না করম্বা লোল খনবা পাম্বিবগে?',
  },
  {
    code: 'brx',
    englishName: 'Bodo',
    nativeName: 'बड़ो',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Bodoland Territorial Region (Assam)',
    greetingPrompt: 'नोंथाङा बबे रावखौ सायखनो सानो?',
  },
  {
    code: 'sa',
    englishName: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    scheduleTag: 'Eighth Schedule (Official)',
    states: 'Uttarakhand, Himachal Pradesh (Classical Official)',
    greetingPrompt: 'भवन्तः काम् भाषाम् चिन्वन्ति?',
  },
];

export type TranslationKey =
  | 'govHeaderBanner'
  | 'actSubtitle'
  | 'step1Badge'
  | 'step2Badge'
  | 'chooseLanguageTitle'
  | 'chooseLanguageSubtitle'
  | 'searchLanguagePlaceholder'
  | 'proceedToRoleBtn'
  | 'changeLanguageBtn'
  | 'selectedLanguageLabel'
  | 'gatewayTagline'
  | 'gatewayHeading'
  | 'gatewayDescription'
  | 'signInFormHeading'
  | 'signInFormSub'
  | 'loginIdLabel'
  | 'passwordLabel'
  | 'signInSubmitBtn'
  | 'demoReferenceTitle'
  | 'fourPortalsHeading'
  | 'fourPortalsSub'
  | 'demoLoginPrefix'
  | 'fillIdBtn'
  | 'viewDirectionsBtn'
  | 'statutorySepHeading'
  | 'roleInspector'
  | 'roleMsme'
  | 'roleAdmin'
  | 'rolePublic'
  | 'navOverview'
  | 'navInspect'
  | 'navHistory'
  | 'navMonitoring'
  | 'navComplaints'
  | 'navRules'
  | 'signOutBtn'
  | 'directionOfUseBtn'
  | 'dashboardLanguageLabel'
  | 'browseReportsBtn'
  | 'fileComplaintBtn'
  | 'startInspectionBtn'
  | 'runScreeningBtn'
  | 'backToReportsBtn'
  | 'healthScoreLabel'
  | 'pieChartHeading'
  | 'ruleFindingsHeading'
  | 'fsslRulesHeading'
  | 'companyStandardHeading'
  | 'publicNoticesHeading'
  | 'govtComplaintCardTitle'
  | 'oneClickGovtRedirectBtn'
  | 'standingGpsHeading';

export type TranslationDictionary = Record<TranslationKey, string>;

export const EN_TRANSLATIONS: TranslationDictionary = {
  govHeaderBanner: 'Ministry of Consumer Affairs, Food & Public Distribution · Government of India',
  actSubtitle: 'Legal Metrology Act, 2009 & LMPC Rules, 2011',
  step1Badge: 'Step 1 of 2 · Preferred Official Language',
  step2Badge: 'Step 2 of 2 · Role Selection & Sign In',
  chooseLanguageTitle: 'Choose Your Official Language',
  chooseLanguageSubtitle:
    'Select any of India’s 22 Eighth Schedule official languages or English before choosing your portal role.',
  searchLanguagePlaceholder: 'Search language or state (e.g., Tamil, Marathi, Assam, Hindi)...',
  proceedToRoleBtn: 'Proceed to Role Selection',
  changeLanguageBtn: 'Change Language',
  selectedLanguageLabel: 'Preferred Language',
  gatewayTagline: 'Role-Separated Authentication Gateway',
  gatewayHeading: 'Sign In to Your Dedicated LabelSure Portal',
  gatewayDescription:
    'Each role opens its own isolated dashboard after login. Sign in using a Demo Login ID or click Demo Login on any role card.',
  signInFormHeading: 'Sign In with Login ID or Email',
  signInFormSub: 'Redirects strictly to the authenticated role’s dedicated dashboard',
  loginIdLabel: 'Demo Login ID or Official Email',
  passwordLabel: 'Password',
  signInSubmitBtn: 'Sign In to Role Dashboard',
  demoReferenceTitle: 'Demo Login Reference (Click a row to fill form)',
  fourPortalsHeading: '4 Isolated Role Portals (Demo Accounts)',
  fourPortalsSub: 'Each login opens its own separate dashboard page',
  demoLoginPrefix: 'Demo Login',
  fillIdBtn: 'Fill ID',
  viewDirectionsBtn: 'View Statutory Directions',
  statutorySepHeading: 'Strict Separation of Portals Under Legal Metrology Act, 2009',
  roleInspector: 'Inspector',
  roleMsme: 'MSME',
  roleAdmin: 'Admin',
  rolePublic: 'Public',
  navOverview: 'Dashboard Home',
  navInspect: 'New Inspection',
  navHistory: 'Compliance Reports',
  navMonitoring: 'Monitoring',
  navComplaints: 'Consumer Complaints',
  navRules: 'Rule Repository',
  signOutBtn: 'Sign Out',
  directionOfUseBtn: 'Direction of Use',
  dashboardLanguageLabel: 'Language',
  browseReportsBtn: 'Browse Public Reports',
  fileComplaintBtn: 'File Consumer Complaint',
  startInspectionBtn: 'Start Inspection',
  runScreeningBtn: 'Run Compliance Screening',
  backToReportsBtn: 'Back to Compliance Reports',
  healthScoreLabel: 'Nutrition Health Score',
  pieChartHeading: 'Compliance Breakdown (Click slice to inspect rules)',
  ruleFindingsHeading: 'Rule Findings & Evidence',
  fsslRulesHeading: 'Inspector FSSL / FSSAI & Food Safety Rules',
  companyStandardHeading: 'Real Product vs Company Published Standards',
  publicNoticesHeading: 'Customer & Public Safety Notices',
  govtComplaintCardTitle: 'Pre-Fill & Redirect to Govt Portal',
  oneClickGovtRedirectBtn: '1-Click Pre-Fill & Redirect to Govt Portal',
  standingGpsHeading: 'Standing GPS Location',
};

const REGIONAL_PACKS: Record<Exclude<OfficialLanguageCode, 'en'>, Partial<TranslationDictionary>> = {
  hi: {
    govHeaderBanner: 'उपभोक्ता मामले, खाद्य और सार्वजनिक वितरण मंत्रालय · भारत सरकार',
    actSubtitle: 'विधिक मापविज्ञान अधिनियम, 2009 एवं पैकेज्ड कमोडिटी नियम, 2011',
    step1Badge: 'चरण 1 / 2 · पसंदीदा आधिकारिक भाषा',
    step2Badge: 'चरण 2 / 2 · भूमिका चयन एवं साइन इन',
    chooseLanguageTitle: 'अपनी आधिकारिक भाषा चुनें',
    chooseLanguageSubtitle:
      'अपनी भूमिका चुनने से पहले भारत की 22 आठवीं अनुसूची की आधिकारिक भाषाओं या अंग्रेज़ी में से चुनें।',
    searchLanguagePlaceholder: 'भाषा या राज्य खोजें (जैसे हिन्दी, तमिल, महाराष्ट्र, असम)...',
    proceedToRoleBtn: 'भूमिका चयन के लिए आगे बढ़ें',
    changeLanguageBtn: 'भाषा बदलें',
    selectedLanguageLabel: 'चयनित भाषा',
    gatewayTagline: 'भूमिका-पृथक प्रमाणीकरण पोर्टल',
    gatewayHeading: 'अपने समर्पित LabelSure पोर्टल में साइन इन करें',
    gatewayDescription:
      'प्रत्येक भूमिका लॉगिन के बाद अपना अलग डैशबोर्ड खोलती है। डेमो आईडी से साइन इन करें या भूमिका कार्ड पर क्लिक करें।',
    signInFormHeading: 'लॉगिन आईडी या ईमेल से साइन इन करें',
    signInFormSub: 'प्रमाणीकृत भूमिका के समर्पित डैशबोर्ड पर ले जाता है',
    loginIdLabel: 'डेमो लॉगिन आईडी या आधिकारिक ईमेल',
    passwordLabel: 'पासवर्ड',
    signInSubmitBtn: 'रोल डैशबोर्ड में साइन इन करें',
    demoReferenceTitle: 'डेमो लॉगिन संदर्भ (फ़ॉर्म भरने के लिए क्लिक करें)',
    fourPortalsHeading: '4 पृथक भूमिका पोर्टल (डेमो खाते)',
    fourPortalsSub: 'प्रत्येक लॉगिन अपना अलग डैशबोर्ड पृष्ठ खोलता है',
    demoLoginPrefix: 'डेमो लॉगिन',
    fillIdBtn: 'आईडी भरें',
    viewDirectionsBtn: 'वैधानिक निर्देश देखें',
    statutorySepHeading: 'विधिक मापविज्ञान अधिनियम, 2009 के अंतर्गत पोर्टल पृथक्करण',
    roleInspector: 'निरीक्षक',
    roleMsme: 'एमएसएमई',
    roleAdmin: 'प्रशासक',
    rolePublic: 'जनता / उपभोक्ता',
    navOverview: 'डैशबोर्ड होम',
    navInspect: 'नया निरीक्षण',
    navHistory: 'अनुपालन रिपोर्ट',
    navMonitoring: 'निगरानी',
    navComplaints: 'उपभोक्ता शिकायतें',
    navRules: 'नियम भंडार',
    signOutBtn: 'साइन आउट',
    directionOfUseBtn: 'उपयोग के निर्देश',
    dashboardLanguageLabel: 'भाषा',
    browseReportsBtn: 'सार्वजनिक रिपोर्ट देखें',
    fileComplaintBtn: 'शिकायत दर्ज करें',
    startInspectionBtn: 'निरीक्षण शुरू करें',
    runScreeningBtn: 'अनुपालन जांच चलाएं',
    backToReportsBtn: 'रिपोर्ट सूची पर वापस जाएं',
    healthScoreLabel: 'पोषण स्वास्थ्य स्कोर',
    pieChartHeading: 'अनुपालन पाई चार्ट (नियम देखने के लिए क्लिक करें)',
    ruleFindingsHeading: 'नियम निष्कर्ष और साक्ष्य',
    fsslRulesHeading: 'निरीक्षक FSSL / FSSAI एवं खाद्य सुरक्षा नियम',
    companyStandardHeading: 'वास्तविक उत्पाद बनाम कंपनी प्रकाशित मानक',
    publicNoticesHeading: 'ग्राहक और जन सुरक्षा सूचनाएं',
    govtComplaintCardTitle: 'सरकारी पोर्टल के लिए पूर्व-भराव एवं रीडायरेक्ट',
    oneClickGovtRedirectBtn: '1-क्लिक में सरकारी पोर्टल पर शिकायत भेजें',
    standingGpsHeading: 'वर्तमान जीपीएस स्थान',
  },
  bn: {
    govHeaderBanner: 'উপভোক্তা বিষয়ক, খাদ্য ও গণবণ্টন মন্ত্রক · ভারত সরকার',
    step1Badge: 'ধাপ ১ / ২ · পছন্দের সরকারি ভাষা',
    step2Badge: 'ধাপ ২ / ২ · ভূমিকা নির্বাচন ও সাইন ইন',
    chooseLanguageTitle: 'আপনার সরকারি ভাষা নির্বাচন করুন',
    chooseLanguageSubtitle: 'ভূমিকা বেছে নেওয়ার আগে ভারতের ২২টি অষ্টম তফসিলভুক্ত ভাষা বা ইংরেজি বেছে নিন।',
    searchLanguagePlaceholder: 'ভাষা বা রাজ্য খুঁজুন...',
    proceedToRoleBtn: 'ভূমিকা নির্বাচনে এগিয়ে যান',
    changeLanguageBtn: 'ভাষা পরিবর্তন করুন',
    selectedLanguageLabel: 'নির্বাচিত ভাষা',
    gatewayHeading: 'আপনার নির্ধারিত LabelSure পোর্টালে সাইন ইন করুন',
    signInSubmitBtn: 'ড্যাশবোর্ডে সাইন ইন করুন',
    fourPortalsHeading: '৪টি পৃথক ভূমিকা পোর্টাল (ডেমো অ্যাকাউন্ট)',
    demoLoginPrefix: 'ডেমো লগইন',
    roleInspector: 'পরিদর্শক',
    roleMsme: 'এমএসএমই',
    roleAdmin: 'অ্যাডমিন',
    rolePublic: 'সাধারণ নাগরিক',
    navOverview: 'ড্যাশবোর্ড হোম',
    navInspect: 'নতুন পরিদর্শন',
    navHistory: 'সম্মতি প্রতিবেদন',
    navMonitoring: 'পর্যবেক্ষণ',
    navComplaints: 'অভিযোগ পোর্টাল',
    navRules: 'নিয়মাবলী',
    signOutBtn: 'সাইন আউট',
    dashboardLanguageLabel: 'ভাষা',
    healthScoreLabel: 'পুষ্টি স্বাস্থ্য স্কোর',
    oneClickGovtRedirectBtn: '১-ক্লিকে সরকারি পোর্টালে অভিযোগ পাঠান',
  },
  te: {
    govHeaderBanner: 'వినియోగదారుల వ్యవహారాలు, ఆహారం & ప్రజా పంపిణీ మంత్రిత్వ శాఖ · భారత ప్రభుత్వం',
    step1Badge: 'దశ 1 / 2 · ప్రాధాన్య అధికారిక భాష',
    step2Badge: 'దశ 2 / 2 · పాత్ర ఎంపిక & సైన్ ఇన్',
    chooseLanguageTitle: 'మీ అధికారిక భాషను ఎంచుకోండి',
    chooseLanguageSubtitle: 'మీ పోర్టల్ పాత్రను ఎంచుకునే ముందు భారతదేశ 22 షెడ్యూల్డ్ భాషలు లేదా ఇంగ్లీష్ ఎంచుకోండి.',
    searchLanguagePlaceholder: 'భాష లేదా రాష్ట్రాన్ని వెతకండి...',
    proceedToRoleBtn: 'పాత్ర ఎంపికకు కొనసాగండి',
    changeLanguageBtn: 'భాష మార్చండి',
    selectedLanguageLabel: 'ఎంచుకున్న భాష',
    gatewayHeading: 'మీ ప్రత్యేక LabelSure పోర్టల్‌లో సైన్ ఇన్ చేయండి',
    signInSubmitBtn: 'డ్యాష్‌బోర్డ్‌లోకి సైన్ ఇన్ చేయండి',
    fourPortalsHeading: '4 వేరువేరు పాత్ర పోర్టల్‌లు (డెమో ఖాతాలు)',
    demoLoginPrefix: 'డెమో లాగిన్',
    roleInspector: 'ఇన్‌స్పెక్టర్',
    roleMsme: 'ఎంఎస్‌ఎంఈ',
    roleAdmin: 'అడ్మిన్',
    rolePublic: 'ప్రజా వినియోగదారు',
    navOverview: 'డ్యాష్‌బోర్డ్ హోమ్',
    navInspect: 'కొత్త తనిఖీ',
    navHistory: 'నివేదికలు',
    navMonitoring: 'పర్యవేక్షణ',
    navComplaints: 'ఫిర్యాదులు',
    navRules: 'నియమాలు',
    signOutBtn: 'సైన్ అవుట్',
    dashboardLanguageLabel: 'భాష',
    healthScoreLabel: 'పోషకాహార ఆరోగ్య స్కోరు',
    oneClickGovtRedirectBtn: '1-క్లిక్ ప్రభుత్వ పోర్టల్‌కు పంపండి',
  },
  mr: {
    govHeaderBanner: 'ग्राहक व्यवहार, अन्न आणि सार्वजनिक वितरण मंत्रालय · भारत सरकार',
    step1Badge: 'पायरी १ / २ · पसंतीची अधिकृत भाषा',
    step2Badge: 'पायरी २ / २ · भूमिका निवड व साइन इन',
    chooseLanguageTitle: 'तुमची अधिकृत भाषा निवडा',
    chooseLanguageSubtitle: 'पोर्टल भूमिका निवडण्यापूर्वी भारताच्या २२ अधिकृत भाषांपैकी किंवा इंग्रजी निवडा.',
    searchLanguagePlaceholder: 'भाषा किंवा राज्य शोधा (उदा. मराठी, तमिळ, हिंदी)...',
    proceedToRoleBtn: 'भूमिका निवडीकडे पुढे जा',
    changeLanguageBtn: 'भाषा बदला',
    selectedLanguageLabel: 'निवडलेली भाषा',
    gatewayHeading: 'तुमच्या समर्पित LabelSure पोर्टलवर साइन इन करा',
    signInSubmitBtn: 'रोल डॅशबोर्डमध्ये साइन इन करा',
    fourPortalsHeading: '४ स्वतंत्र भूमिका पोर्टल (डेमो खाती)',
    demoLoginPrefix: 'डेमो लॉगिन',
    roleInspector: 'निरीक्षक',
    roleMsme: 'एमएसएमई',
    roleAdmin: 'प्रशासक',
    rolePublic: 'सर्वसामान्य नागरिक',
    navOverview: 'डॅशबोर्ड मुख्यपृष्ठ',
    navInspect: 'नवीन तपासणी',
    navHistory: 'अनुपालन अहवाल',
    navMonitoring: 'निरीक्षण',
    navComplaints: 'तक्रार पोर्टल',
    navRules: 'नियम संग्रह',
    signOutBtn: 'साइन आउट',
    dashboardLanguageLabel: 'भाषा',
    healthScoreLabel: 'पोषण आरोग्य गुण',
    oneClickGovtRedirectBtn: '१-क्लिक सरकारी पोर्टलवर तक्रार पाठवा',
  },
  ta: {
    govHeaderBanner: 'நுகர்வோர் விவகாரங்கள், உணவு மற்றும் பொது விநியோக அமைச்சகம் · இந்திய அரசு',
    step1Badge: 'படி 1 / 2 · விருப்பமான அதிகாரப்பூர்வ மொழி',
    step2Badge: 'படி 2 / 2 · பங்கு தேர்வு மற்றும் உள்நுழைவு',
    chooseLanguageTitle: 'உங்கள் அதிகாரப்பூர்வ மொழியைத் தேர்ந்தெடுக்கவும்',
    chooseLanguageSubtitle: 'உங்கள் பங்கைத் தேர்ந்தெடுப்பதற்கு முன் இந்தியாவின் 22 அட்டவணை மொழிகள் அல்லது ஆங்கிலத்தைத் தேர்ந்தெடுக்கவும்.',
    searchLanguagePlaceholder: 'மொழி அல்லது மாநிலத்தைத் தேடுங்கள்...',
    proceedToRoleBtn: 'பங்கு தேர்விற்குத் தொடரவும்',
    changeLanguageBtn: 'மொழியை மாற்று',
    selectedLanguageLabel: 'தேர்ந்தெடுக்கப்பட்ட மொழி',
    gatewayHeading: 'உங்கள் LabelSure போர்ட்டலில் உள்நுழையவும்',
    signInSubmitBtn: 'டாஷ்போர்டில் உள்நுழையவும்',
    fourPortalsHeading: '4 தனித்தனி பங்கு போர்ட்டல்கள் (டெமோ கணக்குகள்)',
    demoLoginPrefix: 'டெமோ உள்நுழைவு',
    roleInspector: 'ஆய்வாளர்',
    roleMsme: 'குறு சிறு தொழில்',
    roleAdmin: 'நிர்வாகி',
    rolePublic: 'பொது நுகர்வோர்',
    navOverview: 'டாஷ்போர்டு முகப்பு',
    navInspect: 'புதிய ஆய்வு',
    navHistory: 'இணக்க அறிக்கைகள்',
    navMonitoring: 'கண்காணிப்பு',
    navComplaints: 'புகார் தளம்',
    navRules: 'விதிகள்',
    signOutBtn: 'வெளியேறு',
    dashboardLanguageLabel: 'மொழி',
    healthScoreLabel: 'ஊட்டச்சத்து சுகாதார மதிப்பெண்',
    oneClickGovtRedirectBtn: '1-கிளிக்கில் அரசு போர்ட்டலுக்கு அனுப்பவும்',
  },
  ur: {
    govHeaderBanner: 'وزارت امور صارفین، خوراک و عوامی تقسیم · حکومت ہند',
    step1Badge: 'مرحلہ 1 از 2 · ترجیحی سرکاری زبان',
    step2Badge: 'مرحلہ 2 از 2 · کردار کا انتخاب اور سائن ان',
    chooseLanguageTitle: 'اپنی سرکاری زبان منتخب کریں',
    chooseLanguageSubtitle: 'کردار منتخب کرنے سے پہلے ہندوستان کی 22 سرکاری زبانوں یا انگریزی میں سے انتخاب کریں۔',
    searchLanguagePlaceholder: 'زبان یا ریاست تلاش کریں...',
    proceedToRoleBtn: 'کردار کے انتخاب پر آگے بڑھیں',
    changeLanguageBtn: 'زبان تبدیل کریں',
    selectedLanguageLabel: 'منتخب زبان',
    gatewayHeading: 'اپنے مخصوص LabelSure پورٹل میں سائن ان کریں',
    signInSubmitBtn: 'رول ڈیش بورڈ میں سائن ان کریں',
    fourPortalsHeading: '4 الگ کردار پورٹلز (ڈیمو اکاؤنٹس)',
    demoLoginPrefix: 'ڈیمو لاگ ان',
    roleInspector: 'انسپکٹر',
    roleMsme: 'ایم ایس ایم ای',
    roleAdmin: 'ایڈمن',
    rolePublic: 'عوام / صارف',
    navOverview: 'ڈیش بورڈ ہوم',
    navInspect: 'نیا معائنہ',
    navHistory: 'تعمیل رپورٹس',
    navMonitoring: 'نگرانی',
    navComplaints: 'شکایات پورٹل',
    navRules: 'قواعد',
    signOutBtn: 'سائن آؤٹ',
    dashboardLanguageLabel: 'زبان',
    healthScoreLabel: 'غذائی صحت کا اسکور',
    oneClickGovtRedirectBtn: '1-کلک سرکاری پورٹل پر شکایت بھیجیں',
  },
  gu: {
    govHeaderBanner: 'ગ્રાહક બાબતો, ખાદ્ય અને જાહેર વિતરણ મંત્રાલય · ભારત સરકાર',
    step1Badge: 'પગલું ૧ / ૨ · પસંદગીની સત્તાવાર ભાષા',
    step2Badge: 'પગલું ૨ / ૨ · ભૂમિકા પસંદગી અને સાઇન ઇન',
    chooseLanguageTitle: 'તમારી સત્તાવાર ભાષા પસંદ કરો',
    chooseLanguageSubtitle: 'ભૂમિકા પસંદ કરતા પહેલા ભારતની ૨૨ માન્ય ભાષાઓ અથવા અંગ્રેજી પસંદ કરો.',
    searchLanguagePlaceholder: 'ભાષા અથવા રાજ્ય શોધો...',
    proceedToRoleBtn: 'ભૂમિકા પસંદગી માટે આગળ વધો',
    changeLanguageBtn: 'ભાષા બદલો',
    selectedLanguageLabel: 'પસંદ કરેલ ભાષા',
    gatewayHeading: 'તમારા સમર્પિત LabelSure પોર્ટલમાં સાઇન ઇન કરો',
    signInSubmitBtn: 'ડેશબોર્ડમાં સાઇન ઇન કરો',
    fourPortalsHeading: '૪ અલગ ભૂમિકા પોર્ટલ (ડેમો એકાઉન્ટ્સ)',
    demoLoginPrefix: 'ડેમો લોગિન',
    roleInspector: 'નિરીક્ષક',
    roleMsme: 'એમએસએમઈ',
    roleAdmin: 'એડમિન',
    rolePublic: 'સામાન્ય નાગરિક',
    navOverview: 'ડેશબોર્ડ હોમ',
    navInspect: 'નવું નિરીક્ષણ',
    navHistory: 'અનુપાલન અહેવાલો',
    navMonitoring: 'દેખરેખ',
    navComplaints: 'ફરિયાદ પોર્ટલ',
    navRules: 'નિયમો',
    signOutBtn: 'સાઇન આઉટ',
    dashboardLanguageLabel: 'ભાષા',
    healthScoreLabel: 'પોષણ સ્વાસ્થ્ય સ્કોર',
    oneClickGovtRedirectBtn: '૧-ક્લિકમાં સરકારી પોર્ટલ પર મોકલો',
  },
  kn: {
    govHeaderBanner: 'ಗ್ರಾಹಕ ವ್ಯವಹಾರಗಳು, ಆಹಾರ ಮತ್ತು ಸಾರ್ವಜನಿಕ ವಿತರಣಾ ಸಚಿವಾಲಯ · ಭಾರತ ಸರ್ಕಾರ',
    step1Badge: 'ಹಂತ 1 / 2 · ಆದ್ಯತೆಯ ಅಧಿಕೃತ ಭಾಷೆ',
    step2Badge: 'ಹಂತ 2 / 2 · ಪಾತ್ರ ಆಯ್ಕೆ ಮತ್ತು ಸೈನ್ ಇನ್',
    chooseLanguageTitle: 'ನಿಮ್ಮ ಅಧಿಕೃತ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    chooseLanguageSubtitle: 'ಪಾತ್ರವನ್ನು ಆಯ್ಕೆ ಮಾಡುವ ಮೊದಲು ಭಾರತದ 22 ಅಧಿಕೃತ ಭಾಷೆಗಳು ಅಥವಾ ಇಂಗ್ಲಿಷ್ ಆಯ್ಕೆಮಾಡಿ.',
    searchLanguagePlaceholder: 'ಭಾಷೆ ಅಥವಾ ರಾಜ್ಯವನ್ನು ಹುಡುಕಿ...',
    proceedToRoleBtn: 'ಪಾತ್ರದ ಆಯ್ಕೆಗೆ ಮುಂದುವರಿಯಿರಿ',
    changeLanguageBtn: 'ಭಾಷೆ ಬದಲಾಯಿಸಿ',
    selectedLanguageLabel: 'ಆಯ್ಕೆಯಾದ ಭಾಷೆ',
    gatewayHeading: 'ನಿಮ್ಮ LabelSure ಪೋರ್ಟಲ್‌ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
    signInSubmitBtn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
    fourPortalsHeading: '4 ಪ್ರತ್ಯೇಕ ಪಾತ್ರ ಪೋರ್ಟಲ್‌ಗಳು (ಡೆಮೊ ಖಾತೆಗಳು)',
    demoLoginPrefix: 'ಡೆಮೊ ಲಾಗಿನ್',
    roleInspector: 'ಇನ್‌ಸ್ಪೆಕ್ಟರ್',
    roleMsme: 'ಎಂಎಸ್‌ಎಂಇ',
    roleAdmin: 'ನಿರ್ವಾಹಕ',
    rolePublic: 'ಸಾರ್ವಜನಿಕ ಗ್ರಾಹಕ',
    navOverview: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮುಖಪುಟ',
    navInspect: 'ಹೊಸ ತಪಾಸಣೆ',
    navHistory: 'ಅನುಸರಣೆ ವರದಿಗಳು',
    navMonitoring: 'ಮೇಲ್ವಿಚಾರಣೆ',
    navComplaints: 'ದೂರು ಪೋರ್ಟಲ್',
    navRules: 'ನಿಯಮಗಳು',
    signOutBtn: 'ಸೈನ್ ಔಟ್',
    dashboardLanguageLabel: 'ಭಾಷೆ',
    healthScoreLabel: 'ಪೌಷ್ಟಿಕಾಂಶ ಆರೋಗ್ಯ ಸ್ಕೋರ್',
    oneClickGovtRedirectBtn: '1-ಕ್ಲಿಕ್ ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್‌ಗೆ ಕಳುಹಿಸಿ',
  },
  or: {
    govHeaderBanner: 'ଖାଉଟି ବ୍ୟାପାର, ଖାଦ୍ୟ ଓ ସାଧାରଣ ବଣ୍ଟନ ମନ୍ତ୍ରଣାଳୟ · ଭାରତ ସରକାର',
    step1Badge: 'ସୋପାନ ୧ / ୨ · ପସନ୍ଦର ସରକାରୀ ଭାଷା',
    step2Badge: 'ସୋପାନ ୨ / ୨ · ଭୂମିକା ଚୟନ ଓ ସାଇନ୍ ଇନ୍',
    chooseLanguageTitle: 'ଆପଣଙ୍କର ସରକାରୀ ଭାଷା ବାଛନ୍ତୁ',
    chooseLanguageSubtitle: 'ଭୂମିକା ବାଛିବା ପୂର୍ବରୁ ଭାରତର ୨୨ଟି ସରକାରୀ ଭାଷା କିମ୍ବା ଇଂରାଜୀ ବାଛନ୍ତୁ।',
    searchLanguagePlaceholder: 'ଭାଷା କିମ୍ବା ରାଜ୍ୟ ଖୋଜନ୍ତୁ...',
    proceedToRoleBtn: 'ଭୂମିକା ଚୟନକୁ ଆଗକୁ ବଢ଼ନ୍ତୁ',
    changeLanguageBtn: 'ଭାଷା ବଦଳାନ୍ତୁ',
    selectedLanguageLabel: 'ଚୟନିତ ଭାଷା',
    gatewayHeading: 'ଆପଣଙ୍କ LabelSure ପୋର୍ଟାଲରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ',
    signInSubmitBtn: 'ଡ୍ୟାସବୋର୍ଡରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ',
    fourPortalsHeading: '୪ଟି ପୃଥକ ଭୂମିକା ପୋର୍ଟାଲ୍',
    demoLoginPrefix: 'ଡେମୋ ଲଗଇନ୍',
    roleInspector: 'ନିରୀକ୍ଷକ',
    roleMsme: 'ଏମ୍ଏସ୍ଏମ୍ଇ',
    roleAdmin: 'ଆଡମିନ୍',
    rolePublic: 'ସାଧାରଣ ଜନତା',
    navOverview: 'ଡ୍ୟାସବୋର୍ଡ ହୋମ୍',
    navInspect: 'ନୂଆ ଯାଞ୍ଚ',
    navHistory: 'ରିପୋର୍ଟଗୁଡ଼ିକ',
    navMonitoring: 'ମନିଟରିଂ',
    navComplaints: 'ଅଭିଯୋଗ ପୋର୍ଟାଲ୍',
    navRules: 'ନିୟମାବଳୀ',
    signOutBtn: 'ସାଇନ୍ ଆଉଟ୍',
    dashboardLanguageLabel: 'ଭାଷା',
    healthScoreLabel: 'ପୁଷ୍ଟି ସ୍ୱାସ୍ଥ୍ୟ ସ୍କୋର',
    oneClickGovtRedirectBtn: '୧-କ୍ଲିକ୍ ସରକାରୀ ପୋର୍ଟାଲକୁ ପଠାନ୍ତୁ',
  },
  ml: {
    govHeaderBanner: 'ഉപഭോക്തൃകാര്യ, ഭക്ഷ്യ, പൊതുവിതരണ മന്ത്രാലയം · ഭാരത സർക്കാർ',
    step1Badge: 'ഘട്ടം 1 / 2 · തിരഞ്ഞെടുത്ത ഔദ്യോഗിക ഭാഷ',
    step2Badge: 'ഘട്ടം 2 / 2 · റോൾ തിരഞ്ഞെടുക്കലും സൈൻ ഇന്നും',
    chooseLanguageTitle: 'നിങ്ങളുടെ ഔദ്യോഗിക ഭാഷ തിരഞ്ഞെടുക്കുക',
    chooseLanguageSubtitle: 'റോൾ തിരഞ്ഞെടുക്കുന്നതിന് മുമ്പ് ഇന്ത്യയുടെ 22 ഔദ്യോഗിക ഭാഷകളിൽ ഒന്ന് തിരഞ്ഞെടുക്കുക.',
    searchLanguagePlaceholder: 'ഭാഷയോ സംസ്ഥാനമോ തിരയുക...',
    proceedToRoleBtn: 'റോൾ തിരഞ്ഞെടുപ്പിലേക്ക് തുടരുക',
    changeLanguageBtn: 'ഭാഷ മാറ്റുക',
    selectedLanguageLabel: 'തിരഞ്ഞെടുത്ത ഭാഷ',
    gatewayHeading: 'നിങ്ങളുടെ LabelSure പോർട്ടലിൽ സൈൻ ഇൻ ചെയ്യുക',
    signInSubmitBtn: 'ഡാഷ്ബോർഡിൽ പ്രവേശിക്കുക',
    fourPortalsHeading: '4 പ്രത്യേക റോൾ പോർട്ടലുകൾ',
    demoLoginPrefix: 'ഡെമോ ലോഗിൻ',
    roleInspector: 'ഇൻസ്പെക്ടർ',
    roleMsme: 'എം.എസ്.എം.ഇ',
    roleAdmin: 'അഡ്മിൻ',
    rolePublic: 'പൊതു ഉപഭോക്താവ്',
    navOverview: 'ഡാഷ്ബോർഡ് ഹോം',
    navInspect: 'പുതിയ പരിശോധന',
    navHistory: 'റിപ്പോർട്ടുകൾ',
    navMonitoring: 'നിരീക്ഷണം',
    navComplaints: 'പരാതി പോർട്ടൽ',
    navRules: 'നിയമങ്ങൾ',
    signOutBtn: 'സൈൻ ഔട്ട്',
    dashboardLanguageLabel: 'ഭാഷ',
    healthScoreLabel: 'പോഷകാഹാര സ്കോർ',
    oneClickGovtRedirectBtn: '1-ക്ലിക്കിൽ സർക്കാർ പോർട്ടലിലേക്ക് അയക്കുക',
  },
  pa: {
    govHeaderBanner: 'ਖਪਤਕਾਰ ਮਾਮਲੇ, ਖੁਰਾਕ ਅਤੇ ਜਨਤਕ ਵੰਡ ਮੰਤਰਾਲਾ · ਭਾਰਤ ਸਰਕਾਰ',
    step1Badge: 'ਕਦਮ 1 / 2 · ਪਸੰਦੀਦਾ ਸਰਕਾਰੀ ਭਾਸ਼ਾ',
    step2Badge: 'ਕਦਮ 2 / 2 · ਭੂਮਿਕਾ ਚੋਣ ਅਤੇ ਸਾਈਨ ਇਨ',
    chooseLanguageTitle: 'ਆਪਣੀ ਸਰਕਾਰੀ ਭਾਸ਼ਾ ਚੁਣੋ',
    chooseLanguageSubtitle: 'ਭੂਮਿਕਾ ਚੁਣਨ ਤੋਂ ਪਹਿਲਾਂ ਭਾਰਤ ਦੀਆਂ 22 ਅਧਿਕਾਰਤ ਭਾਸ਼ਾਵਾਂ ਜਾਂ ਅੰਗਰੇਜ਼ੀ ਚੁਣੋ।',
    searchLanguagePlaceholder: 'ਭਾਸ਼ਾ ਜਾਂ ਰਾਜ ਖੋਜੋ...',
    proceedToRoleBtn: 'ਭੂਮਿਕਾ ਚੋਣ ਵੱਲ ਵਧੋ',
    changeLanguageBtn: 'ਭਾਸ਼ਾ ਬਦਲੋ',
    selectedLanguageLabel: 'ਚੁਣੀ ਭਾਸ਼ਾ',
    gatewayHeading: 'ਆਪਣੇ LabelSure ਪੋਰਟਲ ਵਿੱਚ ਸਾਈਨ ਇਨ ਕਰੋ',
    signInSubmitBtn: 'ਡੈਸ਼ਬੋਰਡ ਵਿੱਚ ਸਾਈਨ ਇਨ ਕਰੋ',
    fourPortalsHeading: '4 ਵੱਖਰੇ ਭੂਮਿਕਾ ਪੋਰਟਲ (ਡੈਮੋ ਖਾਤੇ)',
    demoLoginPrefix: 'ਡੈਮੋ ਲੌਗਇਨ',
    roleInspector: 'ਇੰਸਪੈਕਟਰ',
    roleMsme: 'ਐਮਐਸਐਮਈ',
    roleAdmin: 'ਐਡਮਿਨ',
    rolePublic: 'ਆਮ ਜਨਤਾ',
    navOverview: 'ਡੈਸ਼ਬੋਰਡ ਹੋਮ',
    navInspect: 'ਨਵੀਂ ਜਾਂਚ',
    navHistory: 'ਰਿਪੋਰਟਾਂ',
    navMonitoring: 'ਨਿਗਰਾਨੀ',
    navComplaints: 'ਸ਼ਿਕਾਇਤ ਪੋਰਟਲ',
    navRules: 'ਨਿਯਮ',
    signOutBtn: 'ਸਾਈਨ ਆਊਟ',
    dashboardLanguageLabel: 'ਭਾਸ਼ਾ',
    healthScoreLabel: 'ਪੋਸ਼ਣ ਸਿਹਤ ਸਕੋਰ',
    oneClickGovtRedirectBtn: '1-ਕਲਿੱਕ ਨਾਲ ਸਰਕਾਰੀ ਪੋਰਟਲ ਤੇ ਭੇਜੋ',
  },
  as: {
    govHeaderBanner: 'গ্ৰাহক পৰিক্ৰমা, খাদ্য আৰু ৰাজহুৱা বিতৰণ মন্ত্ৰালয় · ভাৰত চৰকাৰ',
    step1Badge: 'পদক্ষেপ ১ / ২ · পচন্দৰ চৰকাৰী ভাষা',
    step2Badge: 'পদক্ষেপ ২ / ২ · ভূমিকা নিৰ্বাচন আৰু ছাইন ইন',
    chooseLanguageTitle: 'আপোনাৰ চৰকাৰী ভাষা বাছনি কৰক',
    chooseLanguageSubtitle: 'ভূমিকা বাছনি কৰাৰ আগতে ভাৰতৰ ২২টা চৰকাৰী ভাষা বা ইংৰাজী বাছনি কৰক।',
    searchLanguagePlaceholder: 'ভাষা বা ৰাজ্য বিচাৰক...',
    proceedToRoleBtn: 'ভূমিকা নিৰ্বাচনলৈ আগবাঢ়ক',
    changeLanguageBtn: 'ভাষা সলনি কৰক',
    selectedLanguageLabel: 'বাছনি কৰা ভাষা',
    gatewayHeading: 'আপোনাৰ LabelSure পৰ্টেলত ছাইন ইন কৰক',
    signInSubmitBtn: 'ডেশ্ববৰ্ডত ছাইন ইন কৰক',
    demoLoginPrefix: 'ডেমো লগইন',
    roleInspector: 'পৰিদৰ্শক',
    rolePublic: 'ৰাজহুৱা ব্যৱহাৰকাৰী',
    navOverview: 'ডেশ্ববৰ্ড গৃহপৃষ্ঠা',
    navHistory: 'প্ৰতিবেদন',
    navComplaints: 'অভিযোগ পৰ্টেল',
    signOutBtn: 'ছাইন আউট',
    dashboardLanguageLabel: 'ভাষা',
  },
  mai: {
    step1Badge: 'चरण 1 / 2 · पसिंदीदा आधिकारिक भाषा',
    step2Badge: 'चरण 2 / 2 · भूमिका चयन आ साइन इन',
    chooseLanguageTitle: 'अपन आधिकारिक भाषा चुनू',
    proceedToRoleBtn: 'भूमिका चयन लेल आगाँ बढ़ू',
    changeLanguageBtn: 'भाषा बदलू',
    selectedLanguageLabel: 'चुनल भाषा',
    gatewayHeading: 'अपन LabelSure पोर्टल मे साइन इन करू',
    signInSubmitBtn: 'डैशबोर्ड मे साइन इन करू',
    dashboardLanguageLabel: 'भाषा',
    signOutBtn: 'साइन आउट',
  },
  sat: {
    step1Badge: 'ᱛᱷᱚᱠ ᱑ / ᱒ · ᱠᱩᱥᱤᱭᱟᱜ ᱥᱚᱨᱠᱟᱨᱤ ᱯᱟᱹᱨᱥᱤ',
    step2Badge: 'ᱛᱷᱚᱠ ᱒ / ᱒ · ᱨᱳᱞ ᱵᱟᱪᱷᱟᱣ ᱟᱨ ᱥᱟᱭᱤᱱ ᱤᱱ',
    chooseLanguageTitle: 'ᱟᱢᱟᱜ ᱥᱚᱨᱠᱟᱨᱤ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ',
    proceedToRoleBtn: 'ᱨᱳᱞ ᱵᱟᱪᱷᱟᱣ ᱥᱮᱫ ᱞᱟᱦᱟᱜ ᱢᱮ',
    changeLanguageBtn: 'ᱯᱟᱹᱨᱥᱤ ᱵᱚᱫᱚᱞ ᱢᱮ',
    selectedLanguageLabel: 'ᱵᱟᱪᱷᱟᱣ ᱟᱠᱟᱱ ᱯᱟᱹᱨᱥᱤ',
    gatewayHeading: 'ᱟᱢᱟᱜ LabelSure ᱯᱳᱨᱴᱟᱞ ᱨᱮ ᱥᱟᱭᱤᱱ ᱤᱱ ᱢᱮ',
    dashboardLanguageLabel: 'ᱯᱟᱹᱨᱥᱤ',
  },
  ks: {
    step1Badge: 'قدم ۱ / ۲ · سرکاری زبان',
    step2Badge: 'قدم ۲ / ۲ · کردار انتخاب',
    chooseLanguageTitle: 'پَنٕنؠ سرکاری زَبان ژٲرِو',
    proceedToRoleBtn: 'کردار ژارنَس پؠٹھ بَرٛونٛہہ گَژھِو',
    changeLanguageBtn: 'زَبان بَدلٲوِو',
    selectedLanguageLabel: 'ژٲرِتھ زَبان',
    gatewayHeading: 'LabelSure پورٹل مَنٛز سائن اِن کٔرِو',
    dashboardLanguageLabel: 'زَبان',
  },
  ne: {
    govHeaderBanner: 'उपभोक्ता मामिला, खाद्य तथा सार्वजनिक वितरण मन्त्रालय · भारत सरकार',
    step1Badge: 'चरण १ / २ · रोजिएको आधिकारिक भाषा',
    step2Badge: 'चरण २ / २ · भूमिका छनोट र साइन इन',
    chooseLanguageTitle: 'आफ्नो आधिकारिक भाषा छान्नुहोस्',
    chooseLanguageSubtitle: 'भूमिका छान्नु अघि भारतका २२ आधिकारिक भाषाहरू वा अंग्रेजी छान्नुहोस्।',
    proceedToRoleBtn: 'भूमिका छनोटमा अगाडि बढ्नुहोस्',
    changeLanguageBtn: 'भाषा परिवर्तन गर्नुहोस्',
    selectedLanguageLabel: 'छानिएको भाषा',
    gatewayHeading: 'तपाईंको LabelSure पोर्टलमा साइन इन गर्नुहोस्',
    signInSubmitBtn: 'ड्यासबोर्डमा साइन इन गर्नुहोस्',
    dashboardLanguageLabel: 'भाषा',
    signOutBtn: 'साइन आउट',
  },
  kok: {
    step1Badge: 'पावल १ / २ · आवडची अधिकृत भास',
    step2Badge: 'पावल २ / २ · भूमिका निवड आनी सायन इन',
    chooseLanguageTitle: 'तुमची अधिकृत भास निवडात',
    proceedToRoleBtn: 'भूमिका निवडी खातीर मुखार वचात',
    changeLanguageBtn: 'भास बदलात',
    selectedLanguageLabel: 'निवडिल्ली भास',
    gatewayHeading: 'तुमच्या LabelSure पोर्टलाचेर सायन इन करात',
    dashboardLanguageLabel: 'भास',
    signOutBtn: 'सायन आउट',
  },
  sd: {
    step1Badge: 'مرحلو ۱ / ۲ · سرڪاري ٻولي',
    step2Badge: 'مرحلو ۲ / ۲ · ڪردار چونڊ',
    chooseLanguageTitle: 'پنهنجي سرڪاري ٻولي چونڊيو',
    proceedToRoleBtn: 'ڪردار چونڊڻ لاءِ اڳتي وڌو',
    changeLanguageBtn: 'ٻولي تبديل ڪريو',
    selectedLanguageLabel: 'چونڊيل ٻولي',
    gatewayHeading: 'LabelSure پورٽل ۾ سائن ان ڪريو',
    dashboardLanguageLabel: 'ٻولي',
  },
  doi: {
    step1Badge: 'चरण 1 / 2 · चुनी दी सरकारी भाशा',
    step2Badge: 'चरण 2 / 2 · भूमिका चोन ते साइन इन',
    chooseLanguageTitle: 'अपनी सरकारी भाशा चुनो',
    proceedToRoleBtn: 'भूमिका चोन लेई अग्गें बधो',
    changeLanguageBtn: 'भाशा बदलो',
    selectedLanguageLabel: 'चुनी दी भाशा',
    gatewayHeading: 'अपने LabelSure पोर्टल च साइन इन करो',
    dashboardLanguageLabel: 'भाशा',
    signOutBtn: 'साइन आउट',
  },
  mni: {
    step1Badge: 'তাঙ্কক ১ / ২ · পাম্বা লোন',
    step2Badge: 'তাঙ্কক ২ / ২ · শক্লোন খনবা অমসুং সাইন ইন',
    chooseLanguageTitle: 'অদোমগী ওফিসিয়েল লোন খনবিয়ু',
    proceedToRoleBtn: 'শক্লোন খনবদা চঙশিনবিয়ু',
    changeLanguageBtn: 'লোন হোংদোকপিযু',
    selectedLanguageLabel: 'খনলবা লোন',
    gatewayHeading: 'LabelSure পোর্তেলদা সাইন ইন তৌবিয়ু',
    dashboardLanguageLabel: 'লোন',
  },
  brx: {
    step1Badge: 'थाखो १ / २ · मोजां मोननाय राव',
    step2Badge: 'थाखो २ / २ · बिबान सायखनाय',
    chooseLanguageTitle: 'नोंथांनि सरकारी रावखौ सायख',
    proceedToRoleBtn: 'बिबान सायखनो सिगां थां',
    changeLanguageBtn: 'राव सोलाय',
    selectedLanguageLabel: 'सायखजानाय राव',
    gatewayHeading: 'LabelSure पर्टेलाव साइन इन खालाम',
    dashboardLanguageLabel: 'राव',
  },
  sa: {
    govHeaderBanner: 'उपभोक्तृकार्य-खाद्य-सार्वजनिकवितरणमन्त्रालयः · भारतसर्वकारः',
    step1Badge: 'सोपानम् १ / २ · अभीष्टा राजभाषा',
    step2Badge: 'सोपानम् २ / २ · भूमिकाचयनम् प्रवेशश्च',
    chooseLanguageTitle: 'स्वकीयाम् आधिकारिकभाषाम् चिनुत',
    chooseLanguageSubtitle: 'भूमिकाचयनात् पूर्वम् भारतस्य २२ संविधानमान्यासु भाषासु आङ्ग्लभाषायां वा एकां चिनुत।',
    proceedToRoleBtn: 'भूमिकाचयनाय अग्रे गच्छन्तु',
    changeLanguageBtn: 'भाषाम् परिवर्तयन्तु',
    selectedLanguageLabel: 'चिता भाषा',
    gatewayHeading: 'स्वकीये LabelSure प्रवेशद्वारे प्रविशन्तु',
    signInSubmitBtn: 'कार्यपट्टे प्रविशन्तु',
    dashboardLanguageLabel: 'भाषा',
    signOutBtn: 'बहिर्गच्छन्तु',
  },
};

const OFFICIAL_CODE_SET = new Set<string>(OFFICIAL_INDIAN_LANGUAGES.map((l) => l.code));

export function isValidOfficialLanguageCode(raw: unknown): raw is OfficialLanguageCode {
  return typeof raw === 'string' && OFFICIAL_CODE_SET.has(raw);
}

export function getOfficialLanguageMeta(code: OfficialLanguageCode): OfficialLanguageMeta {
  return (
    OFFICIAL_INDIAN_LANGUAGES.find((l) => l.code === code) ?? OFFICIAL_INDIAN_LANGUAGES[0]
  );
}

export function getTranslation(lang: OfficialLanguageCode, key: TranslationKey): string {
  if (lang === 'en') return EN_TRANSLATIONS[key];
  const pack = REGIONAL_PACKS[lang];
  return pack?.[key] ?? EN_TRANSLATIONS[key];
}

export function filterOfficialLanguages(query: string): OfficialLanguageMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return OFFICIAL_INDIAN_LANGUAGES;
  return OFFICIAL_INDIAN_LANGUAGES.filter(
    (lang) =>
      lang.englishName.toLowerCase().includes(q) ||
      lang.nativeName.toLowerCase().includes(q) ||
      lang.states.toLowerCase().includes(q) ||
      lang.code.toLowerCase() === q
  );
}
