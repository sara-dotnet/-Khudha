using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

// Internal evaluation details. The public ReviewContent and saved task criteria stay unchanged.
internal sealed record ReviewRequirement(string Id, int Criterion, string Requirement,
    string Strength, bool AwardStrength);
internal sealed record PreparedReviewPart(string Requirement, string Strength, bool AwardStrength = true);
internal sealed record ReviewEvidence(string Id, string Text);

internal static class KhudhaReview
{
    internal const string Version = "structured-parts-v2";

    // Team-authored decomposition of every current criterion, never answer matching.
    // A changed/legacy criterion is reviewed as one whole criterion, not silently ignored.
    private static readonly Dictionary<string, PreparedReviewPart[]> Prepared = new(StringComparer.Ordinal)
    {
        ["تحديد سعر الكتاب والكمية كمدخلات، وإجمالي قيمة الطلب كمخرج."] =
        [
            new("حدد سعر الكتاب كمدخل للبرنامج.", "حددت سعر الكتاب كمدخل.", true),
            new("حدد الكمية كمدخل للبرنامج.", "حددت الكمية كمدخل.", true),
            new("صف إجمالي قيمة الطلب بوصفه المخرج.", "وصفت إجمالي قيمة الطلب كمخرج.", true),
        ],
        ["وصف خطوات مرتبة تضرب السعر في الكمية وتعرض الناتج، مع تطبيقها على مثال 10 و3."] =
        [
            new("اكتب خطوات مرتبة لحساب القيمة بضرب السعر في الكمية.", "كتبت خطوات مرتبة تستخدم الضرب لحساب القيمة.", true),
            new("اذكر عرض الناتج بعد الحساب.", "ذكرت عرض الناتج بعد الحساب.", true),
            new("طبّق الحساب على سعر 10 وكمية 3 وتحقق من صحة الناتج.", "طبّقت الحساب على المثال بنتيجة صحيحة.", true),
        ],
        ["الاحتفاظ بسعر الكتاب والكمية وحساب الإجمالي للحالة الصحيحة."] =
        [
            new("احتفظ بسعر الكتاب والكمية كمدخلات.", "احتفظت بمدخلات السعر والكمية.", true),
            new("احتفظ بحساب الإجمالي وعرضه للحالة الصحيحة.", "احتفظت بحساب الإجمالي وعرضه للحالة الصحيحة.", true),
        ],
        ["التحقق قبل الحساب من أن الكمية عدد صحيح موجب، ورفض الصفر والسالب برسالة تطلب التصحيح."] =
        [
            new("تحقق من أن الكمية عدد صحيح.", "أضفت التحقق من أن الكمية عدد صحيح.", true),
            new("تحقق من أن الكمية أكبر من الصفر.", "أضفت التحقق من أن الكمية موجبة.", true),
            new("اجعل التحقق سابقًا للحساب.", "وضعت التحقق قبل الحساب.", true),
            new("ارفض الكمية الصفرية والسالبة.", "رفضت الكمية الصفرية والسالبة.", true),
            new("اكتب رسالة واضحة تطلب تصحيح الكمية غير المقبولة.", "كتبت رسالة تطلب تصحيح الكمية غير المقبولة.", true),
        ],
        ["تحديد مخرج حسابي صحيح لحالة السعر 10 والكمية 2 مع شرح العملية."] =
        [
            new("اذكر مدخلَي حالة الاختبار: سعر 10 وكمية 2.", "ذكرت مدخلات حالة الاختبار الصحيحة.", true),
            new("حدد الناتج الصحيح لهذه الحالة واشرح عملية الحساب.", "حددت الناتج الصحيح وشرحت عملية الحساب.", true),
        ],
        ["تحديد أن حالة الكمية صفر تُرفض برسالة تصحيح ولا تعتمد طلباً قيمته صفر."] =
        [
            new("بيّن أن كمية صفر تُرفض قبل اعتماد الطلب.", "بيّنت رفض الكمية الصفرية.", true),
            new("اذكر رسالة تطلب تصحيح الكمية الصفرية.", "ذكرت رسالة لتصحيح الكمية الصفرية.", true),
            new("لا تعتبر إجماليًا قيمته صفر طلبًا صحيحًا في هذه الحالة.", "لم تعتمد طلب الكمية الصفرية.", false),
        ],
        ["تحديد فئة طلابية واضحة ومشكلة مرتبطة بها بدلاً من استهداف الجميع."] =
        [
            new("حدد فئة طلابية واضحة بدل استهداف الجميع.", "حددت فئة طلابية واضحة.", true),
            new("صف مشكلة محددة تواجه هذه الفئة؛ تحديد الفئة وحده لا يصف المشكلة.", "وصفت مشكلة محددة تواجه الفئة.", true),
        ],
        ["تقديم خدمة وقيمة تشرح كيف تعالج المشكلة، بوصفها فرضية قابلة للتجربة لا حقيقة سوقية مثبتة."] =
        [
            new("صف الخدمة التي تقترح تقديمها.", "وصفت خدمة مقترحة.", true),
            new("اشرح كيف تساعد الخدمة الفئة في معالجة المشكلة.", "شرحت القيمة التي تقدمها الخدمة لمعالجة المشكلة.", true),
            new("قدّم الفكرة بوصفها فرضية قابلة للتجربة، دون ادعاء ثبوت نجاحها في السوق.", "قدمت الفكرة بوصفها فرضية قابلة للتجربة.", true),
        ],
        ["وجود ثلاث خطوات عملية مترابطة تخدم الفكرة السابقة، مع دور مسؤول لكل خطوة."] =
        [
            new("حدد ثلاث خطوات عملية مترابطة تخدم فكرة الخدمة.", "حددت ثلاث خطوات عملية مترابطة للخدمة.", true),
            new("حدد دورًا مسؤولًا لكل خطوة.", "حددت دورًا مسؤولًا لكل خطوة.", true),
        ],
        ["تحديد موردين مناسبين للخدمة وشرح استخدامهما دون افتراض موارد غير محدودة."] =
        [
            new("حدد موردين مناسبين للخدمة.", "حددت موردين مناسبين للخدمة.", true),
            new("اشرح استخدام كل مورد في التجربة.", "شرحت استخدام الموردين.", true),
            new("راع محدودية الموارد بدل افتراض توفر غير محدود.", "راعيت محدودية الموارد.", false),
        ],
        ["تحديد مؤشر مناسب يمكن قياسه خلال أسبوع وشرح جمعه بما يرتبط بهدف الخدمة."] =
        [
            new("اختر مؤشرًا مناسبًا لهدف الخدمة يمكن قياسه خلال أسبوع.", "اخترت مؤشرًا مناسبًا يمكن قياسه خلال أسبوع.", true),
            new("اشرح كيف ستجمع بيانات المؤشر.", "شرحت طريقة جمع بيانات المؤشر.", true),
        ],
        ["ربط علامة مشكلة محتملة بتعديل عملي، مع عدم الادعاء بأن تجربة حقيقية أُجريت."] =
        [
            new("اذكر علامة مشكلة محتملة في الخطة.", "ذكرت علامة مشكلة محتملة.", true),
            new("اربط هذه العلامة بتعديل عملي مناسب.", "ربطت علامة المشكلة بتعديل عملي.", true),
            new("لا تدّع تنفيذ تجربة فعلية لم تعرض دليلًا عليها.", "حافظت على الطابع الافتراضي للتجربة.", false),
        ],
        ["إزالة النسخة المكررة للطلب 102 مع الاحتفاظ بطلب واحد منه وبالطلبين 101 و103 دون تغيير بياناتها."] =
        [
            new("احذف النسخة المكررة للطلب 102 واحتفظ بنسخة واحدة منه.", "عالجت تكرار الطلب 102 وأبقيت نسخة واحدة.", true),
            new("احتفظ بالطلبين 101 و103 وببيانات الطلبات الأصلية دون تغيير.", "حافظت على بيانات الطلبات الأصلية.", true),
        ],
        ["شرح أن تكرار الصف نفسه قد يضاعف الحسابات إذا لم يعالج قبل التحليل."] =
        [
            new("اشرح أن بقاء الصف المكرر قد يضاعف الحسابات أثناء التحليل.", "شرحت أثر الصف المكرر في مضاعفة الحسابات.", true),
        ],
        ["حساب قيمة كل طلب فريد بضرب كميته في سعره دون تكرار الطلب 102."] =
        [
            new("احسب قيمة كل طلب فريد بضرب كميته في سعر الوحدة حسابًا صحيحًا.", "حسبت قيم الطلبات الفريدة بالضرب حسابًا صحيحًا.", true),
            new("لا تحتسب الطلب 102 أكثر من مرة.", "تجنبت احتساب الطلب المكرر.", false),
        ],
        ["جمع قيم الطلبات وعدد الوحدات بصورة صحيحة وبيان طريقة الوصول إلى الإجماليين."] =
        [
            new("احسب إجمالي قيم الطلبات بصورة صحيحة.", "حسبت إجمالي قيم الطلبات بصورة صحيحة.", true),
            new("احسب إجمالي عدد الوحدات بصورة صحيحة.", "حسبت إجمالي عدد الوحدات بصورة صحيحة.", true),
            new("وضّح العمليات التي أوصلتك إلى الإجماليين.", "وضحت طريقة الوصول إلى الإجماليين.", true),
        ],
        ["تحديد المنتج الأعلى مساهمة بناء على قيمة الطلبات، مع مقارنة صحيحة بينه وبين منتج آخر."] =
        [
            new("حدد المنتج الأعلى مساهمة بناء على قيمة الطلبات في العينة.", "حددت المنتج الأعلى مساهمة في قيمة الطلبات.", true),
            new("ادعم النتيجة بمقارنة رقمية صحيحة مع منتج آخر.", "دعمت النتيجة بمقارنة رقمية صحيحة.", true),
        ],
        ["اختيار عرض مناسب للمقارنة وذكر محدودية العينة الصغيرة بدلاً من تعميم غير مدعوم."] =
        [
            new("اختر عرضًا مناسبًا للمقارنة.", "اخترت عرضًا مناسبًا للمقارنة.", true),
            new("اذكر محدودية العينة الصغيرة وسبب عدم تعميم النتيجة.", "وضحت محدودية العينة وسبب عدم التعميم.", true),
        ],
        ["وجود شريحة محددة واحتياج يرتبط بخدمة الوجبات بدلاً من وصف جميع الناس كجمهور."] =
        [
            new("حدد شريحة طلابية واحدة واضحة بدل وصف جميع الناس.", "حددت شريحة طلابية واضحة.", true),
            new("صف احتياجًا لهذه الشريحة يرتبط بخدمة الوجبات.", "وصفت احتياجًا مرتبطًا بخدمة الوجبات.", true),
        ],
        ["ذكر عائق منطقي للتجربة وتوضيح أن وصف الجمهور افتراض تعليمي غير مثبت ببحث فعلي."] =
        [
            new("اذكر عائقًا منطقيًا قد يمنع الشريحة من تجربة الخدمة؛ الاحتياج وحده لا يذكر العائق.", "ذكرت عائقًا منطقيًا لتجربة الخدمة.", true),
            new("وضّح أن وصف الجمهور افتراض تعليمي غير مثبت ببحث فعلي؛ هذا التوضيح لا يعوّض العائق.", "وضحت أن وصف الجمهور فرضية تعليمية غير مثبتة ببحث.", true),
        ],
        ["صياغة قيمة واضحة تعالج احتياج الجمهور السابق مع شرح هذه الصلة."] =
        [
            new("اكتب رسالة تتضمن قيمة واضحة للخدمة.", "كتبت رسالة تتضمن قيمة واضحة للخدمة.", true),
            new("اشرح ارتباط هذه القيمة باحتياج الجمهور المحدد.", "ربطت القيمة باحتياج الجمهور المحدد.", true),
        ],
        ["وجود دعوة مفهومة لاتخاذ إجراء وخلو الرسالة من ضمانات أو تفوق غير مدعوم."] =
        [
            new("أضف دعوة مفهومة لاتخاذ إجراء.", "أضفت دعوة مفهومة لاتخاذ إجراء.", true),
            new("احذف الضمانات أو ادعاءات التفوق غير المدعومة من الرسالة.", "تجنبت الضمانات وادعاءات التفوق غير المدعومة.", false),
        ],
        ["اختيار قناتين مع تفسير ارتباطهما بالجمهور والرسالة المحددين."] =
        [
            new("اختر قناتين للوصول إلى الجمهور.", "اخترت قناتين للوصول إلى الجمهور.", true),
            new("فسر ملاءمة كل قناة للجمهور والرسالة المحددين.", "فسرت ملاءمة القناتين للجمهور والرسالة.", true),
        ],
        ["تحديد مؤشر قابل للقياس خلال أسبوع وطريقة جمعه دون اختلاق نتائج تنفيذ."] =
        [
            new("حدد مؤشرًا واضحًا يمكن قياسه خلال أسبوع.", "حددت مؤشرًا واضحًا قابلًا للقياس خلال أسبوع.", true),
            new("اشرح طريقة جمع بيانات المؤشر.", "شرحت طريقة جمع بيانات المؤشر.", true),
            new("لا تختلق نتائج تنفيذ فعلية للحملة الخيالية.", "حافظت على الطابع الافتراضي للحملة.", false),
        ],
        ["ترتيب أربع مراحل تتضمن استقبال الطلب والتحقق من المخزون والتجهيز والتسليم دون تجهيز منتج قبل التأكد من توفره."] =
        [
            new("رتب أربع مراحل: استقبال الطلب ثم التحقق من المخزون ثم التجهيز ثم التسليم.", "رتبت مراحل الطلب الأربع ترتيبًا صحيحًا.", true),
        ],
        ["تحديد دور مسؤول ومخرج مفهوم لكل مرحلة بما يسمح بتسليم العمل للمرحلة التالية."] =
        [
            new("حدد دورًا مسؤولًا لكل مرحلة.", "حددت دورًا مسؤولًا لكل مرحلة.", true),
            new("حدد مخرجًا مفهومًا لكل مرحلة يسمح بتسليم العمل للمرحلة التالية.", "حددت مخرجًا مفهومًا لكل مرحلة.", true),
        ],
        ["حساب عدد الطلبات الممكن تجهيزها خلال 60 دقيقة عند 10 دقائق للطلب، وتحديد المتبقي من 8 بصورة صحيحة."] =
        [
            new("احسب عدد الطلبات الممكن تجهيزها خلال 60 دقيقة عند 10 دقائق لكل طلب حسابًا صحيحًا.", "حسبت عدد الطلبات الممكن تجهيزها في الوقت المتاح.", true),
            new("حدد المتبقي من أصل 8 طلبات بصورة صحيحة.", "حددت عدد الطلبات المتبقية بصورة صحيحة.", true),
        ],
        ["اقتراح معالجة عملية للطلبات المتأخرة، مثل جدولة واضحة وإبلاغ العميل، دون تجاهل القيد الزمني."] =
        [
            new("اقترح معالجة عملية للطلبات المتأخرة.", "اقترحت معالجة عملية للطلبات المتأخرة.", true),
            new("راع قيد الوقت وقدرة الموظف في المعالجة المقترحة.", "راعيت قيد الوقت وقدرة الموظف في المعالجة.", true),
        ],
        ["تحديد نقطة فحص وإجراء يطلب استكمال العنوان قبل التسليم للحالة الأولى."] =
        [
            new("حدد موضع اكتشاف نقص عنوان التسليم.", "حددت موضع اكتشاف نقص العنوان.", true),
            new("اطلب استكمال العنوان قبل تسليم الطلب.", "وضعت إجراءً لاستكمال العنوان قبل التسليم.", true),
        ],
        ["تحديد نقطة فحص تمنع تجهيز الطلب المكرر مرتين مع توضيح المراجعة المطلوبة."] =
        [
            new("حدد نقطة فحص لاكتشاف رقم الطلب المكرر.", "حددت نقطة لفحص تكرار رقم الطلب.", true),
            new("بيّن كيف تمنع تجهيز الطلب المكرر مرتين.", "وضحت منع تجهيز الطلب المكرر مرتين.", true),
            new("وضّح المراجعة المطلوبة عند اكتشاف التكرار.", "وضحت المراجعة اللازمة عند اكتشاف التكرار.", true),
        ],
        ["وجود عنوان مناسب باستخدام h1 مع فتح الوسم وإغلاقه."] =
        [
            new("اكتب عنوانًا مناسبًا داخل h1 مع وسمي الفتح والإغلاق.", "كتبت عنوانًا مناسبًا داخل h1 بوسميه.", true),
        ],
        ["وجود وصف باستخدام p مع فتح الوسم وإغلاقه، دون CSS أو JavaScript."] =
        [
            new("اكتب وصفًا داخل p مع وسمي الفتح والإغلاق.", "كتبت وصفًا داخل p بوسميه.", true),
            new("احذف CSS وJavaScript من هذه التجربة.", "التزمت بـHTML دون CSS أو JavaScript.", false),
        ],
        ["الاحتفاظ بعنوان المتجر وفقرة وصفه."] =
        [
            new("احتفظ بعنوان المتجر.", "احتفظت بعنوان المتجر.", true),
            new("احتفظ بفقرة وصف المتجر.", "احتفظت بفقرة وصف المتجر.", true),
        ],
        ["وجود رابط a له href بالقيمة https://example.com ونص واضح ووسم إغلاق."] =
        [
            new("أضف عنصر a وله href بالقيمة https://example.com.", "أضفت رابطًا بالقيمة المطلوبة.", true),
            new("اكتب نصًا واضحًا داخل الرابط يشرح وجهته.", "كتبت نصًا يوضح وجهة الرابط.", true),
            new("أغلق عنصر الرابط a بوسم الإغلاق.", "أغلقت عنصر الرابط بوسم الإغلاق.", true),
        ],
        ["وجود ul تحتوي على ثلاثة عناصر li ذات أسماء منتجات، مع وسوم فتح وإغلاق."] =
        [
            new("أضف قائمة ul بوسمي الفتح والإغلاق.", "أضفت قائمة ul بوسميها.", true),
            new("ضع ثلاثة عناصر li مستقلة بأسماء منتجات داخل القائمة، مع وسمي الفتح والإغلاق لكل عنصر.", "أدرجت ثلاثة منتجات داخل عناصر li مكتملة.", true),
        ],
        ["الاحتفاظ بالعنوان والفقرة والرابط من التجربة السابقة، دون إضافة CSS أو JavaScript."] =
        [
            new("احتفظ بعنوان المتجر وفقرة وصفه.", "احتفظت بالعنوان وفقرة الوصف.", true),
            new("احتفظ بالرابط من المهمة السابقة.", "احتفظت بالرابط السابق.", true),
            new("احذف CSS وJavaScript من هذه التجربة.", "التزمت بـHTML دون CSS أو JavaScript.", false),
        ],
    };

