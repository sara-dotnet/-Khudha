خُضها — تحديث المهمة الثالثة «اكتب أول برنامج لك»

هذه الحزمة مستقلة: تحتوي آخر ملفات مهمة الروبوت وإصلاح مراجعتها V3، والمحقق الرقمي، ومهمة Python الجديدة.
تعدّل فقط المهمة الثالثة في تجربة علوم الحاسب التمهيدية، مع الحفاظ على المهمتين الأولى والثانية.
يبدأ الطالب بكود Python حقيقي من سطرين، ويغيّر اسمه أو اسمًا مستعارًا، ويضغط تشغيل.
المعاينة تعليمية وآمنة: تدعم تعريف name و print فقط، ولا تنفذ Python عامًا أو أي أوامر غير معروفة.
المراجعة على الخادم تتبع القواعد نفسها ولا تعتمد على Gemini للحكم على صحة البرنامج.
تحديث القوالب يتم من catalog.json إلى TaskTemplates عند دخول الكتالوج؛ الجلسات القديمة تُعرض لها نسخة المهمة الجديدة.

تعليمات:
1- أوقف الموقع في تيرمنال التشغيل Ctrl+C.
2- افتح تيرمنال الأوامر من أي مجلد ثم نفّذ الأمر:
Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\khudha-python-intro-task3-update.zip" -DestinationPath "C:\Users\lutfi\-khudha" -Force -ErrorAction Stop
3- نفّذ:
dotnet build "C:\Users\lutfi\-khudha\src\Khudha\Khudha.csproj" -t:Rebuild
4- في تيرمنال التشغيل الموجود أصلًا داخل src\Khudha نفّذ:
dotnet run --project .\Khudha.csproj --urls "http://localhost:5050"
5- افتح http://localhost:5050 ثم Ctrl+F5، وانتقل إلى المهمة الثالثة.
لا ترفع التعديلات إلى GitHub قبل اكتمال اختبار المهام محليًا.
