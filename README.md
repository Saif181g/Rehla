# دفتر الطلاب

تطبيق عربي لإدارة أسماء الطلاب وأرقامهم وأرقام أولياء أمورهم. يدعم حسابات البريد الإلكتروني ويحفظ السجلات في Supabase مع سياسات RLS لكل مستخدم.

## إعداد Supabase

1. شغّل [`supabase/schema.sql`](supabase/schema.sql) في Supabase SQL Editor.
2. فعّل موفر Email من **Authentication → Providers**.
3. من **Authentication → URL Configuration** في Supabase، اضبط Site URL على رابط موقع Vercel وأضف رابط الموقع إلى Redirect URLs.
4. من إعدادات مشروع Vercel أضف متغيرات البيئة:
   - `SUPABASE_URL` — عنوان المشروع من Supabase API settings.
   - `SUPABASE_ANON_KEY` — مفتاح anon/publishable من Supabase API settings. يمكن استخدام `SUPABASE_PUBLISHABLE_KEY` بدلًا منه.
5. أعد نشر المشروع بعد حفظ المتغيرات.

لا تضع `service_role` أو كلمة مرور قاعدة البيانات في متغيرات الواجهة أو في هذا المستودع. يستخدم التطبيق مفتاح anon/publishable فقط، وتقيّد سياسات RLS الوصول بالسجلات التابعة للمستخدم المسجّل.

## النشر على Vercel

استورد مستودع GitHub في Vercel. لا يلزم أمر بناء؛ تُنشر `index.html` وواجهة الإعدادات في `api/config.js` كدالة Vercel.

للتشغيل محليًا، استخدم Vercel CLI (`vercel dev`) مع متغيرات البيئة المذكورة أعلاه.