    internal static bool HasPreparedParts(string criterion) => Prepared.ContainsKey(criterion);

    internal static ReviewRequirement[] Requirements(TaskContent task)
    {
        if (task.Criteria is not { Length: > 0 } || task.Criteria.Any(c => !KhudhaAi.ValidText(c)))
            throw new AiFailure("invalid_review_task");
        var requirements = new List<ReviewRequirement>();
        for (var criterion = 0; criterion < task.Criteria.Length; criterion++)
        {
            var text = task.Criteria[criterion];
            var parts = Prepared.TryGetValue(text, out var known) ? known
                : new[] { new PreparedReviewPart(text, "استوفيت المعيار: " + text) };
            for (var part = 0; part < parts.Length; part++)
                requirements.Add(new ReviewRequirement($"c{criterion + 1}p{part + 1}", criterion + 1,
                    parts[part].Requirement, parts[part].Strength, parts[part].AwardStrength));
        }
        return requirements.ToArray();
    }

    // The model selects a source reference instead of retyping Arabic or HTML.
    // Content-derived ids bind references to their actual current source text.
    internal static ReviewEvidence[] Evidence(string submission)
    {
        var text = NormalizeWhitespace(submission);
        var result = new List<ReviewEvidence>();
        for (var offset = 0; offset < text.Length;)
        {
            var length = Math.Min(240, text.Length - offset);
            if (offset + length < text.Length)
            {
                var space = text.LastIndexOf(' ', offset + length - 1, length);
                if (space > offset) length = space - offset;
                if (char.IsHighSurrogate(text[offset + length - 1]) &&
                    char.IsLowSurrogate(text[offset + length])) length--;
            }
            var fragment = text.Substring(offset, length);
            var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(fragment)))[..16];
            result.Add(new ReviewEvidence($"e{result.Count + 1}_{digest}", fragment));
            offset += length;
            while (offset < text.Length && text[offset] == ' ') offset++;
        }
        return result.ToArray();
    }

    internal static object Schema(ReviewRequirement[] requirements, ReviewEvidence[] evidence)
    {
        if (evidence.Length == 0) throw new AiFailure("empty_review_submission");
        var text = new { type = "string" };
        return new
        {
            type = "object", additionalProperties = false,
            required = new[] { "checks", "hint" },
            properties = new
            {
                checks = new
                {
                    type = "array",
                    items = new
                    {
                        type = "object", additionalProperties = false,
                        required = new[] { "id", "met", "evidence" },
                        properties = new Dictionary<string, object>
                        {
                            ["id"] = new { type = "string", @enum = requirements.Select(p => p.Id).ToArray() },
                            ["met"] = new { type = "boolean" },
                            ["evidence"] = new { type = "array", items = new
                            {
                                type = "string", @enum = evidence.Select(p => p.Id).ToArray()
                            } }
                        }
                    }
                },
                hint = text
            }
        };
    }

    // Only the server computes completion and writes the displayed achievements.
    // References prove their source, not their semantic correctness: the latter still needs AI testing.
    internal static ReviewContent Assemble(TaskContent task, string submission, JsonElement result)
    {
        var requirements = Requirements(task);
        if (!HasKeys(result, "checks", "hint") ||
            !result.TryGetProperty("checks", out var checks) || checks.ValueKind != JsonValueKind.Array ||
            checks.GetArrayLength() != requirements.Length ||
            !result.TryGetProperty("hint", out var hint) || hint.ValueKind != JsonValueKind.String ||
            !KhudhaAi.ValidText(hint.GetString()))
            throw new AiFailure("invalid_review_checks");

        var expected = requirements.Select(p => p.Id).ToHashSet(StringComparer.Ordinal);
        var assessed = new Dictionary<string, bool>(StringComparer.Ordinal);
        var currentEvidence = Evidence(submission).Select(p => p.Id).ToHashSet(StringComparer.Ordinal);
        foreach (var check in checks.EnumerateArray())
        {
            if (!HasKeys(check, "id", "met", "evidence") ||
                !check.TryGetProperty("id", out var id) || id.ValueKind != JsonValueKind.String ||
                !expected.Contains(id.GetString()!) ||
                !check.TryGetProperty("met", out var met) ||
                met.ValueKind is not (JsonValueKind.True or JsonValueKind.False) ||
                !check.TryGetProperty("evidence", out var evidence) || evidence.ValueKind != JsonValueKind.Array)
                throw new AiFailure("invalid_review_check");
            var references = new HashSet<string>(StringComparer.Ordinal);
            foreach (var item in evidence.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.String || !KhudhaAi.ValidText(item.GetString()))
                    throw new AiFailure("invalid_review_evidence");
                var reference = item.GetString()!;
                if (!currentEvidence.Contains(reference))
                    throw new AiFailure("unknown_review_evidence_reference");
                if (!references.Add(reference))
                    throw new AiFailure("duplicate_review_evidence_reference");
            }
            if (met.GetBoolean() && references.Count == 0)
                throw new AiFailure("missing_review_evidence");
            if (!assessed.TryAdd(id.GetString()!, met.GetBoolean()))
                throw new AiFailure("duplicate_review_check");
        }

        var strengths = requirements.Where(p => assessed[p.Id] && p.AwardStrength)
            .Select(p => p.Strength).Distinct(StringComparer.Ordinal).ToArray();
        var improvements = requirements.Where(p => !assessed[p.Id])
            .Select(p => p.Requirement).Distinct(StringComparer.Ordinal).ToArray();
        return new ReviewContent(strengths, improvements, hint.GetString()!, improvements.Length == 0);
    }

    private static string NormalizeWhitespace(string text) => Regex.Replace(text, @"\s+", " ").Trim();

    private static bool HasKeys(JsonElement element, params string[] names) =>
        element.ValueKind == JsonValueKind.Object &&
        element.EnumerateObject().Count() == names.Length &&
        names.All(name => element.TryGetProperty(name, out _));
}
