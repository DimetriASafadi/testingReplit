---
name: Mobile gesture boundaries
description: Keep camera gestures independent of automatically refreshed UI panels.
---

Do not reset camera gestures on ordinary UI rendering, countdown refreshes, or gameplay ticks. Reset on a genuine interaction with the UI or interruption of the gesture instead.

**Why:** The interface refreshes while the player is dragging or pinching. Treating those refreshes as gesture boundaries would repeatedly interrupt valid touches and create another mobile control bug.

**How to apply:** Preserve one-finger panning and two-finger zoom when changing menus. Gesture cleanup belongs to actual input and lifecycle transitions, not to panel updates.

أغلق نافذة المكان تلقائيًا بعد نجاح أمر البناء أو إرسال الآليات لإزالة الركام، وليس عند تحديث المؤقتات.

**Why:** المستخدم لا يريد الضغط على زر الإغلاق بعد بدء العمل؛ طلبه السابق ببقاء النافذة مفتوحة يخص التحديثات التلقائية وليس هذا الإجراء الصريح.

**How to apply:** احتفظ بالنافذة والاختيار إذا فشل الأمر لإظهار السبب وإتاحة التصحيح. الإغلاق عند النجاح يعيد اللاعب للخريطة دون تغيير الكاميرا.

اللعبة تدعم الوضعين الأفقي والعمودي مع مراعاة مقاسات الواجهة، دون إجبار اللاعب على اتجاه واحد.

**Why:** المستخدم طلب دعم الوضعية الأفقية لجميع مقاسات الواجهة، وليس استبدال تجربة الهاتف العمودية.

**How to apply:** عند تعديل الواجهة تحقق من ارتفاع الهاتف القصير أفقيًا، لا من العرض وحده؛ أبقِ أزرار الإجراءات والرجوع والتكبير والصوت قابلة للوصول، وحافظ على النافذة المفتوحة ومركز الكاميرا عند تغيير الاتجاه.

اختبارات اللمس في المتصفح يجب أن تبدأ بمحاكاة جهاز يدعم اللمس قبل تحميل اللعبة، لا أن تُفعّل المحاكاة بعد تشغيلها.

**Why:** Phaser يكتشف دعم اللمس عند الإقلاع؛ تفعيل المحاكاة لاحقًا قد يجعل سحبًا صحيحًا يبدو معطلًا لأن اللعبة بدأت أصلًا كجهاز غير لمسي.

**How to apply:** تحقق من قدرات الجهاز عند الإقلاع قبل تفسير فشل السحب كتراجع في الكود. تغييرات مقاسات الشاشة أثناء نفس جلسة اللمس تبقى اختبارًا صحيحًا للدوران.

قائمة البناء القابلة للتمرير يجب أن تتسع لبطاقة كاملة، لا أن يكون التمرير مفعّلًا فقط.

**Why:** على الهاتف القصير استهلكت صفوف تصنيفات المباني معظم النافذة، فصار حيز التمرير أقصر من بطاقة واحدة رغم الوصول إلى آخر القائمة.

**How to apply:** افحص المستطيل الكامل لآخر بطاقة وأزرارها بعد سحب لمسي، خصوصًا مع أسماء إنجليزية طويلة. اجعل التصنيفات صفًا أفقيًا قابلًا للسحب بدل استهلاك حيز البطاقات بعدة صفوف.

HUD layout observers must track replacement siblings, not just the header identity.

**Why:** Opening/closing a dialog can retain the header while replacing the toolbar; observing the detached old toolbar yields zero height and lets the sound control cover Save.

**How to apply:** Rebind observed controls when any measured node changes, and verify floating controls against the live toolbar after dialogs and orientation changes.

Keep the six main menu buttons together along the bottom in both orientations, with no scrolling. The needs toggle stays separate below the header, not inside the menu.

**Why:** The user repeatedly reported overlapping controls in landscape and explicitly requested a complete bottom menu rather than the old right-hand sidebar.

**How to apply:** Do not restore legacy landscape-sidebar rules. Check expanded and collapsed needs, both languages, actual hit targets and rotation, not only whether control rectangles fit inside the viewport.
