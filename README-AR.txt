مساعد اختيار التخصص في خُضها — الإصدار الثالث
النسخة المرجعية: develop عند 17671f7.
حُوّلت الأسئلة والخيارات ورسائل المساعد إلى العربية الفصحى. يجيب الطالب عن خمسة أسئلة، ويمكن أن يظهر سؤالان إضافيان. يطلب التطبيق من Gemini صياغة سبب الترشيح بالفصحى.

في تيرمنال التشغيل، اضغط Ctrl+C لإيقاف الموقع.
في تيرمنال الأوامر، فك الحزمة في مجلد مستقل:
  Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\khudha-major-guide-v3.zip" -DestinationPath "$env:USERPROFILE\Downloads\khudha-major-guide-v3" -Force -ErrorAction Stop

اختر ملف التصحيح حسب النسخة الحالية:
  khudha-major-guide-v3.patch من دون تركيب سابق للمساعد
  khudha-major-guide-v1-to-v3.patch عند تركيب الإصدار الأول
  khudha-major-guide-v2-to-v3.patch عند تركيب الإصدار الثاني

في تيرمنال الأوامر، من جذر المشروع، افحص ملف التصحيح بـ git apply --check ثم طبّقه بـ git apply عند النجاح.
في تيرمنال الأوامر شغّل فحص --self-test. بعد نجاحه شغّل الموقع من تيرمنال التشغيل وحدّث الصفحة بـCtrl+F5.

نجح فحص صياغة JavaScript وسلامة الحزمة. بناء .NET وتجربة Gemini الحية متبقيان.
