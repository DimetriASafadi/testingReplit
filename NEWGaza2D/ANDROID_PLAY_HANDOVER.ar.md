# تسليم نسخة NewGaza إلى Google Play

## الحالة الحالية

- حزمة Android الإنتاجية **1.22.0** جاهزة للبناء والرفع.
- `applicationId`: `com.newgaza.citygame`
- `versionCode`: `24`
- `minSdk`: `24` (Android 7 أو أحدث)
- `targetSdk` و`compileSdk`: `36`
- إصدار R8 مفعّل، وخريطة ProGuard مضمنة داخل AAB.
- لا يوجد `AD_ID` أو SDK إعلانات في الحزمة المفحوصة.
- لم تُرفع الحزمة إلى Google Play بعد، ولم تُختبر على هاتف فعلي.
- تغييرات الإصدار لم تمسح تقدم اللاعبين.

## ملفات الإصدار في مساحة العمل

المجلد التالي مستثنى من Git عمدًا؛ يحتوي ملفات البناء، وليس مصدر اللعبة:

- AAB للرفع: `generated-artifacts/newgaza-play-release/NewGaza-1.22.0-production.aab`
- خريطة R8 المنفصلة عند الحاجة: `generated-artifacts/newgaza-play-release/NewGaza-1.22.0-mapping.txt`
- معلومات الإصدار: `generated-artifacts/newgaza-play-release/metadata-1.22.0.txt`
- بصمة SHA-256 للحزمة: `7ad4290a8fde6e58c0b19c7933650c887cccb8dc4929637f3d5b13bccc7edc17`

لا ترفع ملف التوقيع أو كلمات المرور إلى GitHub. ملف المفتاح موجود محليًا في `generated-artifacts/newgaza-play-upload/`، وكلمات المرور محفوظة في Replit Secrets باسمَي `NEWGAZA_UPLOAD_STORE_PASSWORD` و`NEWGAZA_UPLOAD_KEY_PASSWORD`. يجب الاحتفاظ بالمفتاح نفسه للنسخ اللاحقة.

## إعادة البناء

يتطلب البناء SDK 36 الموجود في `generated-artifacts/android-sdk` ومفتاح الرفع نفسه. حمّل القيم السرية عبر Replit Secrets، ولا تطبعها أو تكتبها في هذا الملف.

```bash
export ANDROID_HOME="$PWD/generated-artifacts/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export NEWGAZA_UPLOAD_KEYSTORE_PATH="$PWD/generated-artifacts/newgaza-play-upload/newgaza-upload.jks"
cd NEWGaza2D/android
./gradlew --no-daemon bundleRelease --max-workers=2
```

الناتج المتوقع:
`NEWGaza2D/android/app/build/outputs/bundle/release/app-release.aab`

## خطوات المتابعة

1. ارفع `NewGaza-1.22.0-production.aab` إلى مسار **الاختبار الداخلي** في Google Play Console.
2. إذا طلب Play Console ملف خريطة منفصلًا، ارفع `NewGaza-1.22.0-mapping.txt`.
3. تحقق من قبول `targetSdk 36` ومن اختفاء خطأ API 35 وتنبيه خريطة R8.
4. بما أن هذه الحزمة لا تستخدم إعلانات أو `AD_ID`، أجب بالنفي عن سؤال استخدام معرّف الإعلانات.
5. ثبّت إصدار الاختبار على جهاز Android وتحقق من بدء اللعبة، الحفظ، المؤقتات، ودولاب الحظ قبل الإنتاج.

## ملاحظات الإصدار المقترحة

العربية:

> تحديث توافق مع متطلبات Google Play. يتطلب الإصدار الجديد Android 7 أو أحدث. لفة مجانية كل 3 ساعات، وهذه النسخة بلا إعلانات وتحافظ على تقدمك.

English:

> Compatibility update for Google Play. Android 7 or later is now required. Get one free wheel spin every 3 hours. This release contains no ads and keeps your saved progress.

البناء والتوقيع وإعدادات SDK والأذونات تحققت محليًا. قبول Google Play النهائي واختبار التشغيل على جهاز حقيقي لم يتم تأكيدهما بعد.
