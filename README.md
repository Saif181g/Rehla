# دفتر الطلاب

تطبيق عربي لإدارة أسماء الطلاب وأرقامهم وأرقام أولياء أمورهم. يستخدم Supabase Auth لتسجيل الدخول، وVercel API مع Transaction Pooler للوصول إلى قاعدة البيانات، مع سياسات RLS لكل مستخدم.

## إعداد Supabase

1. شغّل [`supabase/schema.sql`](supabase/schema.sql) في Supabase SQL Editor.
2. من **Authentication → Users** أنشئ مستخدمًا بالبريد الإلكتروني الذي ستضعه في `ADMIN_EMAIL`، واضبط كلمة مروره داخل لوحة Supabase، وأكّد البريد إذا كان تأكيد البريد مفعّلًا.
3. تأكد من تفعيل موفر Email/Password ثم عطّل السماح بالتسجيل العام من إعدادات **Authentication**؛ التطبيق مخصص لحساب واحد.
4. من إعدادات مشروع Vercel أضف متغيرات البيئة:
   - `DATABASE_URL` — رابط **Transaction Pooler** من إعدادات الاتصال في Supabase. يستخدمه الخادم فقط للاتصال بقاعدة البيانات.
   - `ADMIN_USERNAME` — اسم الدخول الوحيد، مثل `Hossam`.
   - `ADMIN_EMAIL` — البريد الإلكتروني للمستخدم الذي أنشأته في Supabase Auth.
   - `SUPABASE_URL` — عنوان المشروع من Supabase API settings، مطلوب للمصادقة والتحقق من الجلسة.
   - `SUPABASE_ANON_KEY` — مفتاح anon/publishable من Supabase API settings. يمكن استخدام `SUPABASE_PUBLISHABLE_KEY` بدلًا منه.
5. أعد نشر المشروع بعد حفظ المتغيرات.

لا تضع `DATABASE_URL` أو كلمة مرور قاعدة البيانات أو `service_role` في كود الواجهة أو في هذا المستودع. ألصق رابط Transaction Pooler كمتغير خادمي في Vercel فقط. تتحقق واجهة الخادم من جلسة Supabase Auth، ثم تنفذ استعلامات قاعدة البيانات داخل دور `authenticated` لتطبيق سياسات RLS.

## النشر على Vercel

استورد مستودع GitHub في Vercel. لا يلزم أمر بناء؛ تُنشر `index.html` وواجهات `api/` كدوال Vercel.

للتشغيل محليًا، استخدم Vercel CLI (`vercel dev`) مع متغيرات البيئة المذكورة أعلاه.
