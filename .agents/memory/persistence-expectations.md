---
name: توقعات حفظ التقدم
description: طلب المستخدم بشأن استعادة التقدم والحركة والمؤقتات بعد إغلاق اللعبة.
---

يطلب المستخدم حفظ المنجزات وكل التقدم والحركات عند إغلاق اللعبة وفتحها، بمخزن مناسب وليس بالضرورة PlayerPrefs، وأن تتعامل المؤقتات مع وقت النظام.

**Why:** قال المستخدم إنه سيختبر لاحقًا على Unity، وأن المطلوب حاليًا تنفيذ الحفظ نفسه لا تعليق التنفيذ إلى توفر المحرر.

**How to apply:** عند إضافة إجراء لعب جديد، اجعل أثره قابلًا للاستعادة دون خصم أو مكافأة متكررة، وبيّن حدود الحفظ المحلي والاختبارات غير المشغّلة داخل Unity دون ادعاء تحقق المحرر.

تحديث 2026-11-16: شدّد المستخدم على احتساب العدادات أثناء إغلاق اللعبة، واختار صراحة احتساب الأوفلاين بحماية محدودة بعد إعادة تشغيل الهاتف دون إنترنت. هذا يلغي سياسة عدم احتساب الغياب المجهول السابقة؛ راجع [سياسة حماية الوقت](offline-clock-policy.md).

Optional camera and vehicle poses must not make otherwise valid earned progress unreadable. Repair these only after verifying the original checksum, report the presentation reset, preserve the original payload, and keep gameplay validation and new-save validation strict.

**Why:** After introducing view persistence, the user's Unity startup rejected an existing save with “Invalid saved camera.” Unity can materialize an absent optional camera as a zero-valued object, unlike the .NET serializer used by the fixtures.

**How to apply:** Cover both missing references and materialized zero-valued objects in save-load compatibility tests. Never recover invalid currency, buildings, timers or progression by resetting the campaign.

Unity JSON may round-trip null optional string references as empty strings. Treat an empty optional target/depot reference as absence at the checksummed load boundary, not as an unknown identifier.

**Why:** A Unity startup report rejected development data during save migration; the existing validator treated every non-null string, including empty strings, as a real work-site/depot ID. The .NET fixture did not exercise this representation.

**How to apply:** Normalize only explicitly optional zero-length references; keep nonempty unknown IDs, required active-job relationships, timers and progress strict. Preserve raw files and include compatibility archives in the no-new-campaign guard.

يجب تمييز وقت وصول الآليات عن وقت إزالة الركام في الواجهة؛ انتظار الحركة ليس عدّاد عمل متجمّدًا.

**Why:** رأى المستخدم نافذة «إزالة الركام · 00:00:29» تبقى حتى بعد إعادة التشغيل، بينما كانت قاعدة بدء العمل تنتظر وصول الفريق. إعادة بناء الحركة قد تستأنف الانتظار، ولا تعني ضياع التقدم أو إذنًا بإلغاء المهمة.

**How to apply:** اعرض مرحلة السفر صراحة، وابدأ عدّاد الإزالة عند الوصول الفعلي فقط. إخفاء نافذة النشاط يجب ألا يلغي العمل أو يمنح الموارد؛ احتفظ بالمهمة والموقع والتقدم عند استعادة الحفظ.

اعتبارًا من 2026-11-03، المستخدم يسمح ببدء نظيف في النسخ الجديدة عند التغييرات الجوهرية؛ الحفاظ على توافق تقدم النسخ القديمة ليس شرطًا إذا أعاق صحة الأفكار الجديدة.

**Why:** قال إن الحفظ السابق غير ضروري عند التغييرات الجوهرية، وأعطى الأولوية لتشغيل الأفكار بشكل صحيح.

**How to apply:** لا تبالغ في ترحيل الحفظ القديم عند إعادة تصميم جوهرية. هذا ليس أمرًا بمسح الحفظ مع كل تحديث أو إعادة فتح؛ إذا كان التغيير متوافقًا أصلًا، يمكن الاحتفاظ به دون عمل ترحيل إضافي.

في 2026-11-12 طلب المستخدم صراحةً أن يبدأ تحديث Android بعد تعديل التوقيتات ببداية نظيفة لكل اللاعبين، دون الاحتفاظ بالتقدم السابق. وفي 2026-11-15 كرّر الطلب صراحةً لإصدار حماية الوقت التالي، فأذن بانتقال نظيف جديد حتى لمن أتم التصفير السابق.

**Why:** قال «تأكد أنها تمسح البيانات القديمة للبدء بنظافة ... لا أريد التقدم القديم بعد هذه النسخة». هذا إذن صريح لإلغاء التقدم القديم في هذا الانتقال، لا سياسة مسح دائمة.

**How to apply:** طبّق كل انتقال مأذون به مرة واحدة قبل تحميل الحفظ وتشغيل مؤقتاته، واحذف نسخة التقدم القديمة الاحتياطية أيضًا. افصل علامة إتمام التصفير عن ملف الحفظ حتى لا يُمسح تقدم جديد تالف تلقائيًا بدل إتاحة الاستعادة. لا تجدّد علامة التصفير إلا بطلب صريح جديد مثل طلب 2026-11-15؛ احتفظ بها عبر تحديثات APK العادية ولا تربطها برقم الإصدار. لا تمسح اختيار اللغة والصوت أو الموافقة على الخصوصية، ولا توسع التصفير إلى المتصفح دون طلب.