<script>
  // إعادة توجيه فورية وتلقائية إذا قام GitHub Pages بعرض هذا الملف بدلاً من الموقع
  if (window.location.hostname.includes('github.io') || window.location.pathname.endsWith('/README') || window.location.pathname.endsWith('/README.html')) {
    window.location.replace('index.html');
  }
</script>
<noscript>
  <meta http-equiv="refresh" content="0; url=index.html">
</noscript>

# موقع معرض أعمال المونتير السينمائي المحترف | أيوب (Ayoub)

موقع بورتفوليو شخصي عصري وفاخر لمونتير ومحرر الفيديو المحترف **أيوب** من الجزائر (+5 سنوات خبرة)، مبني وفق أعلى معايير التصميم السينمائي الحديث بالهوية البصرية الكحلية الفاخرة (Dark Navy Blue) مستوحى من أفضل مواقع المونتيرين العالمية.

---

## 🎨 الهوية البصرية والألوان (Color Palette)

تم تطبيق لوحة الألوان المحددة بدقة تامة:
- **الخلفية الرئيسية (Main Background):** `#050B18`
- **الخلفية الثانوية (Secondary Background):** `#0A1428`
- **خلفية البطاقات (Card Background):** `#101D35`
- **الأزرق الكحلي الأساسي (Primary Navy Blue):** `#163A70`
- **الأزرق الثانوي (Secondary Blue):** `#24569A`
- **أزرق الإضاءة والتركيز (Highlight Blue):** `#4B83C5`
- **النص الأساسي (Main Text):** `#F5F7FC`
- **النص الثانوي (Secondary Text):** `#AAB6CC`

---

## 📂 بنية المشروع (Project Structure)

```
├── index.html                 # الصفحة الرئيسية الكاملة بجميع الأقسام
├── README.md                  # دليل الاستخدام والتخصيص
├── serve.js                   # سيرفر محلي سريع لمعاينة الموقع
└── assets/
    ├── css/
    │   └── style.css          # ملف التنسيقات الكامل ودعم RTL / LTR والأنيميشن والمؤشر
    ├── js/
    │   ├── projects.js        # ملف المشاريع المخصص (جميع فيديوهات اليوتيوب الـ33 مع التوقيت والبيانات)
    │   ├── data.js            # ملف بيانات النبذة، الخدمات، خطوات العمل، والمراجعات
    │   └── main.js            # المحرك التفاعلي للموقع (سلايدر، لغات، مودال، تيلت 3D، كورسور)
    └── img/                   # الصور والشعارات
        ├── ayoub-photo.jpg    # صورتك الشخصية والشعار الرسمي
        ├── logo.svg
        ├── showreel-cover.svg
        ├── before-raw.svg
        ├── after-graded.svg
        ├── software-pr.svg
        ├── software-ae.svg
        └── software-resolve.svg
```

---

## 🎬 معرض الأعمال التفاعلي (My Work Portfolio)

يحتوي المعرض على **جميع مشاريعك الـ33** موزعة على 3 تصنيفات تفاعلية:

1. **Challenges – التحديات (19 فيديو):**
   - أبو فلة
   - أبو نوح (4 فيديوهات)
   - فارس (3 فيديوهات)
   - مجرم قيمر
   - كمستكا (3 فيديوهات)
   - أبو عابد (3 فيديوهات)
   - دحومي
   - فايروس
   - ركان
   - ريان

2. **Storytelling – القصص والسرد القصصي (8 فيديوهات):**
   - أنس أكشن (6 فيديوهات)
   - مهند السيوف
   - عبد الرحمن

3. **Gaming – الألعاب (6 فيديوهات):**
   - أبو فلة Gaming (فيديوهان)
   - أبو نوح Gaming (4 فيديوهات)

---

## 🛠️ كيفية إضافة أو تعديل فيديو في المستقبل

جميع الفيديوهات مجمعة في ملف واحد منظم:  
👉 **`assets/js/projects.js`**

لإضافة فيديو جديد، فقط أضف عنصراً جديداً في المصفوفة بالشكل التالي:

```javascript
{
  "id": "proj-34",
  "videoId": "YOUR_YOUTUBE_ID",
  "url": "https://www.youtube.com/watch?v=YOUR_YOUTUBE_ID",
  "embedUrl": "https://www.youtube-nocookie.com/embed/YOUR_YOUTUBE_ID?autoplay=1",
  "startTime": 0, // أو التوقيت بالثواني
  "creator": "اسم صانع المحتوى",
  "creatorEn": "Creator Name",
  "channelName": "Channel Name",
  "category": "challenges", // challenges | storytelling | gaming
  "titleAr": "عنوان الفيديو الحقيقي بالعربية",
  "titleEn": "Video Title in English",
  "thumbnail": "https://i.ytimg.com/vi/YOUR_YOUTUBE_ID/maxresdefault.jpg",
  "thumbnailHq": "https://i.ytimg.com/vi/YOUR_YOUTUBE_ID/hqdefault.jpg",
  "isFeatured": false
}
```

---

## 🚀 كيفية تشغيل الموقع وتصفحه (How to Run)

1. يمكنك فتح الرابط المحلي أثناء عمل السيرفر:  
   👉 **http://localhost:3000/**
2. أو فتح ملف `index.html` مباشرة بالنقر المزدوج عليه في أي متصفح.
