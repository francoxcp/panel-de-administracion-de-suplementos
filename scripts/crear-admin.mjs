// Uso: npm run crear-admin -- correo@ejemplo.com "contraseña segura"
import { createClient } from "@supabase/supabase-js";

const [email, password] = process.argv.slice(2);
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!email || !password || password.length < 10) {
  console.error('Uso: npm run crear-admin -- correo@ejemplo.com "contraseña de 10 caracteres o más"');
  process.exit(1);
}
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  console.error("No se pudo crear la cuenta:", error.message);
  process.exit(1);
}
const { error: adminError } = await supabase.from("admins").insert({ user_id: data.user.id });
if (adminError) {
  console.error("La cuenta se creó, pero no quedó como administrador:", adminError.message);
  process.exit(1);
}
console.log(`Listo. ${email} ya puede entrar en /admin`);
