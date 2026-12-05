تحديث صفحة المستخدم — خُضها

المحتوى:
- صفحة /profile.html: صورة شخصية مع معاينة، تعديل الاسم، عرض البريد، تغيير كلمة المرور، اختيار فاتح أو داكن، وتسجيل الخروج.
- رابط حسابي في الرئيسية والتقدم يفتح صفحة المستخدم.
- السمة الفاتحة هي الافتراضية. اختيار السمة يُحفظ في SQL ويُطبق على الصفحات الأخرى وفي المتصفح.
- الصورة تُقص من المنتصف وتُصغّر في المتصفح قبل حفظها. زر إزالة الصورة يحتاج حفظ التغييرات لتأكيد الإزالة.
- بيانات الحساب الأصلية والتجارب تبقى في جداولها. جدول KhudhaProfileSettings يُنشأ تلقائيًا للصورة والسمة.
- تغيير كلمة المرور يتحقق من الكلمة الحالية ويخزن تجزئة الجديدة، بقواعد التسجيل الحالية نفسها.
- تغيير كلمة المرور لا ينهي جلسات الحساب المفتوحة مسبقًا على الأجهزة الأخرى.

التثبيت على جهاز سارة 2:
1. أوقف تشغيل الموقع بـ Ctrl+C.
2. فك هذا الملف في Downloads\khudha-profile-update.
3. نفّذ في PowerShell:

powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\Downloads\khudha-profile-update\Install-KhudhaProfile.ps1" -ProjectRoot "D:\khudha\-khudha\-khudha"

4. شغّل الموقع:
Set-Location "D:\khudha\-khudha\-khudha"
dotnet run --project ".\src\Khudha\Khudha.csproj" --urls "http://localhost:5050"

5. حدّث الرئيسية بـ Ctrl+F5 ثم سجّل الدخول واضغط حسابي. يمكن فتح http://localhost:5050/profile.html مباشرة بعد تسجيل الدخول.

المثبّت:
- يضيف ربط الخادم بصفحة الحساب، ويضيف تحميل ملفات السمة إلى HTML الحالية.
- يغير وجهة profile-link فقط. لا يستبدل ملفات الرئيسية أو مهام التخصصات بنسخة قديمة.
- ينسخ الملفات التي يعدّلها إلى مجلد khudha-profile-backup بتاريخ التثبيت داخل مشروعك.
- إذا لم يتعرف على نقطة الربط في Program.cs يتوقف قبل التعديل.
- لا يضيف مكتبات NuGet ولا يغيّر appsettings أو المفاتيح.

المراجعة:
- تم فحص صياغة JavaScript وفحص بنية ملفات HTML.
- لم يُشغّل بناء .NET أو SQL في هذه البيئة لعدم توفرهما، ولم تكتمل معاينة المتصفح لأن متصفح الاختبار غير متاح.
- بعد التثبيت، جرّب تعديل الاسم والصورة، إعادة التحميل، تغيير السمة وفتح الرئيسية والتقدم ومهمة، ثم تسجيل الخروج والدخول.
- جرّب كلمة مرور حالية خاطئة للتأكد من الرفض، ثم غيّرها بكلمة صحيحة وتحقق من الدخول بالكلمة الجديدة.

مراجع تصميم الإعدادات:
https://www.notion.com/help/account-settings
https://docs.github.com/en/account-and-profile/tutorials/personalize-your-profile
https://docs.github.com/en/enterprise-cloud@latest/get-started/accessibility/managing-your-theme-settings
