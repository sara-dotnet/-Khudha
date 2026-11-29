خُضها — إصلاح المهمة الثالثة: محرر Python V5
=========================================
التحديث مُعد لنسخة Git develop بعد commit 190528a (تحديث الروبوت V4).

المحتويات:
1. python-intro.js: إدارة التشغيل، تحديث النتائج فور تغيير الكود، زر المراجعة.
2. python-worker.js: تشغيل Python الفعلي في متصفح الطالب بواسطة Pyodide v0.29.5.
3. KhudhaPythonIntro.cs: مراجعة مرنة لشروط المهمة، بلا مطالبة بكلمة «مرحبًا».
4. Content/catalog.json: تعليمات المهمة الثالثة، مع الإبقاء على تغييرات الروبوت V4.
5. wwwroot/index.html: تحديث وصف المهمة وإصدار ملف JavaScript لمنع الكاش.

الاستخدام:
- أوقفي الموقع المحلي أولًا في تيرمنال التشغيل (Ctrl+C).
- افتحي تيرمنال الأوامر داخل جذر المشروع الذي يحوي src/Khudha/Khudha.csproj.
- ثبتي الحزمة:
  Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\khudha-python-real-runner-v5.zip" -DestinationPath (Get-Location).Path -Force -ErrorAction Stop
- أعيدي البناء:
  dotnet build .\src\Khudha\Khudha.csproj -t:Rebuild
- شغّلي:
  dotnet run --project .\src\Khudha\Khudha.csproj --urls "http://localhost:5050"
- افتحي الموقع مع Ctrl+F5 ثم المهمة الثالثة.

أمثلة تشغيل صحيحة:
  name = "سارة"
  print(name)

  student = "ليلى"
  print("يا", student)

  name = "سارة"
  print(f"أهلاً يا {name}")

أمثلة للتفريق بين تشغيل الكود وشروط المهمة:
- print("اختبار") يعمل ويظهر «اختبار»، لكنه لا يُكمل المهمة لأن المهمة تطلب متغيرًا باسم الطالب.
- Print(name) بحرف P كبير خطأ في Python؛ الصيغة الصحيحة print(name).

مهم:
- هذا محرّك Python حقيقي من Pyodide يعمل في Web Worker بالمتصفح، وليس الخادم.
- يحتاج المتصفح إلى الإنترنت لتحميل Pyodide من jsDelivr في التشغيل الأول.
- المكتبات الخارجية غير متوفرة كلها تلقائيًا، وبعض أوامر الطرفية والإدخال التفاعلي غير مدعومة.
- لا تحتوي الحزمة على أي ملفات appsettings أو مفاتيح سرية.
- لا تعدّلي موقع النموذج الأولي المنشور؛ اختبري محليًا ثم انشري على khudha-v2 فقط.
- تم فحص JavaScript وتجربة تفاعل الواجهة بمشغل محاكاة. لم يُتح في بيئة الإنشاء اختبار تحميل Pyodide عن بُعد أو بناء .NET.
