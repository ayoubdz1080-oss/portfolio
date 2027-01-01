/**
 * ====================================================================
 * AYOUB | PROFESSIONAL VIDEO EDITOR PORTFOLIO
 * Main Interactive Logic & Dynamic Engine
 * ====================================================================
 */

(function () {
  'use strict';

  const DATA = window.AYOUB_DATA;
  if (!DATA) {
    console.error('AYOUB_DATA not found. Please ensure data.js is loaded.');
    return;
  }

  // --- STATE ---
  const ARAB_COUNTRIES = new Set(['DZ', 'MA', 'TN', 'LY', 'MR', 'EG', 'SD', 'SO', 'DJ', 'KM', 'SA', 'AE', 'QA', 'KW', 'BH', 'OM', 'YE', 'IQ', 'SY', 'LB', 'JO', 'PS']);

  function getExplicitUrlLang() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const q = (params.get('lang') || '').toLowerCase();
      if (q === 'en' || q === 'ar') return q;
      const h = (window.location.hash || '').toLowerCase();
      if (h === '#en' || h === '#english') return 'en';
      if (h === '#ar' || h === '#arabic') return 'ar';
    } catch (_) {}
    return null;
  }

  let currentLang = getExplicitUrlLang() || localStorage.getItem('ayoub_lang') || window.__AYOUB_INIT_LANG || 'ar';
  let currentFilter = 'all';
  const ITEMS_PER_PAGE = 6;
  let visibleCount = ITEMS_PER_PAGE;

  let typingTimer = null;
  let typingIndex = 0;
  let charIndex = 0;
  let isDeleting = false;

  // Helper: Resolve uploaded asset paths against active backend URL when opened via file:/// or GitHub Pages
  function resolveAssetUrl(url) {
    if (!url) return '';
    if (typeof window.resolveAssetUrl === 'function') return window.resolveAssetUrl(url);
    return url;
  }

  // Helper: check reduced motion
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- TRANSLATION DICTIONARY ---
  const I18N = {
    ar: {
      site_title: "أيوب | مونتير ومحرر فيديو سينمائي محترف",
      nav_home: "الرئيسية",
      nav_about: "من أنا",
      nav_creators: "صناع المحتوى",
      nav_showreel: "العرض السينمائي",
      nav_compare: "قبل وبعد",
      nav_projects: "معرض الأعمال",
      nav_services: "خدماتي",
      nav_skills: "البرامج والمهارات",
      nav_workflow: "خطوات العمل",
      nav_reviews: "آراء العملاء",
      nav_contact: "تواصل معي",
      nav_whatsapp_btn: "تواصل واتساب",

      hero_status: "متاح لاستقبال مشاريع جديدة",
      hero_brand_badge: "AYOUB • شغفي صناعة اللحظات الاستثنائية.",
      hero_title_1: "أحول لقطاتك الخام إلى",
      hero_title_highlight: "قصص سينمائية استثنائية",
      hero_title_2: "تخطف الأنظار وتحقق ملايين المشاهدات",
      hero_desc: DATA.profile.bioAr,
      hero_cta_work: "مشاهدة معرض أعمالي",
      hero_cta_contact: "تواصل معي الآن",
      hero_exp_pill: "<strong>+5</strong> سنوات خبرة موثقة",
      badge_views: "+100 مليون مشاهدة",
      badge_views_sub: "محققة لمشاريع العملاء",
      badge_color: "تلوين سينمائي 4K",
      badge_color_sub: "Premiere & After Effects",

      creators_badge: "شراكات نجاح كبرى",
      creators_title: "صناع محتوى <span>تشرفت بالعمل معهم</span>",
      creators_subtitle: "تعاون مستمر مع نخبة من أكبر قنوات YouTube وصناع المحتوى المؤثرين في العالم العربي والشرق الأوسط.",
      creators_show_more: "عرض المزيد",
      creators_show_less: "عرض أقل",

      showreel_badge: "العرض السينمائي المميز",
      showreel_title: "شاهد مقتطفات من <span>أقوى مشاريعي</span>",
      showreel_subtitle: "تجربة بصرية متكاملة تجمع بين الإيقاع المتصاعد، المؤثرات الصوتية الدقيقة، والموشن جرافيكس الاحترافي لضمان أعلى نسب المشاهدة والاندماج.",
      showreel_play: "مشاهدة العرض الآن",
      showreel_res: "دقة 4K فائقة • 60 إطار",
      highlight_title: "تعاون وإشراف على مشاريع نخبة صناع المحتوى",
      highlight_desc: "من أبرزهم: أبو فله (AboFlah)، مهند السيوف، عمر عبد الرحمن، والعديد من القنوات الكبرى في الوطن العربي.",

      compare_badge: "القوة التحويلية للمونتاج",
      compare_title: "الفرق قبل وبعد <span>التلوين والمؤثرات</span>",
      compare_subtitle: "اسحب المؤشر لترى كيف نحول التصوير الرمادي المسطح (S-Log Raw) إلى مشهد سينمائي نابض بالحياة والألوان والعمق.",
      badge_raw: "التصوير الخام S-LOG",
      badge_graded: "تلوين سينمائي 4K + VFX",
      compare_hint: "اسحب الخط يميناً ويساراً للمقارنة المباشرة",

      projects_badge: "معرض الأعمال الفعلي",
      projects_title: "أصنع فيديوهات <span>استثنائية وسينمائية</span>",
      projects_subtitle: "تصفح مشاريعي الحصرية مع كبار اليوتيوبرز وصناع المحتوى، مع التركيز على معدل الاحتفاظ وسرعة الإيقاع.",
      filter_all: "جميع المشاريع",
      filter_challenges: "التحديات",
      filter_storytelling: "القصص والسرد القصصي",
      filter_gaming: "الألعاب",
      filter_foreign: "المقاطع الأجنبية",
      filter_blender: "بلندر ثلاثي الأبعاد",
      projects_load_more: "عرض المزيد من الأعمال",
      projects_featured_badge: "عمل مميز",
      project_watch_btn: "مشاهدة الفيديو",
      project_starts_at: "يبدأ من",
      project_channel_tag: "قناة",

      services_badge: "ماذا أقدم لمشروعك؟",
      services_title: "خدمات مونتاج احترافية <span>ترفع مستوى قناتك</span>",
      services_subtitle: "حلول مونتاج شاملة تدمج بين القواعد السينمائية وفهم خوارزميات المنصات لتحقيق أعلى انتشار.",

      skills_badge: "الأدوات والمعدات",
      skills_title: "البرامج التي أتقنها <span>بأعلى كفاءة</span>",
      skills_subtitle: "استخدام أحدث حزم برامج المونتاج العالمية لضمان أعلى دقة وسرعة في الإنجاز.",

      workflow_badge: "منهجية العمل",
      workflow_title: "كيف ننفذ مشروعك من <span>البداية حتى التسليم؟</span>",
      workflow_subtitle: "خطوات واضحة ومدروسة تضمن تسليم الفيديو في الموعد المحدد وبأعلى معايير الجودة.",

      reviews_badge: "شهادات حقيقية وموثوقة",
      reviews_title: "ماذا يقول <span>صناع المحتوى والعملاء؟</span>",
      reviews_subtitle: "آراء موثوقة من يوتيوبرز وعملاء تشرفت بالعمل معهم على مشاريعهم.",
      reviews_placeholder_text: "📌 هذه المساحات مخصصة لشهادات وتقييمات العملاء الحقيقية (جاهزة للتعديل السريع).",
      reviews_add_btn: "أضف تقييمك أو شهادتك هنا",
      reviews_modal_title: "إضافة تقييم جديد",
      reviews_modal_desc: "أدخل بياناتك ورأيك في تجربة المونتاج لتظهر في الموقع.",

      contact_badge: "فلنبدأ صناعة المحتوى",
      contact_title: "هل أنت مستعد لرفع <span>مستوى فيديوهاتك؟</span>",
      contact_subtitle: "تواصل معي مباشرة عبر واتساب لمناقشة فكرة مشروعك القادم والبدء فوراً.",
      contact_info_title: "تواصل مباشر وسريع عبر واتساب",
      contact_info_desc: "يمكنك مراسلتي على أحد الرقمين التاليين، وأنا متاح للرد على استفسارك خلال وقت قصير:",
      contact_wa_primary: "الرقم الأساسي",
      contact_wa_secondary: "الرقم الثانوي",
      contact_socials_title: "تابعني على منصات التواصل:",
      contact_copy: "نسخ الرقم",
      contact_copied: "تم نسخ الرقم بنجاح!",
      contact_email_copied: "تم نسخ البريد الإلكتروني بنجاح!",
      contact_form_title: "أرسل تفاصيل مشروعك",
      contact_form_desc: "أو املأ النموذج أدناه لبدء المحادثة ومناقشة تفاصيل العمل:",
      form_name: "الاسم الكامل",
      form_name_ph: "اكتب اسمك الكريم",
      form_type: "نوع المشروع المطلوب",
      form_type_gaming: "فيديو ألعاب (Gaming)",
      form_type_storytelling: "سرد قصصي ووثائقي (Storytelling)",
      form_type_foreign: "مقاطع أجنبية (Foreign Videos)",
      form_type_blender: "بلندر ثلاثي الأبعاد (Blender 3D)",
      form_type_youtube: "فيديو يوتيوب احترافي",
      form_type_educational: "محتوى تعليمي وعلمي",
      form_type_shorts: "مقاطع قصيرة (Shorts / Reels)",
      form_type_color: "تلوين سينمائي وتصميم صوت",
      form_message: "تفاصيل المشروع وروابط المواد",
      form_message_ph: "أخبرني عن فكرة الفيديو، عدد الدقائق، والموعد المفضل للتسليم...",
      form_submit_wa: "إرسال عبر واتساب الآن",
      form_location: "الجزائر 🇩🇿",
      contact_location_label: "الموقع الجغرافي:",
      footer_location_text: "الجزائر (Algeria)",
      modal_retry: "إعادة المحاولة",
      modal_watch_yt: "تشغيل على YouTube",
      review_badge_pill: "شاركنا تجربتك الحقيقية",
      review_rating_label: "تقييمك لتجربة العمل (بالنجوم)",
      review_rating_default: "5 من 5 - عمل ممتاز واحترافي جداً ⭐",
      review_name_label: "الاسم أو اسم القناة <span style=\"color:#e54d42;\">*</span>",
      review_name_ph: "مثال: يوتيوبر / صانع محتوى / أحمد",
      review_role_label: "الصفة أو اسم القناة (اختياري)",
      review_role_ph: "مثال: قناة ألعاب (500K مشترك) أو رائد أعمال",
      review_avatar_label: "صورة شخصية أو شعار (اختياري)",
      review_quote_label: "رأيك في تجربة العمل والمونتاج <span style=\"color:#e54d42;\">*</span>",
      review_quote_ph: "شاركنا رأيك بصراحة: حول مستوى المونتاج، سرعة التسليم، دقة المؤثرات والالتزام...",
      review_spam_note: "حماية من السبام: التقييمات تخضع لموافقة الإدارة قبل نشرها.",
      review_submit_btn: "إرسال التقييم",

      footer_desc: "أيوب - محرر ومونتير فيديو سينمائي محترف من الجزائر بخبرة تتجاوز 5 سنوات. متخصص في صناعة فيديوهات عالية الاحتفاظ لكبار اليوتيوبرز وصناع المحتوى في الوطن العربي.",
      footer_quick_links: "روابط سريعة",
      footer_contact_info: "معلومات التواصل",
      footer_rights: "جميع الحقوق محفوظة © 2026 أيوب - محرر فيديو سينمائي محترف.",
      footer_back_top: "العودة للأعلى"
    },
    en: {
      site_title: "Ayoub | Professional Cinematic Video Editor",
      nav_home: "Home",
      nav_about: "About Me",
      nav_creators: "Creators",
      nav_showreel: "Showreel",
      nav_compare: "Before / After",
      nav_projects: "My Work",
      nav_services: "Services",
      nav_skills: "Skills & Software",
      nav_workflow: "Workflow",
      nav_reviews: "Reviews",
      nav_contact: "Contact Me",
      nav_whatsapp_btn: "WhatsApp",

      hero_status: "Available for new projects",
      hero_brand_badge: "AYOUB • Passion for Crafting Moments",
      hero_title_1: "Transforming Raw Footage Into",
      hero_title_highlight: "High-Retention Viral Stories",
      hero_title_2: "That Hook Viewers & Scale Views",
      hero_desc: DATA.profile.bioEn,
      hero_cta_work: "View My Portfolio",
      hero_cta_contact: "Contact Me Now",
      hero_exp_pill: "<strong>+5</strong> Years Verified Experience",
      badge_views: "100M+ Views",
      badge_views_sub: "Generated for clients",
      badge_color: "4K Color Grade",
      badge_color_sub: "Premiere Pro & After Effects",

      creators_badge: "Major Success Partnerships",
      creators_title: "Content Creators <span>I Proudly Collaborated With</span>",
      creators_subtitle: "Continuous collaboration with top YouTube channels and influential creators across the Middle East.",
      creators_show_more: "Show More",
      creators_show_less: "Show Less",

      showreel_badge: "Featured Cinematic Showreel",
      showreel_title: "Watch Highlights of My <span>Prominent Work</span>",
      showreel_subtitle: "A complete cinematic experience blending rapid pacing, multi-layered foley audio design, and custom motion graphics engineered for peak viewer retention.",
      showreel_play: "Play Showreel",
      showreel_res: "4K Ultra HD • 60 FPS",
      highlight_title: "Collaborations & Supervision for Top Middle Eastern Creators",
      highlight_desc: "Including AboFlah, Muhannad Al-Suyouf, Omar Abdulrahman, and numerous leading channels.",

      compare_badge: "Transformative Power of Editing",
      compare_title: "The Difference Before & After <span>Color & VFX</span>",
      compare_subtitle: "Drag the slider to see how flat S-Log raw footage transforms into rich cinematic imagery with color depth and mood.",
      badge_raw: "RAW S-LOG FOOTAGE",
      badge_graded: "4K CINEMATIC GRADE + VFX",
      compare_hint: "Drag slider left & right to inspect the transformation",

      projects_badge: "Actual Portfolio Projects",
      projects_title: "Crafting Exceptional & <span>Cinematic Projects</span>",
      projects_subtitle: "Explore high-impact video projects edited for prominent YouTubers, engineered for viewer engagement and retention.",
      filter_all: "All Projects",
      filter_challenges: "Challenges",
      filter_storytelling: "Storytelling",
      filter_gaming: "Gaming",
      filter_foreign: "Foreign Videos",
      filter_blender: "Blender 3D",
      projects_load_more: "Load More Projects",
      projects_featured_badge: "Featured",
      project_watch_btn: "Watch Video",
      project_starts_at: "Starts at",
      project_channel_tag: "Channel",

      services_badge: "What I Offer",
      services_title: "Professional Editing Services <span>To Scale Your Channel</span>",
      services_subtitle: "Comprehensive video editing solutions combining cinematic storytelling with platform algorithms.",

      skills_badge: "Tools & Mastery",
      skills_title: "Software I Master <span>At The Highest Level</span>",
      skills_subtitle: "Leveraging cutting-edge editing software for maximum speed, precision, and visual fidelity.",

      workflow_badge: "Production Process",
      workflow_title: "How We Execute Your Project From <span>Brief To Master</span>",
      workflow_subtitle: "A structured, transparent workflow ensuring punctual delivery and uncompromising standards.",

      reviews_badge: "Genuine Feedback",
      reviews_title: "What Creators & <span>Clients Are Saying</span>",
      reviews_subtitle: "Trusted testimonials from content creators, brands, and agencies I collaborate with.",
      reviews_placeholder_text: "📌 These sections are editable placeholders ready for genuine client testimonials.",
      reviews_add_btn: "Submit Your Testimonial Here",
      reviews_modal_title: "Submit a Testimonial",
      reviews_modal_desc: "Enter your name, channel, and review to be featured on this portfolio.",

      contact_badge: "Let's Build Something Great",
      contact_title: "Ready to Elevate <span>Your Videos?</span>",
      contact_subtitle: "Get in touch directly via WhatsApp to discuss your next video and get started immediately.",
      contact_info_title: "Fast Direct WhatsApp Contact",
      contact_info_desc: "You can message me on either of my two WhatsApp numbers. I reply promptly:",
      contact_wa_primary: "Primary Number",
      contact_wa_secondary: "Secondary Number",
      contact_socials_title: "Follow Me on Social Media:",
      contact_copy: "Copy Number",
      contact_copied: "Phone number copied to clipboard!",
      contact_email_copied: "Email address copied to clipboard!",
      contact_form_title: "Send Your Project Brief",
      contact_form_desc: "Or use the quick form below to start a chat and discuss project scope:",
      form_name: "Full Name",
      form_name_ph: "Your name or channel name",
      form_type: "Project Type Needed",
      form_type_gaming: "Gaming Video Editing",
      form_type_storytelling: "Storytelling & Documentary",
      form_type_foreign: "Foreign Videos",
      form_type_blender: "Blender 3D Animation & VFX",
      form_type_youtube: "Professional YouTube Video",
      form_type_educational: "Educational & Scientific Content",
      form_type_shorts: "Short-Form (Shorts / Reels / TikTok)",
      form_type_color: "Color Grading & Sound Design",
      form_message: "Project Details & Footage Links",
      form_message_ph: "Briefly describe your concept, footage length, and expected delivery date...",
      form_submit_wa: "Send via WhatsApp Now",
      form_location: "Algeria 🇩🇿",
      contact_location_label: "Location:",
      footer_location_text: "Algeria",
      modal_retry: "Retry Player",
      modal_watch_yt: "Watch on YouTube",
      review_badge_pill: "Share Your Experience",
      review_rating_label: "Rate Your Collaboration Experience",
      review_rating_default: "5 out of 5 — Outstanding & Highly Professional ⭐",
      review_name_label: "Your Name or Channel <span style=\"color:#e54d42;\">*</span>",
      review_name_ph: "e.g. YouTuber / Content Creator / Alex",
      review_role_label: "Role or Channel Info (Optional)",
      review_role_ph: "e.g. Gaming Channel (500K Subscribers)",
      review_avatar_label: "Avatar or Channel Logo (Optional)",
      review_quote_label: "Your Feedback on Editing & Collaboration <span style=\"color:#e54d42;\">*</span>",
      review_quote_ph: "Share your honest feedback on editing quality, pacing, delivery speed, and communication...",
      review_spam_note: "Spam protection: Reviews are approved before publishing.",
      review_submit_btn: "Submit Review",

      footer_desc: "Ayoub - Professional Cinematic Video Editor from Algeria with 5+ years of experience. Specializing in high-retention editing for prominent YouTube creators across the Middle East.",
      footer_quick_links: "Quick Navigation",
      footer_contact_info: "Contact Channels",
      footer_rights: "All Rights Reserved © 2026 Ayoub - Professional Video Editor.",
      footer_back_top: "Back to Top"
    }
  };

  // Helper: Format seconds to MM:SS or HH:MM:SS
  function formatSeconds(totalSec) {
    if (!totalSec || isNaN(totalSec)) return '';
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  // --- INITIALIZATION ---
  document.addEventListener('DOMContentLoaded', () => {
    syncProfileToI18N();
    applyLanguage(currentLang);
    renderHero();
    initTypewriter();
    renderCreators();
    renderShowreel();
    initBeforeAfter();
    renderMetrics();
    renderSocials();
    updateTabCounters();
    renderProjects(currentFilter, true);
    renderServices();
    renderSkills();
    renderWorkflow();
    renderReviews();
    initNavbar();
    initModals();
    initContactActions();
    syncContactInfo();
    initParticles();
    initCustomCursor();
    initCardTilt();
    initMagneticButtons();
    initParallax();

    let lastAppliedRevision = null;

    // Check for live dynamic data from database API with cache-busting & cross-tab sync
    function refreshLiveData(allowRetry = true) {
      const endpoint = '/api/public/data?t=' + Date.now();
      const locHost = (typeof window !== 'undefined' && window.location) ? (window.location.hostname || '') : '';
      const isFileProto = (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:');
      const isLocalOrigin = (locHost === 'localhost' || locHost === '127.0.0.1' || locHost === '::1' || locHost === '[::1]');
      const isGitHubPages = locHost.endsWith('github.io');

      let apiUrl;
      if (isLocalOrigin) {
        apiUrl = endpoint;
      } else if (isFileProto) {
        // If opened directly from disk (file:///), check local server first so stale remote data never overwrites local edits
        apiUrl = 'http://localhost:3000' + endpoint;
      } else {
        apiUrl = (typeof window.getApiUrl === 'function')
          ? window.getApiUrl(endpoint)
          : ('https://portfolio-89re.onrender.com' + endpoint);
      }

      fetch(apiUrl, { cache: 'no-store' })
        .then(res => {
          if (!res.ok) throw new Error('API not available');
          return res.json();
        })
        .then(liveData => {
          if (!liveData) return;
          // Protect pure static deployments (GitHub Pages / file://) from an older/unversioned remote snapshot,
          // while always treating the live server database API as the single source of truth on localhost & deployed backends.
          if ((isGitHubPages || isFileProto) && DATA && DATA.revision && (!liveData.revision || Number(liveData.revision) < Number(DATA.revision))) {
            return;
          }
          const revKey = `${liveData.revision || ''}|${liveData.lastUpdated || ''}`;
          if (lastAppliedRevision !== null && lastAppliedRevision === revKey) {
            return;
          }
          lastAppliedRevision = revKey;

          if (Array.isArray(liveData.projects)) {
            window.AYOUB_PROJECTS = liveData.projects;
          }
          Object.assign(DATA, liveData);
          window.AYOUB_DATA = DATA;
          if (liveData.appearance) {
            applyLiveAppearance(liveData.appearance);
          }
          // Refresh with latest database state
          syncProfileToI18N();
          applyLanguage(currentLang);
          renderHero();
          renderCreators();
          renderShowreel();
          initBeforeAfter();
          renderProjects(currentFilter, false);
          renderServices();
          renderSkills();
          renderWorkflow();
          renderReviews();
          renderMetrics();
          renderSocials();
          updateTabCounters();
          syncContactInfo();
        })
        .catch(() => {
          if (allowRetry) {
            setTimeout(() => refreshLiveData(false), 3000);
          }
          // Runs standalone / static mode smoothly
          syncProfileToI18N();
          syncContactInfo();
          renderHero();
        });
    }

    // Auto-detect visitor IP country if no explicit URL/manual language was chosen
    detectVisitorGeoLang();

    // Initial fetch
    refreshLiveData(true);

    // Periodic live database check when tab is visible
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshLiveData(false);
      }
    }, 45000);

    // Cross-tab and live sync listeners (instant update when saving in CMS)
    window.addEventListener('storage', (e) => {
      if (e.key === 'ayoub_cms_update') {
        lastAppliedRevision = null;
        refreshLiveData(false);
      }
    });

    try {
      if (window.BroadcastChannel) {
        const bc = new BroadcastChannel('ayoub_cms_sync');
        bc.onmessage = () => {
          lastAppliedRevision = null;
          refreshLiveData(false);
        };
      }
    } catch(e) {}

    window.addEventListener('focus', () => {
      refreshLiveData(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        refreshLiveData(false);
      }
    });
  });

  function applyLiveAppearance(app) {
    if (!app) return;
    const r = document.documentElement.style;
    if (app.primaryNavy) r.setProperty('--primary-navy', app.primaryNavy);
    if (app.secondaryBlue) r.setProperty('--secondary-blue', app.secondaryBlue);
    if (app.highlightBlue) r.setProperty('--highlight-blue', app.highlightBlue);
    if (app.bgMain) r.setProperty('--bg-main', app.bgMain);
    if (app.bgSecondary) r.setProperty('--bg-secondary', app.bgSecondary);
    if (app.bgCard) r.setProperty('--bg-card', app.bgCard);

    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (app.enableCursor === false && dot && ring) {
      dot.style.display = 'none';
      ring.style.display = 'none';
    }
  }

  // --- PROFILE & HERO SYNC ENGINE ---
  function syncProfileToI18N() {
    if (!DATA || !DATA.profile) return;
    const p = DATA.profile;
    if (p.heroTitle1Ar !== undefined && p.heroTitle1Ar !== '') I18N.ar.hero_title_1 = p.heroTitle1Ar;
    if (p.heroHighlightAr !== undefined && p.heroHighlightAr !== '') I18N.ar.hero_title_highlight = p.heroHighlightAr;
    if (p.heroTitle2Ar !== undefined) I18N.ar.hero_title_2 = p.heroTitle2Ar;
    if (p.bioAr) I18N.ar.hero_desc = p.bioAr;
    if (p.statusAr) I18N.ar.hero_status = p.statusAr;
    if (p.badgeViewsAr) I18N.ar.badge_views = p.badgeViewsAr;
    if (p.badgeColorAr) I18N.ar.badge_color = p.badgeColorAr;

    if (p.heroTitle1En !== undefined && p.heroTitle1En !== '') I18N.en.hero_title_1 = p.heroTitle1En;
    if (p.heroHighlightEn !== undefined && p.heroHighlightEn !== '') I18N.en.hero_title_highlight = p.heroHighlightEn;
    if (p.heroTitle2En !== undefined) I18N.en.hero_title_2 = p.heroTitle2En;
    if (p.bioEn) I18N.en.hero_desc = p.bioEn;
    if (p.statusEn) I18N.en.hero_status = p.statusEn;
  }

  function renderHero() {
    if (!DATA || !DATA.profile) return;
    const p = DATA.profile;
    const isAr = currentLang === 'ar';

    const t1 = isAr ? (p.heroTitle1Ar ?? I18N.ar.hero_title_1) : (p.heroTitle1En ?? I18N.en.hero_title_1);
    const th = isAr ? (p.heroHighlightAr ?? I18N.ar.hero_title_highlight) : (p.heroHighlightEn ?? I18N.en.hero_title_highlight);
    const t2 = isAr ? (p.heroTitle2Ar !== undefined ? p.heroTitle2Ar : I18N.ar.hero_title_2) : (p.heroTitle2En !== undefined ? p.heroTitle2En : I18N.en.hero_title_2);

    const el1 = document.querySelector('[data-i18n="hero_title_1"]');
    const elH = document.querySelector('[data-i18n="hero_title_highlight"]');
    const el2 = document.querySelector('[data-i18n="hero_title_2"]');

    if (el1 && t1 !== undefined) el1.textContent = t1;
    if (elH && th !== undefined) elH.textContent = th;
    if (el2) {
      const text2 = String(t2 || '').trim();
      el2.textContent = text2;
      el2.style.display = text2 ? '' : 'none';
      const prevBr = el2.previousElementSibling;
      if (prevBr && prevBr.tagName === 'BR') {
        prevBr.style.display = text2 ? '' : 'none';
      }
    }

    const bio = (isAr ? p.bioAr : p.bioEn) || (isAr ? I18N.ar.hero_desc : I18N.en.hero_desc);
    const bioEl = document.querySelector('[data-i18n="hero_desc"]');
    if (bioEl && bio) bioEl.textContent = bio;

    const status = (isAr ? p.statusAr : p.statusEn) || (isAr ? I18N.ar.hero_status : I18N.en.hero_status);
    const statusEl = document.querySelector('[data-i18n="hero_status"]');
    if (statusEl && status) statusEl.textContent = status;

    const views = (isAr ? p.badgeViewsAr : (p.badgeViewsEn || p.badgeViewsAr)) || (isAr ? I18N.ar.badge_views : I18N.en.badge_views);
    const viewsEl = document.querySelector('[data-i18n="badge_views"]');
    if (viewsEl && views) viewsEl.textContent = views;

    const color = (isAr ? p.badgeColorAr : (p.badgeColorEn || p.badgeColorAr)) || (isAr ? I18N.ar.badge_color : I18N.en.badge_color);
    const colorEl = document.querySelector('[data-i18n="badge_color"]');
    if (colorEl && color) colorEl.textContent = color;
  }

  // --- SYNC CONTACT INFO DYNAMICALLY ---
  function syncContactInfo() {
    if (!DATA || !DATA.contact) return;
    const c = DATA.contact;

    // 1. Normalize WhatsApp 1 & 2
    const wa1 = c.whatsapp1 || {};
    const wa2 = c.whatsapp2 || {};
    const wa1Num = wa1.number || '+213 553 34 24 68';
    const wa1Digits = wa1Num.replace(/[^0-9]/g, '');
    const wa1Link = wa1.link || ('https://wa.me/' + wa1Digits);

    const wa2Num = wa2.number || '+213 667 65 14 83';
    const wa2Digits = wa2Num.replace(/[^0-9]/g, '');
    const wa2Link = wa2.link || ('https://wa.me/' + wa2Digits);

    // 2. Navbar & Mobile Menu WhatsApp CTAs
    const navWa = document.getElementById('nav-header-wa-btn') || document.querySelector('.nav__header-wa-btn');
    if (navWa) navWa.href = wa1Link;
    const mobWa = document.getElementById('mobile-menu-wa-btn');
    if (mobWa) mobWa.href = wa1Link;

    // 3. Hero Visual Quick-Action Pills
    const heroWa1 = document.getElementById('hero-wa-pill-1');
    const heroWaText1 = document.getElementById('hero-wa-pill-text-1');
    if (heroWa1) heroWa1.href = wa1Link;
    if (heroWaText1) heroWaText1.textContent = wa1Num;

    const heroWa2 = document.getElementById('hero-wa-pill-2');
    const heroWaText2 = document.getElementById('hero-wa-pill-text-2');
    if (heroWa2) heroWa2.href = wa2Link;
    if (heroWaText2) heroWaText2.textContent = wa2Num;

    // 4. Contact Section Cards
    const cardNum1 = document.getElementById('wa-card-num-1');
    if (cardNum1) cardNum1.textContent = wa1Num;
    const cardLink1 = document.getElementById('wa-card-link-1');
    if (cardLink1) cardLink1.href = wa1Link;
    const cardCopy1 = document.getElementById('wa-card-copy-1');
    if (cardCopy1) cardCopy1.setAttribute('onclick', `copyText('${wa1Digits ? '+' + wa1Digits : wa1Num}', 'contact_copied')`);

    const cardNum2 = document.getElementById('wa-card-num-2');
    if (cardNum2) cardNum2.textContent = wa2Num;
    const cardLink2 = document.getElementById('wa-card-link-2');
    if (cardLink2) cardLink2.href = wa2Link;
    const cardCopy2 = document.getElementById('wa-card-copy-2');
    if (cardCopy2) cardCopy2.setAttribute('onclick', `copyText('${wa2Digits ? '+' + wa2Digits : wa2Num}', 'contact_copied')`);

    // 5. Footer WhatsApp Links
    const footLink1 = document.getElementById('footer-wa-link-1');
    const footText1 = document.getElementById('footer-wa-text-1');
    if (footLink1) footLink1.href = wa1Link;
    if (footText1) footText1.textContent = wa1Num;

    const footLink2 = document.getElementById('footer-wa-link-2');
    const footText2 = document.getElementById('footer-wa-text-2');
    if (footLink2) footLink2.href = wa2Link;
    if (footText2) footText2.textContent = wa2Num;

    // 6. Email Channel
    const email = c.email || 'mr.ayoub1920@gmail.com';
    const emailText = document.getElementById('contact-email-text');
    if (emailText) emailText.textContent = email;
    const emailLink = document.getElementById('contact-email-link');
    if (emailLink) emailLink.href = 'mailto:' + email;
    const emailCopyBtn = document.getElementById('contact-email-copy-btn');
    if (emailCopyBtn) emailCopyBtn.setAttribute('onclick', `copyText('${email}', 'contact_email_copied')`);

    const footerEmailLink = document.getElementById('footer-email-link');
    if (footerEmailLink) {
      footerEmailLink.href = 'mailto:' + email;
      const footerSpan = footerEmailLink.querySelector('.footer-email-text');
      if (footerSpan) footerSpan.textContent = email;
    }
  }

  // --- LANGUAGE SWITCHER & GEO-IP AUTO DETECTION ---
  window.toggleLanguage = function () {
    currentLang = currentLang === 'ar' ? 'en' : 'ar';
    localStorage.setItem('ayoub_lang', currentLang);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', currentLang);
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_) {}
    applyLanguage(currentLang);
  };

  function detectVisitorGeoLang() {
    if (getExplicitUrlLang() || localStorage.getItem('ayoub_lang')) return;
    try {
      const cachedCountry = sessionStorage.getItem('ayoub_geo_country');
      if (cachedCountry) {
        const geoLang = ARAB_COUNTRIES.has(cachedCountry.toUpperCase()) ? 'ar' : 'en';
        if (geoLang !== currentLang) {
          currentLang = geoLang;
          applyLanguage(currentLang);
        }
        return;
      }
    } catch (_) {}

    const checkCountryCode = (code) => {
      if (!code || typeof code !== 'string') return;
      const cc = code.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(cc)) return;
      try { sessionStorage.setItem('ayoub_geo_country', cc); } catch (_) {}
      if (getExplicitUrlLang() || localStorage.getItem('ayoub_lang')) return;
      const geoLang = ARAB_COUNTRIES.has(cc) ? 'ar' : 'en';
      if (geoLang !== currentLang) {
        currentLang = geoLang;
        applyLanguage(currentLang);
      }
    };

    fetch('https://api.country.is/', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && data.country) checkCountryCode(data.country);
      })
      .catch(() => {});
  }

  function applyLanguage(lang) {
    syncProfileToI18N();
    const isAr = lang === 'ar';
    document.documentElement.lang = lang;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';

    const langBtnText = document.getElementById('lang-switch-text');
    if (langBtnText) {
      langBtnText.textContent = isAr ? 'English' : 'العربية';
    }

    document.title = I18N[lang].site_title;

    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (I18N[lang] && I18N[lang][key]) {
        el.innerHTML = I18N[lang][key];
      }
    });

    const placeholderElements = document.querySelectorAll('[data-i18n-ph]');
    placeholderElements.forEach(el => {
      const key = el.getAttribute('data-i18n-ph');
      if (I18N[lang] && I18N[lang][key]) {
        el.setAttribute('placeholder', I18N[lang][key]);
      }
    });

    renderHero();

    renderCreators();
    renderShowreel();
    initBeforeAfter();
    renderMetrics();
    renderSocials();
    updateTabCounters();
    renderProjects(currentFilter, false);
    renderServices();
    renderSkills();
    renderWorkflow();
    renderReviews();
    const curRatingEl = document.getElementById('rev-input-rating');
    if (curRatingEl && typeof window.selectReviewRating === 'function') {
      window.selectReviewRating(curRatingEl.value || 5);
    }

    typingIndex = 0;
    charIndex = 0;
    isDeleting = false;
  }

  // --- DYNAMIC PROFESSION TYPEWRITER ---
  function initTypewriter() {
    const el = document.getElementById('profession-typing');
    if (!el) return;

    function tick() {
      const isAr = currentLang === 'ar';
      const professions = isAr ? DATA.profile.professionsAr : DATA.profile.professionsEn;
      const currentWord = professions[typingIndex % professions.length];

      if (isDeleting) {
        el.textContent = currentWord.substring(0, charIndex - 1);
        charIndex--;
      } else {
        el.textContent = currentWord.substring(0, charIndex + 1);
        charIndex++;
      }

      let speed = isDeleting ? 40 : 90;

      if (!isDeleting && charIndex === currentWord.length) {
        speed = 2200;
        isDeleting = true;
      } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        typingIndex++;
        speed = 500;
      }

      clearTimeout(typingTimer);
      typingTimer = setTimeout(tick, speed);
    }

    tick();
  }

  // --- METRICS STRIP RENDERING ---
  function renderMetrics() {
    const container = document.getElementById('metrics-container');
    if (!container) return;

    const isAr = currentLang === 'ar';
    const metrics = (DATA && Array.isArray(DATA.metrics) && DATA.metrics.length > 0)
      ? DATA.metrics
      : [
          { num: '+5', unit: 'سنوات', unitEn: 'Years', symbol: '★', textAr: 'سنوات من الخبرة الاحترافية', textEn: 'Years of Professional Experience' },
          { num: '+100M', unit: 'مشاهدة', unitEn: 'Views', symbol: '↗', textAr: 'مجموع المشاهدات المحققة للعملاء', textEn: 'Total Client Views Generated' },
          { num: '+100', unit: 'فيديو', unitEn: 'Videos', symbol: '🎬', textAr: 'مشروع فيديو تم تسليمه بنجاح', textEn: 'Completed Video Projects Delivered' },
          { num: '87%', unit: 'رضا', unitEn: 'Rate', symbol: '♥', textAr: 'نسبة رضا صناع المحتوى والعملاء', textEn: 'Client Satisfaction & Retention' }
        ];

    container.innerHTML = metrics.map(m => {
      if (!m) return '';
      const symbol = (m.symbol || m.icon || '★');
      const num = (m.num || m.number || '');
      const unit = isAr ? (m.unit || m.labelAr || '') : (m.unitEn || m.labelEn || m.unit || '');
      const text = isAr ? (m.textAr || m.labelAr || '') : (m.textEn || m.labelEn || m.textAr || '');

      return `
        <div class="metric__item">
          <div class="metric__icon">${escapeHtml(symbol)}</div>
          <div class="metric__content">
            <div class="metric__number">
              ${escapeHtml(num)} <span class="metric__unit">${escapeHtml(unit)}</span>
            </div>
            <div class="metric__text">${escapeHtml(text)}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  // --- SOCIAL MEDIA CHANNELS RENDERING ---
  function renderSocials() {
    const socials = (DATA && Array.isArray(DATA.socials)) ? DATA.socials : [];
    const activeSocials = socials.filter(s => s && s.enabled !== false && s.url && s.url.trim() !== '');

    const isAr = currentLang === 'ar';

    // 1. Render in Contact section
    const contactGrid = document.getElementById('contact-socials-grid');
    if (contactGrid) {
      if (activeSocials.length > 0) {
        contactGrid.innerHTML = activeSocials.map(s => {
          const name = isAr ? (s.nameAr || s.name) : (s.name || s.nameAr);
          return `
            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="social-pill" title="${escapeHtml(name)}">
              <i class="${escapeHtml(s.icon || 'ri-global-line')}"></i>
              <span>${escapeHtml(name)}</span>
            </a>
          `;
        }).join('');
        const parentBox = contactGrid.closest('.contact__socials-box');
        if (parentBox) parentBox.style.display = 'block';
      } else {
        const parentBox = contactGrid.closest('.contact__socials-box');
        if (parentBox) parentBox.style.display = 'none';
      }
    }

    // 2. Render in Footer
    const footerWrap = document.getElementById('footer-socials-wrap');
    if (footerWrap) {
      if (activeSocials.length > 0) {
        footerWrap.innerHTML = activeSocials.map(s => {
          const name = isAr ? (s.nameAr || s.name) : (s.name || s.nameAr);
          return `
            <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="social-icon-btn" title="${escapeHtml(name)}" aria-label="${escapeHtml(name)}">
              <i class="${escapeHtml(s.icon || 'ri-global-line')}"></i>
            </a>
          `;
        }).join('');
      } else {
        footerWrap.innerHTML = '';
      }
    }
  }

  function escapeHtml(str) {
    if (!str && str !== 0) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Helper: Format subscriber count (e.g. 953000 -> 953K, 1200000 -> 1.2M, or preserve 953K / 1.2M / 40M+)
  function formatSubscriberCount(val) {
    if (!val && val !== 0) return '';
    let str = String(val).trim();
    if (!str) return '';
    // Normalize Arabic-Indic digits if entered
    str = str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if (/[kmbمليونالف\+]/i.test(str)) {
      return str;
    }
    const num = Number(str.replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
      if (num >= 1000000) {
        const m = num / 1000000;
        return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, '')) + 'M';
      }
      if (num >= 1000) {
        const k = num / 1000;
        return (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')) + 'K';
      }
      return String(num);
    }
    return str;
  }

  // --- CREATORS RENDERING & TOGGLE ---
  let creatorsExpanded = false;

  function updateCreatorsButtonState() {
    const btnText = document.getElementById('creators-toggle-text');
    const btnIcon = document.getElementById('creators-toggle-icon');
    const btn = document.getElementById('btn-creators-toggle');
    if (!btnText || !btnIcon) return;

    const isAr = currentLang === 'ar';
    if (creatorsExpanded) {
      btnText.textContent = isAr ? ((I18N.ar && I18N.ar.creators_show_less) || 'عرض أقل') : ((I18N.en && I18N.en.creators_show_less) || 'Show Less');
      btnIcon.className = 'ri-subtract-line';
      if (btn) btn.setAttribute('aria-expanded', 'true');
    } else {
      btnText.textContent = isAr ? ((I18N.ar && I18N.ar.creators_show_more) || 'عرض المزيد') : ((I18N.en && I18N.en.creators_show_more) || 'Show More');
      btnIcon.className = 'ri-add-line';
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  function toggleCreators() {
    creatorsExpanded = !creatorsExpanded;
    const cards = document.querySelectorAll('#creators-container .creator-card');

    cards.forEach((card, idx) => {
      if (idx >= 10) {
        if (creatorsExpanded) {
          card.classList.remove('creator-card--hidden');
          card.classList.add('creator-card--animate-in');
          card.style.animationDelay = `${(idx - 10) * 0.04}s`;
        } else {
          card.classList.add('creator-card--hidden');
          card.classList.remove('creator-card--animate-in');
          card.style.animationDelay = '';
        }
      }
    });

    updateCreatorsButtonState();

    if (!creatorsExpanded) {
      const section = document.getElementById('creators');
      if (section) {
        const rect = section.getBoundingClientRect();
        if (rect.top < 0) {
          const targetY = window.pageYOffset + rect.top - 80;
          window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        }
      }
    }
  }
  window.toggleCreators = toggleCreators;

  const CREATOR_ROLE_EN_FALLBACK = {
    'تحديات': 'Challenges & Entertainment',
    'التحديات': 'Challenges & Entertainment',
    'يوتيوبر وصانع محتوى': 'YouTuber & Content Creator',
    'صانع محتوى العاب': 'Gaming Content Creator',
    'تحديات ومغامرات شبابية': 'Youth Challenges & Adventures',
    'محتوى ترفيهي وتحديات حماسية': 'Entertainment & High-Energy Challenges',
    'صانع محتوى ألعاب وبثوث حية': 'Gaming Creator & Live Streamer',
    'تحديات وفيديوهات تفاعلية': 'Challenges & Interactive Videos',
    'تحديات ويوميات ترفيهية': 'Challenges & Lifestyle Vlogs',
    'محتوى ألعاب وتحديات': 'Gaming & Challenge Content',
    'سرد قصصي وتاريخي مشوق': 'Storytelling & Historical Narratives',
    'سرد قصصي ومحتوى وثائقي': 'Storytelling & Documentary Content',
    'تحديات وألعاب': 'Challenges & Gaming',
    'تطوير الذات': 'Self-Development',
    'سرد القصص': 'Storytelling & Documentary',
    'الانتقاد': 'Commentary & Critique'
  };

  function renderCreators() {
    const container = document.getElementById('creators-container');
    if (!container) return;

    const isAr = currentLang === 'ar';
    const list = (DATA.creators || []).filter(c => c.enabled !== false);
    const loadMoreWrap = document.getElementById('creators-load-more-wrap');

    if (list.length === 0) {
      container.innerHTML = `<p style="text-align: center; color: var(--text-muted); grid-column: 1/-1;">${isAr ? 'لا يوجد صناع محتوى مضافين حالياً' : 'No content creators listed yet'}</p>`;
      if (loadMoreWrap) loadMoreWrap.style.display = 'none';
      return;
    }

    const subLabel = isAr ? 'مشترك' : 'Subscribers';

    container.innerHTML = list.map((c, idx) => {
      const displayName = isAr ? c.name : (c.nameEn || c.name);
      const rawRole = c.role || '';
      const displayRole = isAr ? rawRole : (c.roleEn || CREATOR_ROLE_EN_FALLBACK[rawRole.trim()] || rawRole);
      const subsFormatted = formatSubscriberCount(c.subscribers);
      const subsBadge = subsFormatted ? `
        <div class="creator-subs-badge" title="${displayName} - ${subsFormatted} ${subLabel}">
          <i class="ri-user-follow-line"></i>
          <span class="creator-subs-num">${subsFormatted}</span>
          <span class="creator-subs-label">${subLabel}</span>
        </div>
      ` : '';

      const isHidden = (!creatorsExpanded && idx >= 10) ? ' creator-card--hidden' : '';
      const animClass = (creatorsExpanded && idx >= 10) ? ' creator-card--animate-in' : '';
      const animDelay = (creatorsExpanded && idx >= 10) ? ` style="animation-delay: ${(idx - 10) * 0.04}s;"` : '';

      const cardTag = c.channelUrl ? 'a' : 'div';
      const linkAttrs = c.channelUrl ? ` href="${c.channelUrl}" target="_blank" rel="noopener noreferrer" title="${displayName} - YouTube Channel"` : '';

      return `
        <${cardTag}${linkAttrs} class="creator-card${isHidden}${animClass}"${animDelay}>
          <div class="creator-avatar-wrap">
            <img src="${resolveAssetUrl(c.avatar) || 'assets/img/avatar-placeholder.svg'}" alt="${displayName}" class="creator-avatar" onerror="window.handleImgFallback ? window.handleImgFallback(this, '${(c.avatar || '').replace(/'/g, '')}', 'assets/img/avatar-placeholder.svg') : (this.src='assets/img/avatar-placeholder.svg')">
            <div class="creator-yt-badge"><i class="ri-youtube-fill"></i></div>
          </div>
          <div class="creator-name">${displayName}</div>
          ${subsBadge}
          <div class="creator-role">${displayRole}</div>
        </${cardTag}>
      `;
    }).join('');

    if (loadMoreWrap) {
      if (list.length > 10) {
        loadMoreWrap.style.display = 'block';
        updateCreatorsButtonState();
      } else {
        loadMoreWrap.style.display = 'none';
      }
    }
  }

  // --- SHOWREEL RENDERING ---
  function renderShowreel() {
    const s = DATA.showreel;
    if (!s) return;
    const isAr = currentLang === 'ar';
    const section = document.getElementById('showreel');
    if (section && s.enabled === false) {
      section.style.display = 'none';
      return;
    } else if (section) {
      section.style.display = '';
    }

    const cover = document.getElementById('showreel-cover-img');
    if (cover && s.coverImage) cover.src = resolveAssetUrl(s.coverImage);

    const badgePillSpan = document.querySelector('#showreel-badge-pill span');
    if (badgePillSpan) {
      const badgeTxt = isAr ? (s.overlayBadge || I18N.ar.showreel_res) : (s.overlayBadgeEn || I18N.en.showreel_res);
      badgePillSpan.textContent = badgeTxt;
    }

    const duration = document.getElementById('showreel-duration-tag');
    if (duration && s.overlayDuration) {
      const durTxt = isAr ? s.overlayDuration : (s.overlayDurationEn || s.overlayDuration.replace('دقيقة', 'min'));
      duration.innerHTML = `<i class="ri-time-line"></i> ${durTxt}`;
    }

    const titleMeta = document.getElementById('showreel-meta-title');
    if (titleMeta) {
      const titleTxt = isAr ? s.overlayTitle : (s.overlayTitleEn || s.overlayTitle);
      if (titleTxt) {
        titleMeta.textContent = titleTxt;
        titleMeta.style.display = '';
      } else {
        titleMeta.textContent = '';
        titleMeta.style.display = 'none';
      }
    }

    const audioMeta = document.getElementById('showreel-meta-audio');
    if (audioMeta && s.overlayAudio) {
      const audioTxt = isAr ? s.overlayAudio : (s.overlayAudioEn || s.overlayAudio);
      audioMeta.innerHTML = `<i class="ri-volume-up-line"></i> ${audioTxt}`;
    }
  }

  // --- BEFORE / AFTER COLOR GRADING COMPARISON SLIDER ---
  function initBeforeAfter() {
    const container = document.getElementById('compare-slider');
    const beforeImg = document.getElementById('compare-before-img');
    const divider = document.getElementById('compare-divider');
    if (!container || !beforeImg || !divider) return;

    const isAr = currentLang === 'ar';

    // Load active example from DATA.colorGrading
    const cg = DATA.colorGrading;
    if (cg && Array.isArray(cg.examples) && cg.examples.length > 0) {
      const presetsWrap = document.getElementById('compare-presets-wrap');
      const activeEx = cg.examples.find(e => e.isDefault) || cg.examples[0];

      function applyExample(ex) {
        const beforeEl = document.getElementById('compare-before-img-el');
        const afterEl = document.getElementById('compare-after-img-el');
        const beforeLbl = document.getElementById('compare-before-label');
        const afterLbl = document.getElementById('compare-after-label');

        if (beforeEl && ex.beforeImage) beforeEl.src = resolveAssetUrl(ex.beforeImage);
        if (afterEl && ex.afterImage) afterEl.src = resolveAssetUrl(ex.afterImage);
        if (beforeLbl) beforeLbl.textContent = isAr ? (ex.beforeLabel || I18N.ar.badge_raw) : (ex.beforeLabelEn || I18N.en.badge_raw);
        if (afterLbl) afterLbl.textContent = isAr ? (ex.afterLabel || I18N.ar.badge_graded) : (ex.afterLabelEn || I18N.en.badge_graded);
      }

      applyExample(activeEx);

      if (presetsWrap && cg.examples.length > 1) {
        presetsWrap.style.display = 'flex';
        presetsWrap.innerHTML = cg.examples.map((ex, i) => `
          <button type="button" class="compare-preset-btn ${ex.id === activeEx.id ? 'active' : ''}" onclick="window.switchComparePreset('${ex.id}', this)">
            ${isAr ? (ex.title || `نموذج ${i + 1}`) : (ex.titleEn || `Preset ${i + 1}`)}
          </button>
        `).join('');

        window.switchComparePreset = function (exId, btn) {
          const found = cg.examples.find(e => e.id === exId);
          if (found) {
            applyExample(found);
            presetsWrap.querySelectorAll('.compare-preset-btn').forEach(b => b.classList.remove('active'));
            if (btn) btn.classList.add('active');
          }
        };
      }
    }

    let isDragging = false;

    function updateSlider(xPos) {
      const rect = container.getBoundingClientRect();
      let percent = ((xPos - rect.left) / rect.width) * 100;
      percent = Math.max(0, Math.min(100, percent));

      beforeImg.style.clipPath = `polygon(0 0, ${percent}% 0, ${percent}% 100%, 0 100%)`;
      divider.style.left = `${percent}%`;
    }

    beforeImg.style.clipPath = 'polygon(0 0, 50% 0, 50% 100%, 0 100%)';
    divider.style.left = '50%';

    container.addEventListener('mousedown', (e) => {
      isDragging = true;
      updateSlider(e.clientX);
    });

    window.addEventListener('mouseup', () => { isDragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      updateSlider(e.clientX);
    });

    container.addEventListener('touchstart', (e) => {
      isDragging = true;
      if (e.touches && e.touches[0]) updateSlider(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchend', () => { isDragging = false; });
    window.addEventListener('touchmove', (e) => {
      if (!isDragging || !e.touches || !e.touches[0]) return;
      updateSlider(e.touches[0].clientX);
    }, { passive: true });
  }

  // --- TAB COUNTERS ---
  function updateTabCounters() {
    const projects = window.AYOUB_PROJECTS || [];
    const countAll = projects.length;
    const countChallenges = projects.filter(p => p.category === 'challenges').length;
    const countStorytelling = projects.filter(p => p.category === 'storytelling').length;
    const countGaming = projects.filter(p => p.category === 'gaming').length;
    const countForeign = projects.filter(p => p.category === 'foreign').length;
    const countBlender = projects.filter(p => p.category === 'blender').length;

    const elAll = document.getElementById('counter-all');
    const elChallenges = document.getElementById('counter-challenges');
    const elStorytelling = document.getElementById('counter-storytelling');
    const elGaming = document.getElementById('counter-gaming');
    const elForeign = document.getElementById('counter-foreign');
    const elBlender = document.getElementById('counter-blender');

    if (elAll) elAll.textContent = countAll;
    if (elChallenges) elChallenges.textContent = countChallenges;
    if (elStorytelling) elStorytelling.textContent = countStorytelling;
    if (elGaming) elGaming.textContent = countGaming;
    if (elForeign) elForeign.textContent = countForeign;
    if (elBlender) elBlender.textContent = countBlender;
  }

  // --- PORTFOLIO FILTERING & PAGINATION ---
  window.filterProjects = function (filterKey, buttonEl) {
    currentFilter = filterKey;
    visibleCount = ITEMS_PER_PAGE;

    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-selected', 'false');
    });

    if (buttonEl) {
      buttonEl.classList.add('active');
      buttonEl.setAttribute('aria-selected', 'true');
    }

    renderProjects(filterKey, true);
  };

  window.loadMoreProjects = function () {
    visibleCount += ITEMS_PER_PAGE;
    renderProjects(currentFilter, false);
  };

  function renderProjects(filter, isTabSwitch) {
    const container = document.getElementById('projects-container');
    const loadMoreBtn = document.getElementById('btn-load-more');
    if (!container) return;

    const isAr = currentLang === 'ar';
    const allProjects = window.AYOUB_PROJECTS || [];

    let filtered = allProjects;
    if (filter !== 'all') {
      filtered = allProjects.filter(p => p.category === filter);
    }

    if (filtered.length === 0) {
      if (loadMoreBtn) loadMoreBtn.classList.add('hidden');
      const emptyIcon = filter === 'blender' ? 'ri-box-3-line' : 'ri-global-line';
      const emptyColor = filter === 'blender' ? '#fb923c' : '#34d399';
      container.innerHTML = `
        <div class="projects__empty-state" style="grid-column: 1 / -1; text-align: center; padding: 4rem 1.5rem; background: rgba(23, 21, 18, 0.45); border: 1px dashed rgba(200, 157, 92, 0.25); border-radius: 1.25rem; margin: 1rem 0;">
          <i class="${emptyIcon}" style="font-size: 3rem; display: block; margin-bottom: 1.25rem; color: ${emptyColor}; opacity: 0.85;"></i>
          <h4 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.6rem; color: #f5f5f7;">${isAr ? 'لا توجد فيديوهات في هذا التصنيف حالياً' : 'No videos in this category yet'}</h4>
          <p style="font-size: 0.95rem; color: #a1a1aa; max-width: 440px; margin: 0 auto; line-height: 1.6;">${isAr ? 'يمكنك إضافة وإدارة مقاطع الفيديو بسهولة من خلال لوحة التحكم.' : 'You can easily add and manage videos via the Admin Dashboard.'}</p>
        </div>
      `;
      initCardTilt();
      initMagneticButtons();
      return;
    }

    const visibleProjects = filtered.slice(0, visibleCount);

    if (loadMoreBtn) {
      if (visibleCount >= filtered.length) {
        loadMoreBtn.classList.add('hidden');
      } else {
        loadMoreBtn.classList.remove('hidden');
      }
    }

    const html = visibleProjects.map((project, index) => {
      const title = isAr ? project.titleAr : (project.titleEn || project.titleAr);
      const creator = isAr ? project.creator : (project.creatorEn || project.creator);
      const isFeatured = !!project.isFeatured;
      const hasTime = project.startTime && project.startTime > 0;
      const formattedTime = hasTime ? formatSeconds(project.startTime) : '';

      return `
        <article class="project-card ${isFeatured ? 'project-card--featured' : ''} animate-in"
                 data-category="${project.category}"
                 data-id="${project.id}"
                 style="animation-delay: ${(index % ITEMS_PER_PAGE) * 0.06}s;">

          <!-- Thumbnail Box (16:9 Real YouTube) -->
          <div class="project-card__thumb-box" onclick="openVideoModal('${project.id}')">
            <img src="${project.thumbnail}"
                 alt="${title}"
                 class="project-card__img"
                 loading="lazy"
                 decoding="async"
                 onerror="this.onerror=function(){this.src='assets/img/showreel-cover.svg';}; this.src='${project.thumbnailHq}';">

            <div class="project-card__overlay">
              <div class="project-card__play-btn" aria-label="Play Video">
                <i class="ri-play-fill"></i>
              </div>
            </div>

            <!-- Creator Name Pill -->
            <span class="project-card__creator-pill">
              <i class="ri-user-star-line"></i> ${creator}
            </span>

            <!-- Featured Badge (if top 3) -->
            ${isFeatured ? `
              <span class="badge-featured">
                <i class="ri-sparkling-fill"></i> ${I18N[currentLang].projects_featured_badge}
              </span>
            ` : ''}

            <!-- Start Time Badge (if > 0) -->
            ${hasTime ? `
              <span class="project-card__timestamp">
                <i class="ri-time-line"></i> ${I18N[currentLang].project_starts_at} ${formattedTime}
              </span>
            ` : ''}
          </div>

          <!-- Card Body -->
          <div class="project-card__body">
            <div class="project-card__category-tag">
              <i class="ri-hashtag"></i>
              <span>${I18N[currentLang]['filter_' + project.category] || project.category}</span>
            </div>

            <h3 class="project-card__title" title="${title}" onclick="openVideoModal('${project.id}')" style="cursor: pointer;">
              ${title}
            </h3>

            <div class="project-card__footer">
              <button type="button"
                      class="btn btn-primary project-card__watch-btn"
                      onclick="openVideoModal('${project.id}')"
                      aria-label="${I18N[currentLang].project_watch_btn}">
                <i class="ri-play-circle-line"></i>
                <span>${I18N[currentLang].project_watch_btn}</span>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    container.innerHTML = html;

    initCardTilt();
    initMagneticButtons();
  }

  // --- SERVICES RENDERING ---
  function renderServices() {
    const container = document.getElementById('services-container');
    if (!container) return;

    const isAr = currentLang === 'ar';
    container.innerHTML = DATA.services.map(s => `
      <div class="service-card">
        <div class="service-card__icon-wrap">
          <i class="${s.icon}"></i>
        </div>
        <h3 class="service-card__title">${isAr ? s.titleAr : s.titleEn}</h3>
        <p class="service-card__desc">${isAr ? s.descAr : s.descEn}</p>
        <div class="service-card__features">
          ${(isAr ? s.featuresAr : s.featuresEn).map(f => `
            <div class="service-card__feature-item">
              <i class="ri-check-line"></i>
              <span>${f}</span>
            </div>
          `).join('')}
        </div>
        <div class="service-card__tools">${s.tools}</div>
      </div>
    `).join('');
  }

  // --- SKILLS RENDERING ---
  function renderSkills() {
    const container = document.getElementById('skills-container');
    if (!container) return;

    const isAr = currentLang === 'ar';
    const skillsList = (DATA.skills || []).filter(sk => !sk.name.toLowerCase().includes('davinci'));

    container.innerHTML = skillsList.map(sk => `
      <div class="skill-card">
        <div class="skill-card__icon-box">
          <img src="${sk.icon}" alt="${sk.name}">
        </div>
        <h3 class="skill-card__name">${sk.name}</h3>
        <span class="skill-card__tag">${sk.tag}</span>
        <p class="skill-card__role">${isAr ? sk.roleAr : sk.roleEn}</p>

        <div class="skill-progress-bar-wrap">
          <div class="skill-progress-meta">
            <span>${isAr ? 'مستوى الاحتراف' : 'Proficiency'}</span>
            <span>${sk.level}</span>
          </div>
          <div class="skill-progress-bar">
            <div class="skill-progress-fill" style="width: ${sk.level};"></div>
          </div>
        </div>
      </div>
    `).join('');
  }

  // --- WORKFLOW RENDERING ---
  function renderWorkflow() {
    const container = document.getElementById('workflow-container');
    if (!container) return;

    const isAr = currentLang === 'ar';
    container.innerHTML = DATA.workflow.map(w => `
      <div class="workflow__step">
        <div class="step__number">${w.step}</div>
        <h3 class="step__title">${isAr ? w.titleAr : w.titleEn}</h3>
        <p class="step__desc">${isAr ? w.descAr : w.descEn}</p>
      </div>
    `).join('');
  }

  // --- REVIEWS / TESTIMONIALS RENDERING (YOUTUBE COMMENTS STYLE) ---
  let reviewsExpanded = false;
  const INITIAL_REVIEWS_LIMIT = 4;

  function renderReviews() {
    const container = document.getElementById('reviews-container');
    if (!container) return;

    const isAr = currentLang === 'ar';

    // Get approved testimonials only (strictly no placeholders!)
    const allList = (DATA.testimonials || DATA.reviews || [])
      .filter(t => !t.isPlaceholder && (t.status === 'approved' || (t.status === undefined && t.enabled === true)))
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    // Update count badge & average rating
    const countBadge = document.getElementById('reviews-count-text');
    if (countBadge) {
      if (allList.length > 0) {
        const avg = (allList.reduce((acc, cur) => acc + (Number(cur.rating) || 5), 0) / allList.length).toFixed(1);
        countBadge.innerHTML = isAr 
          ? `تقييمات معتمدة (${allList.length}) &nbsp;•&nbsp; متوسط ⭐ ${avg}` 
          : `Verified Reviews (${allList.length}) &nbsp;•&nbsp; Avg ⭐ ${avg}`;
      } else {
        countBadge.textContent = isAr ? 'آراء وتقييمات العملاء' : 'Client Reviews';
      }
    }

    // Handle Empty State (No approved reviews yet)
    if (allList.length === 0) {
      container.innerHTML = `
        <div class="reviews-empty-state">
          <div class="reviews-empty-icon"><i class="ri-chat-smile-3-line"></i></div>
          <h4>${isAr ? 'لا توجد تقييمات منشورة بعد' : 'No reviews published yet'}</h4>
          <p>${isAr ? 'هل عملنا معاً على أحد مشاريعك مؤخراً؟ يسعدني أن تشاركني رأيك وتجربتك كمونتير!' : 'Have we collaborated recently? Be the first to share your experience!'}</p>
          <button type="button" class="btn btn-primary btn-sm" onclick="openReviewModal()">
            <i class="ri-edit-line"></i> <span>${isAr ? 'كن أول من يضيف تقييمه' : 'Be the first to review'}</span>
          </button>
        </div>
      `;
      const showMoreWrap = document.getElementById('reviews-show-more-wrap');
      if (showMoreWrap) showMoreWrap.style.display = 'none';
      return;
    }

    // Determine slice to show
    const displayed = reviewsExpanded ? allList : allList.slice(0, INITIAL_REVIEWS_LIMIT);

    container.innerHTML = displayed.map(t => {
      const starCount = Math.min(5, Math.max(1, Number(t.rating) || 5));
      const starsHtml = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);
      const text = isAr ? (t.comment || t.review || t.quoteAr || '') : (t.commentEn || t.reviewEn || t.quoteEn || t.comment || t.review || '');
      const name = isAr ? (t.name || t.nameAr || 'عميل') : (t.nameEn || t.name || 'Client');
      const role = isAr ? (t.role || t.roleAr || '') : (t.roleEn || t.role || '');
      const initial = name.trim().charAt(0).toUpperCase() || 'A';
      
      const avatarHtml = t.avatar && t.avatar.length > 5 && !t.avatar.includes('avatar-placeholder.svg')
        ? `<img src="${resolveAssetUrl(t.avatar)}" alt="${escapeHtml(name)}" onerror="this.onerror=null; this.parentElement.innerHTML='${initial}'">`
        : `<span>${initial}</span>`;

      const pinnedBadge = t.isPinned 
        ? `<span class="yt-review-pinned"><i class="ri-pushpin-fill"></i> ${isAr ? 'مثبت من أيوب' : 'Pinned by Ayoub'}</span>` 
        : '';

      const dateStr = isAr
        ? (t.dateFormatted || (t.date ? new Date(t.date).toLocaleDateString('ar-EG') : ''))
        : (t.dateFormattedEn || (t.date ? new Date(t.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : (t.dateFormatted || '')));

      return `
        <div class="yt-review-item">
          <div class="yt-review-avatar">
            ${avatarHtml}
          </div>
          <div class="yt-review-body">
            <div class="yt-review-meta">
              <span class="yt-review-name">${escapeHtml(name)}</span>
              ${role ? `<span class="yt-review-role">• ${escapeHtml(role)}</span>` : ''}
              ${pinnedBadge}
              ${dateStr ? `<span class="yt-review-date">${escapeHtml(dateStr)}</span>` : ''}
            </div>
            <div class="yt-review-stars" aria-label="${starCount} stars">${starsHtml}</div>
            <div class="yt-review-text">${escapeHtml(text)}</div>
          </div>
        </div>
      `;
    }).join('');

    // Toggle Show More button
    const showMoreWrap = document.getElementById('reviews-show-more-wrap');
    const showMoreBtn = document.getElementById('reviews-show-more-btn');
    if (showMoreWrap && showMoreBtn) {
      if (allList.length > INITIAL_REVIEWS_LIMIT) {
        showMoreWrap.style.display = 'block';
        showMoreBtn.innerHTML = reviewsExpanded
          ? `<i class="ri-arrow-up-s-line"></i> <span>${isAr ? 'طي التقييمات' : 'Show less'}</span>`
          : `<i class="ri-arrow-down-s-line"></i> <span>${isAr ? `عرض المزيد من التقييمات (${allList.length - INITIAL_REVIEWS_LIMIT}+)` : `Show more (${allList.length - INITIAL_REVIEWS_LIMIT}+)`}</span>`;
      } else {
        showMoreWrap.style.display = 'none';
      }
    }
  }

  window.toggleAllReviews = function() {
    reviewsExpanded = !reviewsExpanded;
    renderReviews();
  };

  // --- YOUTUBE EMBED HELPER & RESILIENT PLAYER ---
  let currentActiveVideo = {
    targetId: null,
    videoId: '',
    rawSource: '',
    startTime: 0,
    directUrl: '#',
    useNoCookie: false
  };
  let videoLoadTimeout = null;

  function formatYouTubeEmbedUrl(urlOrId, startTime, useNoCookie = false) {
    if (!urlOrId) return { embedUrl: '', directUrl: '#', videoId: '', start: 0 };
    const str = String(urlOrId).trim();
    let videoId = '';
    let start = 0;
    if (typeof startTime === 'number') {
      start = startTime;
    } else if (startTime) {
      start = Number(startTime) || 0;
    }

    const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/)|youtube-nocookie\.com\/embed\/)([\w-]{11})/i);
    if (match) {
      videoId = match[1];
    } else if (/^[\w-]{11}$/.test(str)) {
      videoId = str;
    }

    if (!videoId) return { embedUrl: str, directUrl: str, videoId: '', start: 0 };

    const domain = useNoCookie ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
    let embedUrl = `${domain}/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
    let directUrl = `https://www.youtube.com/watch?v=${videoId}`;

    try {
      if (window.location && window.location.origin && window.location.origin.startsWith('http')) {
        embedUrl += `&origin=${encodeURIComponent(window.location.origin)}`;
      }
    } catch (e) {}

    if (start > 0) {
      embedUrl += `&start=${start}`;
      directUrl += `&t=${start}s`;
    }
    return { embedUrl, directUrl, videoId, start };
  }

  // --- VIDEO LIGHTBOX MODAL ---
  window.openVideoModal = function (targetId) {
    const modal = document.getElementById('video-modal');
    const iframe = document.getElementById('video-modal-iframe');
    const titleEl = document.getElementById('video-modal-title');
    const creatorEl = document.getElementById('video-modal-creator');
    const ytBtn = document.getElementById('video-modal-yt-btn');
    const directBtn = document.getElementById('video-modal-direct-btn');
    const loader = document.getElementById('video-modal-loader');
    const loaderText = document.getElementById('video-modal-loader-text');
    const statusText = document.getElementById('video-modal-status-text');
    const statusIcon = document.getElementById('video-modal-status-icon');
    if (!modal || !iframe) return;

    if (videoLoadTimeout) {
      clearTimeout(videoLoadTimeout);
      videoLoadTimeout = null;
    }

    let rawSource = '';
    let startTime = 0;
    let videoTitle = '';
    let videoCreator = '';

    const isAr = currentLang === 'ar';

    if (targetId === 'showreel') {
      const sr = (DATA && DATA.showreel) ? DATA.showreel : {};
      rawSource = sr.videoUrl || 'https://www.youtube.com/watch?v=MfZTT7NeznQ';
      videoTitle = isAr ? (sr.titleAr || 'العرض السينمائي الرسمي | أيوب') : 'Official Cinematic Showreel | Ayoub';
      videoCreator = 'Ayoub • Showreel';
      startTime = 0;
    } else {
      const projects = window.AYOUB_PROJECTS || (window.AYOUB_DATA && window.AYOUB_DATA.projects) || [];
      const proj = projects.find(p => p.id === targetId || p.videoId === targetId);

      if (proj) {
        rawSource = proj.embedUrl || proj.url || proj.videoId;
        startTime = proj.startTime || 0;
        videoTitle = isAr ? proj.titleAr : (proj.titleEn || proj.titleAr);
        const tag = (I18N[currentLang] && I18N[currentLang].project_channel_tag) ? I18N[currentLang].project_channel_tag : 'القناة';
        const creatorName = isAr ? proj.creator : (proj.creatorEn || proj.creator);
        videoCreator = `${tag}: ${creatorName}`;
      } else {
        rawSource = targetId;
        videoTitle = isAr ? 'معاينة الفيديو' : 'Video Preview';
        videoCreator = 'Ayoub Portfolio';
        startTime = 0;
      }
    }

    const { embedUrl, directUrl, videoId, start } = formatYouTubeEmbedUrl(rawSource, startTime, false);

    currentActiveVideo = {
      targetId,
      videoId,
      rawSource,
      startTime: start,
      directUrl,
      useNoCookie: false
    };

    if (titleEl) titleEl.textContent = videoTitle;
    if (creatorEl) creatorEl.textContent = videoCreator;
    if (ytBtn) ytBtn.href = directUrl;
    if (directBtn) directBtn.href = directUrl;

    if (statusText) {
      statusText.textContent = isAr 
        ? 'مشغل الفيديو عالي الدقة نشط. إذا واجهت قيود تشغيل من المتصفح:' 
        : 'High-definition video player is active. If you face browser embed limits:';
    }
    if (statusIcon) {
      statusIcon.className = 'ri-shield-check-line';
      statusIcon.style.color = 'var(--highlight-blue)';
    }

    if (loader) {
      loader.classList.remove('loaded');
      if (loaderText) {
        loaderText.textContent = isAr ? 'جاري تشغيل الفيديو بدقة عالية...' : 'Loading video player...';
      }
    }

    iframe.onload = function () {
      if (loader) {
        loader.classList.add('loaded');
      }
      if (videoLoadTimeout) {
        clearTimeout(videoLoadTimeout);
        videoLoadTimeout = null;
      }
    };

    videoLoadTimeout = setTimeout(() => {
      if (loader && !loader.classList.contains('loaded')) {
        loader.classList.add('loaded');
        if (statusText) {
          statusText.textContent = isAr
            ? 'تنبيه: قد يفرض المتصفح قيوداً على التضمين. يمكنك المشاهدة فوراً بالضغط على زر YouTube.'
            : 'Notice: Embed limits may apply. Watch directly using the YouTube button.';
        }
        if (statusIcon) {
          statusIcon.className = 'ri-alert-line';
          statusIcon.style.color = '#f59e0b';
        }
      }
    }, 5500);

    iframe.src = embedUrl;

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  // Switch to privacy-enhanced domain or reload player
  window.retryVideoPlayer = function () {
    const iframe = document.getElementById('video-modal-iframe');
    const loader = document.getElementById('video-modal-loader');
    const loaderText = document.getElementById('video-modal-loader-text');
    const statusText = document.getElementById('video-modal-status-text');
    if (!iframe || !currentActiveVideo.videoId) return;

    currentActiveVideo.useNoCookie = !currentActiveVideo.useNoCookie;
    const { embedUrl } = formatYouTubeEmbedUrl(currentActiveVideo.rawSource, currentActiveVideo.startTime, currentActiveVideo.useNoCookie);

    if (loader) {
      loader.classList.remove('loaded');
      if (loaderText) {
        loaderText.textContent = currentLang === 'ar' ? 'إعادة تشغيل عبر السيرفر الاحتياطي...' : 'Switching to backup player...';
      }
    }
    if (statusText) {
      statusText.textContent = currentLang === 'ar' 
        ? (currentActiveVideo.useNoCookie ? 'تم التبديل إلى الخادم الاحتياطي (YouTube No-Cookie).' : 'تمت إعادة تحميل المشغل.')
        : (currentActiveVideo.useNoCookie ? 'Switched to YouTube No-Cookie player.' : 'Player reloaded.');
    }

    iframe.src = '';
    setTimeout(() => {
      iframe.src = embedUrl;
    }, 150);
  };

  window.closeVideoModal = function () {
    const modal = document.getElementById('video-modal');
    const iframe = document.getElementById('video-modal-iframe');
    const loader = document.getElementById('video-modal-loader');
    if (videoLoadTimeout) {
      clearTimeout(videoLoadTimeout);
      videoLoadTimeout = null;
    }
    if (!modal) return;

    modal.classList.remove('active');
    if (iframe) iframe.src = '';
    if (loader) loader.classList.remove('loaded');
    document.body.style.overflow = '';
  };

  // --- REVIEW MODAL ---
  window.openReviewModal = function () {
    const modal = document.getElementById('review-modal');
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  };

  // --- STAR RATING SELECTOR IN MODAL ---
  window.selectReviewRating = function (rating) {
    const val = Math.min(5, Math.max(1, parseInt(rating, 10) || 5));
    const input = document.getElementById('rev-input-rating');
    if (input) input.value = val;

    const stars = document.querySelectorAll('#star-rating-select .star-btn');
    stars.forEach((btn) => {
      const bRating = parseInt(btn.getAttribute('data-rating'), 10);
      if (bRating <= val) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    const label = document.getElementById('star-rating-label');
    if (label) {
      const isAr = currentLang === 'ar';
      const labelsAr = {
        1: '1 من 5 - تجربة غير مرضية',
        2: '2 من 5 - مقبولة وبحاجة لتحسين',
        3: '3 من 5 - جيدة',
        4: '4 من 5 - ممتازة جداً',
        5: '5 من 5 - عمل ممتاز واحترافي جداً ⭐'
      };
      const labelsEn = {
        1: '1 out of 5 — Needs Improvement',
        2: '2 out of 5 — Fair Experience',
        3: '3 out of 5 — Good Collaboration',
        4: '4 out of 5 — Great Quality & Speed',
        5: '5 out of 5 — Outstanding & Highly Professional ⭐'
      };
      label.textContent = isAr ? (labelsAr[val] || `${val} من 5 ⭐`) : (labelsEn[val] || `${val} out of 5 ⭐`);
    }
  };

  // --- AVATAR UPLOAD HANDLER ---
  window.handleReviewAvatarUpload = function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast(currentLang === 'ar' ? 'حجم الصورة يجب ألا يتجاوز 2 ميجابايت' : 'Image size must be under 2MB');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = function (evt) {
      const b64 = evt.target.result;
      const hiddenInput = document.getElementById('rev-input-avatar');
      const img = document.getElementById('rev-avatar-preview-img');
      const icon = document.getElementById('rev-avatar-placeholder-icon');
      if (hiddenInput) hiddenInput.value = b64;
      if (img) {
        img.src = b64;
        img.style.display = 'block';
      }
      if (icon) icon.style.display = 'none';
    };
    reader.readAsDataURL(file);
  };

  window.closeReviewModal = function () {
    const modal = document.getElementById('review-modal');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  window.submitReviewForm = async function (e) {
    e.preventDefault();
    const hp = document.getElementById('rev-input-hp');
    if (hp && hp.value) {
      closeReviewModal();
      return;
    }

    const name = (document.getElementById('rev-input-name').value || '').trim();
    const role = (document.getElementById('rev-input-role').value || '').trim();
    const quote = (document.getElementById('rev-input-quote').value || '').trim();
    const rating = parseInt(document.getElementById('rev-input-rating').value, 10) || 5;
    const avatar = (document.getElementById('rev-input-avatar').value || '').trim();

    if (!name || name.length < 2) {
      showToast(currentLang === 'ar' ? 'يرجى إدخال اسمك أو اسم القناة (حرفان على الأقل)' : 'Please enter your name');
      return;
    }
    if (!quote || quote.length < 5) {
      showToast(currentLang === 'ar' ? 'يرجى كتابة رأيك في 5 أحرف على الأقل' : 'Please write at least 5 characters');
      return;
    }

    // Client-side anti-spam cooldown: 1 submission per 5 minutes
    const lastSubmit = parseInt(localStorage.getItem('ayoub_last_rev_submit') || '0', 10);
    const now = Date.now();
    if (now - lastSubmit < 5 * 60 * 1000) {
      showToast(currentLang === 'ar' ? 'لقد قمت بإرسال تقييم مؤخراً. يرجى الانتظار بضع دقائق.' : 'You recently submitted a review. Please wait a few minutes.');
      return;
    }

    const submitBtn = document.getElementById('rev-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i class="ri-loader-4-line spin"></i> ${currentLang === 'ar' ? 'جاري الإرسال...' : 'Sending...'}`;
    }

    try {
      const reviewUrl = (typeof window.getApiUrl === 'function')
        ? window.getApiUrl('/api/public/reviews')
        : 'https://portfolio-89re.onrender.com/api/public/reviews';

      const res = await fetch(reviewUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          role,
          comment: quote,
          rating,
          avatar
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل إرسال التقييم');
      }

      localStorage.setItem('ayoub_last_rev_submit', String(now));
      closeReviewModal();
      showToast(currentLang === 'ar' 
        ? 'تم استلام تقييمك بنجاح! ستتم مراجعته واعتماده قبل ظهوره على الموقع.' 
        : 'Thank you! Your review has been submitted and will be published after moderation.');
      
      document.getElementById('review-form').reset();
      selectReviewRating(5);
      const img = document.getElementById('rev-avatar-preview-img');
      const icon = document.getElementById('rev-avatar-placeholder-icon');
      if (img) img.style.display = 'none';
      if (icon) icon.style.display = 'block';

    } catch (err) {
      showToast(err.message || 'حدث خطأ أثناء إرسال التقييم');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        const submitLabel = (I18N[currentLang] && I18N[currentLang].review_submit_btn) || 'إرسال التقييم';
        submitBtn.innerHTML = `<i class="ri-send-plane-2-fill"></i> <span data-i18n="review_submit_btn">${submitLabel}</span>`;
      }
    }
  };

  // --- MODAL EVENT LISTENERS ---
  function initModals() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeVideoModal();
        closeReviewModal();
      }
    });

    const vModal = document.getElementById('video-modal');
    if (vModal) {
      vModal.addEventListener('click', (e) => {
        if (e.target === vModal) closeVideoModal();
      });
    }

    const rModal = document.getElementById('review-modal');
    if (rModal) {
      rModal.addEventListener('click', (e) => {
        if (e.target === rModal) closeReviewModal();
      });
    }
  }

  // --- NAVBAR SCROLL & MOBILE TOGGLE ---
  function initNavbar() {
    const header = document.getElementById('header');
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('.nav__link');

    window.addEventListener('scroll', () => {
      if (window.scrollY > 40) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
      updateActiveSection();
    });

    if (toggle && menu) {
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = menu.classList.toggle('active');
        document.body.classList.toggle('menu-open', isOpen);
        const icon = toggle.querySelector('i');
        if (icon) {
          icon.className = isOpen ? 'ri-close-line' : 'ri-menu-line';
        }
      });

      navLinks.forEach(link => {
        link.addEventListener('click', () => {
          menu.classList.remove('active');
          document.body.classList.remove('menu-open');
          const icon = toggle.querySelector('i');
          if (icon) icon.className = 'ri-menu-line';
        });
      });

      // Close when clicking outside
      document.addEventListener('click', (e) => {
        if (menu.classList.contains('active') && !menu.contains(e.target) && !toggle.contains(e.target)) {
          menu.classList.remove('active');
          document.body.classList.remove('menu-open');
          const icon = toggle.querySelector('i');
          if (icon) icon.className = 'ri-menu-line';
        }
      });

      // Close on Escape key
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.classList.contains('active')) {
          menu.classList.remove('active');
          document.body.classList.remove('menu-open');
          const icon = toggle.querySelector('i');
          if (icon) icon.className = 'ri-menu-line';
        }
      });
    }
  }

  function updateActiveSection() {
    const sections = document.querySelectorAll('section[id]');
    const scrollY = window.pageYOffset;

    sections.forEach(current => {
      const sectionHeight = current.offsetHeight;
      const sectionTop = current.offsetTop - 100;
      const sectionId = current.getAttribute('id');
      const navLink = document.querySelector(`.nav__link[href*="${sectionId}"]`);

      if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
        if (navLink) navLink.classList.add('active-link');
      } else {
        if (navLink) navLink.classList.remove('active-link');
      }
    });
  }

  // --- CONTACT ACTIONS & TOASTS ---
  function initContactActions() {
    const form = document.getElementById('quick-contact-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('form-name').value.trim();
        const type = document.getElementById('form-type').value;
        const msg = document.getElementById('form-msg').value.trim();

        const greeting = currentLang === 'ar'
          ? `مرحباً أيوب! أنا ${name}، أرغب في مناقشة مشروع (${type}). التفاصيل: ${msg}`
          : `Hello Ayoub! I'm ${name}, I would like to discuss a (${type}) project. Details: ${msg}`;

        const wa1 = (DATA && DATA.contact && DATA.contact.whatsapp1) || {};
        const wa1Digits = (wa1.number || '+213 553 34 24 68').replace(/[^0-9]/g, '');
        const baseUrl = wa1.link || ('https://wa.me/' + wa1Digits);
        const sep = baseUrl.includes('?') ? '&' : '?';
        const waUrl = `${baseUrl}${sep}text=${encodeURIComponent(greeting)}`;
        window.open(waUrl, '_blank');
      });
    }
  }

  window.copyText = function (text, messageKey) {
    navigator.clipboard.writeText(text).then(() => {
      const msg = I18N[currentLang][messageKey] || 'Copied to clipboard!';
      showToast(msg);
    }).catch(err => {
      console.error('Clipboard copy failed:', err);
    });
  };

  function showToast(message) {
    let toast = document.getElementById('toast-notice');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast-notice';
      toast.className = 'toast-notice';
      toast.innerHTML = `<i class="ri-checkbox-circle-fill"></i> <span></span>`;
      document.body.appendChild(toast);
    }

    toast.querySelector('span').textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  // --- PARTICLES CANVAS ---
  function initParticles() {
    const canvas = document.getElementById('particles-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const particles = [];
    const count = window.innerWidth < 768 ? 20 : 45;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 2 + 0.8,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        alpha: Math.random() * 0.45 + 0.15
      });
    }

    function animate() {
      ctx.clearRect(0, 0, width, height);

      for (let p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(201, 149, 50, ${p.alpha})`;
        ctx.fill();
      }

      requestAnimationFrame(animate);
    }

    animate();
  }

  // --- 1. CUSTOM CINEMATIC GLOW CURSOR ---
  function initCustomCursor() {
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!dot || !ring || prefersReducedMotion) return;

    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      dot.classList.add('cursor-hidden');
      ring.classList.add('cursor-hidden');
      return;
    }

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let isVisible = false;

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;

      if (!isVisible) {
        isVisible = true;
        dot.classList.remove('cursor-hidden');
        ring.classList.remove('cursor-hidden');
        ringX = mouseX;
        ringY = mouseY;
      }

      dot.style.transform = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%)`;
    });

    document.addEventListener('mouseleave', () => {
      dot.classList.add('cursor-hidden');
      ring.classList.add('cursor-hidden');
      isVisible = false;
    });

    function renderCursor() {
      if (isVisible) {
        ringX += (mouseX - ringX) * 0.18;
        ringY += (mouseY - ringY) * 0.18;
        ring.style.transform = `translate(${ringX}px, ${ringY}px) translate(-50%, -50%)`;
      }
      requestAnimationFrame(renderCursor);
    }
    renderCursor();

    function attachCursorHover() {
      const targets = document.querySelectorAll('a, button, .project-card, .filter-btn, .clickable');
      targets.forEach(el => {
        el.addEventListener('mouseenter', () => ring.classList.add('cursor-hover'));
        el.addEventListener('mouseleave', () => ring.classList.remove('cursor-hover'));
      });
    }

    attachCursorHover();

    const observer = new MutationObserver(attachCursorHover);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // --- 2. 3D TILT EFFECT & MOUSE SPOTLIGHT ON CARDS ---
  function initCardTilt() {
    if (prefersReducedMotion || 'ontouchstart' in window || navigator.maxTouchPoints > 0) return;

    const cards = document.querySelectorAll('.project-card');
    cards.forEach(card => {
      card.onmousemove = (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = -((y - centerY) / centerY) * 6;
        const rotateY = ((x - centerX) / centerX) * 6;

        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
      };

      card.onmouseleave = () => {
        card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
      };
    });
  }

  // --- 3. MAGNETIC BUTTONS EFFECT ---
  function initMagneticButtons() {
    if (prefersReducedMotion || 'ontouchstart' in window || navigator.maxTouchPoints > 0) return;

    const buttons = document.querySelectorAll('.btn-primary, .btn-load-more, .filter-btn, .lang-switch');
    buttons.forEach(btn => {
      btn.onmousemove = (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - (rect.left + rect.width / 2);
        const y = e.clientY - (rect.top + rect.height / 2);
        btn.style.transform = `translate(${x * 0.22}px, ${y * 0.22}px)`;
      };

      btn.onmouseleave = () => {
        btn.style.transform = 'translate(0px, 0px)';
      };
    });
  }

  // --- 4. PARALLAX EFFECT ON HERO VISUAL ---
  function initParallax() {
    if (prefersReducedMotion || 'ontouchstart' in window || navigator.maxTouchPoints > 0) return;

    const stat1 = document.querySelector('.floating-stat-1');
    const stat2 = document.querySelector('.floating-stat-2');

    window.addEventListener('mousemove', (e) => {
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      const moveX = (e.clientX - centerX) / centerX;
      const moveY = (e.clientY - centerY) / centerY;

      if (stat1) {
        stat1.style.transform = `translate(${moveX * 12}px, ${moveY * 12}px)`;
      }
      if (stat2) {
        stat2.style.transform = `translate(${-moveX * 14}px, ${-moveY * 14}px)`;
      }
    });
  }

})();
