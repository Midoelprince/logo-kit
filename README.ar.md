<div align="center">

<img src="docs/img/hero-ar.png" alt="إضافة Logo Kit: شعار واحد يدخل، 92 شكلًا يطلع" width="880">

<h1>Logo Kit</h1>

<p dir="rtl"><strong>إضافة لبرنامج Adobe Illustrator تحوّل شعارك الجاهز إلى حزمة شعار كاملة.</strong><br>
للشعارات العربية والإنجليزية، تعمل بدون إنترنت وبدون حساب</p>

<p>
  <a href="https://github.com/Midoelprince/logo-kit/releases/latest"><img src="https://img.shields.io/github/v/release/Midoelprince/logo-kit?label=release&style=flat-square&color=1f3f3a" alt="آخر إصدار"></a>
  <img src="https://img.shields.io/badge/Illustrator-2021%20or%20later-1f3f3a?style=flat-square" alt="نسخة 2021 من Illustrator أو أحدث">
  <img src="https://img.shields.io/badge/Windows-tested-1f3f3a?style=flat-square" alt="مجرّبة على Windows">
  <img src="https://img.shields.io/badge/macOS-not%20tested%20yet-888?style=flat-square" alt="غير مجرّبة على macOS بعد">
</p>

<h3 dir="rtl">
  <a href="https://github.com/Midoelprince/logo-kit/releases/latest">التحميل</a>
  <span> · </span>
  <a href="#التثبيت">التثبيت</a>
  <span> · </span>
  <a href="#طريقة-الاستخدام">طريقة الاستخدام</a>
  <span> · </span>
  <a href="README.md">English</a>
</h3>

</div>

<br>

<div dir="rtl">

حدّد شعارك واضغط **توزيع تلقائي**. تتعرّف الإضافة على الأيقونة والاسم العربي والاسم اللاتيني والتاج لاين، ثم ترسم الباقي في ملفات Illustrator جديدة. ملفك الأصلي لا يتغيّر.

<p align="center">
  <img src="docs/img/panel-ar.png" alt="لوحة الإضافة: تبويبات الأشكال والشبكة والألوان" width="880">
</p>

## ماذا تنتج

| التبويب | النتيجة |
| --- | --- |
| **الأشكال** | حتى 92 لوحة: رأسي وأفقي وعريض والاسم وحده والأيقونة وحدها، وكل شكل بأربعة ألوان. تتحكم بالمسافات وتستثني ما لا تحتاجه. |
| **الشبكة** | شبكة بناء بخطوط ودوائر وزوايا مقيسة من مسارات شعارك نفسه. |
| **الصفحات** | حتى 15 صفحة من دليل الهوية: المساحة الآمنة وأصغر مقاس والشعار فوق الألوان والاستخدامات الخاطئة وغيرها. |
| **الألوان** | مجموعات جديدة من ألوان شعارك، أو 100 مجموعة جاهزة لعشرين مجالًا، مع 10 صفحات ألوان. |
| **الضبط** | ثلاث نسخ أنظف من الأيقونة (شبكة مربعة ونسبة ذهبية وضبط بصري)، وكل نسخة بجانب الأصل. |

يحفظ التصدير كل شكل بصيغ **SVG وPDF وPNG** في مجلدات مسمّاة. لغة الصفحات عربية أو إنجليزية أو الاثنتان معًا.

### شبكة البناء

<img src="docs/img/grid.png" alt="صفحتا بناء الأيقونة والاسم العربي بدوائر وخطوط وزوايا مقيسة" width="880">

### صفحات دليل الهوية

<img src="docs/img/pages.png" alt="تسع صفحات من دليل الهوية للشعار التجريبي" width="880">

### صفحات الألوان

<img src="docs/img/colors.png" alt="ست صفحات ألوان: اللوحة والألوان الأساسية والدرجات والتدرجات والتناسق والشعار فوق الألوان" width="880">

## التثبيت

تحتاج نسخة Illustrator 25.0 (2021) أو أحدث.

**على Windows**

1. حمّل ملف ZIP من [آخر إصدار](https://github.com/Midoelprince/logo-kit/releases/latest) وفك ضغطه.
2. أغلق Illustrator.
3. شغّل الملف `install-windows.bat`.
4. افتح Illustrator، ثم القائمة **Window** ثم **Extensions** ثم **Logo Kit**.

**على macOS** (لم تُجرَّب بعد، [ونرحّب بملاحظاتك](https://github.com/Midoelprince/logo-kit/issues))

1. حمّل ملف ZIP وفك ضغطه، ثم أغلق Illustrator.
2. اكتب في Terminal كلمة `bash` وبعدها مسافة، واسحب الملف `install-mac.command` إلى النافذة، واضغط Return.
3. افتح Illustrator، ثم القائمة **Window** ثم **Extensions** ثم **Logo Kit**.

> **تنبيه مهم**
>
> الإضافة غير موقّعة. يفعّل المثبّت إعداد `PlayerDebugMode` من Adobe لحسابك على الجهاز، وهذا يسمح لبرامج Adobe بتشغيل أي إضافة غير موقّعة. ثبّت فقط الإضافات التي تثق بها.

للتحديث، شغّل المثبّت الجديد فوق النسخة القديمة.

<details>
<summary><b>إزالة الإضافة</b></summary>
<br>

أغلق Illustrator واحذف هذا المجلد:

- المجلد في Windows هو `%APPDATA%\Adobe\CEP\extensions\com.shamil.logokit`
- المجلد في macOS هو `~/Library/Application Support/Adobe/CEP/extensions/com.shamil.logokit`

إذا لم تستخدم إضافات أخرى غير موقّعة، فاحذف أيضًا `PlayerDebugMode`. تجده في Windows تحت `HKEY_CURRENT_USER\Software\Adobe\CSXS.10` حتى `CSXS.13`. وفي macOS شغّل الأمر `defaults delete com.adobe.CSXS.10 PlayerDebugMode` وكرّره مع 11 و12 و13.

</details>

## طريقة الاستخدام

1. افتح شعارك في Illustrator وحدّده كله.
2. اضغط **توزيع تلقائي** وراجع الأجزاء على الورقة. إذا كان جزء في غير مكانه، فحدّده في ملفك واضغط مكانه الصحيح.
3. افتح التبويب الذي تريده واستثنِ ما لا تحتاجه.
4. اضغط الزر الوردي للرسم. وفي تبويب **الأشكال** اضغط **صدّر الملفات** لحفظ SVG وPDF وPNG.

## معلومات مهمة

- قيم CMYK محسوبة بمعادلة مباشرة، لا بملف ICC. راجعها مع المطبعة قبل الطباعة.
- الشعار الذي فيه نحو 60 مجموعة متداخلة قد لا يستطيع Illustrator نفسه رسمه. فك تجميعه أولًا.
- اللوحة لا تتصل بالإنترنت.

## للمطورين

لا توجد خطوة بناء: المجلد `plugin/` هو الإضافة نفسها. شغّل الاختبارات بهذا الأمر:

```sh
node test/run.js
```

## الحقوق

جميع الحقوق محفوظة © 2027 Midoelprince.

تستخدم اللوحة خط [Readex Pro](https://github.com/ThomasJockin/readexpro) برخصة [SIL Open Font License](plugin/panel/fonts/OFL.txt). مرسى شعار تجريبي مخترع.

هذا مشروع مستقل. Adobe وIllustrator علامتان تجاريتان لشركة Adobe، وهي لا ترعى المشروع ولا تدعمه.

</div>
