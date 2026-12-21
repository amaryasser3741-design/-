"use client";
import { useFormState } from "react-dom";
import { registerAction } from "../actions";

export default function Register() {
  const [state, action] = useFormState(registerAction, null as any);
  return (
    <form action={action}>
      <h2>حساب جديد (مشتري)</h2>
      <input name="name" placeholder="الاسم" required />
      <input name="email" type="email" placeholder="الإيميل" required />
      <input name="password" type="password" placeholder="الباسورد (8+ حروف)" required />
      {state?.error && <p className="err">{state.error}</p>}
      <button>تسجيل</button>
    </form>
  );
}
