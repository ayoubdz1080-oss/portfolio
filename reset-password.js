/**
 * ====================================================================
 * AYOUB VIDEO EDITOR CMS - PASSWORD RESET CLI TOOL
 * ====================================================================
 * أداة سريعة وآمنة لإعادة تعيين اسم المستخدم وكلمة المرور من سطر الأوامر (Terminal)
 * مباشرة في حال نسيان كلمة المرور دون الحاجة للاتصال بالإنترنت.
 * 
 * طريقة الاستخدام:
 *   node reset-password.js [اسم_المستخدم] [كلمة_المرور_الجديدة]
 * 
 * أمثلة:
 *   node reset-password.js admin ayoub2026
 *   node reset-password.js ayoub MySecretPass123
 * ====================================================================
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, 'data', 'db.json');
const RECOVERY_FILE = path.join(__dirname, 'data', 'recovery_key.txt');

function hashPassword(password, salt) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

const args = process.argv.slice(2);
const newUsername = args[0] || 'admin';
const newPassword = args[1] || 'ayoub2026';

if (!fs.existsSync(DB_FILE)) {
  console.error('\n❌ خطأ: ملف قاعدة البيانات غير موجود في المسار: data/db.json');
  console.error('تأكد من تشغيل السيرفر أولاً عبر: node serve.js\n');
  process.exit(1);
}

try {
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const creds = hashPassword(newPassword);

  db.admin = db.admin || {};
  db.admin.username = newUsername.trim();
  db.admin.hash = creds.hash;
  db.admin.salt = creds.salt;
  db.admin.updatedAt = new Date().toISOString();

  // Write atomically
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);

  console.log('\n====================================================');
  console.log('✅ تم إعادة تعيين بيانات لوحة التحكم بنجاح!');
  console.log('====================================================');
  console.log(`👤 اسم المستخدم الجديد:  ${newUsername}`);
  console.log(`🔑 كلمة المرور الجديدة: ${newPassword}`);
  console.log('🌐 رابط الدخول المباشر: http://localhost:3000/admin');
  console.log('====================================================\n');
} catch (e) {
  console.error('\n❌ حدث خطأ أثناء تحديث كلمة المرور:', e.message, '\n');
  process.exit(1);
}
