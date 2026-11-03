---
name: 2D sound identity
description: User requirements for the new browser game's standalone soundscape and main-menu theme.
---

الصوتيات لنسخة الـ2D مستقلة عن Unity وملفات مشروع الـ3D القديم، وتتطابق مع هوية اللعبة الجديدة. أصوات العمل والمباني تعلو عند التكبير وتتلاشى عند إبعاد الزوم.

**Why:** المستخدم أكد: «سيبنا من يونيتي وملفات مشروع الثري دي القديم»، وطلب صوتيات احترافية مناسبة للنسخة الجديدة.

**How to apply:** Create or obtain new sound assets for this browser game, not converted legacy-project audio. Preserve distance/zoom mixing and mobile performance when adding more sound types.

قدّم المستخدم نغمة مرفقة لتحل محل طلب التتر السابق، ثم خفّض مستوى الموسيقى المطلوب إلى ٤٠٪ في التحميل والرئيسية، و١٥٪ أثناء اللعب في الحي، مع انتقال تدريجي.

**Why:** المستخدم زوّد النغمة بنفسه وحدد مستوى كل حالة، ثم طلب صراحةً ٤٠ بدل ٧٠ و١٥ بدل ٢٥؛ لا تُعِد المستويات القديمة عند تحديث الصوتيات.

**How to apply:** حافظ على نفس التسجيل خلال التنقل بين الحالات دون إعادة تشغيله؛ راعِ أن المتصفح قد يتطلب أول لمسة للسماح بالصوت، ولا تستخدم مقطعًا بديلًا بصمت.

Modal sound effects must cancel pending asynchronous audio unlocks as well as currently playing sources when the modal closes, the app backgrounds, sound is muted, or an ad starts.

**Why:** On mobile, an audio-context resume may wait for a later gesture; without cancellation, a celebration sound could start after its screen has already closed.

**How to apply:** Keep modal effects finite and tied to the modal lifetime. Respect master/effects preferences and clean up sources on end; do not restart dismissed effects on returning to the app.
